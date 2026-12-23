/**
 * THE data source behind `/api/ais/activity` and `/api/ais/activity/vessels`.
 * Every AIS read those routes make goes through `ActivityDataSource`; routes,
 * cache and response shaping depend on the interface only. That is deliberate:
 * FishFacts now runs its own ClickHouse and every AIS read is meant to move
 * there (Usable Task d40875a7), so repointing this feature is a new
 * implementation of this interface and nothing else.
 *
 * Today's implementation, `ClickhouseActivitySource`, reads OUR ClickHouse
 * (`ais_position_fixes`) and joins the `ais_vessel_registry` copy it owns
 * (filled by vessel-registry.ts). The registry table is part of this source.
 *
 * WHY A REGISTRY TABLE. The speed band is per vessel type, and the type (and
 * the flag) live in FishFacts' MySQL `vessel` registry, not on the fix. So
 * ClickHouse needs the type BEFORE it aggregates. The history spike inlined
 * 9.8 k ids into a 198 KB query; instead the registry is copied into a small
 * table once a day (vessel-registry.ts) and joined here.
 *
 * WHAT A MINUTE IS. Per vessel, consecutive in-band fixes (deduped to one per
 * event_time); each fix is credited the step since the previous one, unless
 * that step exceeds the 30-minute gap rule — then nothing, because time across
 * an AIS hole is not evidence of fishing. That is `/api/ais/effort`'s rule,
 * applied per lattice cell. Only when the caller asks for a minimum run does
 * a run of such fixes credited less than it in all credit nothing
 * (`runStage`); without one the SQL is the pre-minimum query. It is
 * time, never a fix count: the Oct 2024 sampling change cut fixes ~3× while
 * the fleet held, and only a time weight is blind to that.
 */
import type { ClickHouseClient } from "@clickhouse/client";
import {
  ACTIVITY_DEFAULT_MIN_RUN_SECONDS,
  ACTIVITY_GRID,
  ACTIVITY_MAX_GAP_SECONDS,
  ACTIVITY_SPEED_BANDS,
  type ActivityBbox,
  type ActivityCellRow,
  type ActivityHoverRow,
  type ActivityWindow,
} from "./activity";
import {
  ACTIVITY_TRACKS_MAX_POINTS,
  ACTIVITY_TRACKS_MAX_STEP_KNOTS,
  ACTIVITY_TRACKS_SAME_SECOND_NM,
  type ActivityTrackRow,
  ACTIVITY_TRACKS_EARTH_RADIUS_NM as EARTH_RADIUS_NM,
  TooManyTrackPointsError,
} from "./activity-tracks";

/**
 * ClickHouse's own budget for one activity query; over it is `504
 * upstream_timeout`. The client's `request_timeout` (clickhouse-client.ts)
 * must stay above it, or the client hangs up first.
 */
export const ACTIVITY_QUERY_BUDGET_SECONDS = 60;

/**
 * `@turf/distance`'s earth radius, which the FE hover measures with — so a
 * cell centre that is inside the FE's circle is inside ours.
 */
export const ACTIVITY_EARTH_RADIUS_KM = 6371.0088;

export type ActivityCellsRequest = {
  from: string;
  to: string;
  bbox: ActivityBbox | null;
  flags: string[];
  types: number[];
  /** Off (`ACTIVITY_DEFAULT_MIN_RUN_SECONDS`) unless given. */
  minRunSeconds?: number;
};

export type ActivityHoverRequest = {
  windows: ActivityWindow[];
  lat: number;
  lon: number;
  radiusKm: number;
  flags: string[];
  types: number[];
  /** Off (`ACTIVITY_DEFAULT_MIN_RUN_SECONDS`) unless given. */
  minRunSeconds?: number;
};

export type ActivityTracksRequest = {
  from: string;
  to: string;
  bbox: ActivityBbox;
  flags: string[];
  types: number[];
  /** Grid de-duplication step, degrees (activity-tracks.ts:activityTracksTolerance). */
  tolerance: number;
  /** Off (`ACTIVITY_DEFAULT_MIN_RUN_SECONDS`) unless given. */
  minRunSeconds?: number;
};

/**
 * ClickHouse's memory cap for one tracks query. The spike measured 0.3–0.7 GB
 * for 90 days of a z6–z7 view; over this the query is refused (504) rather
 * than starve the heatmap on the same 3-core box.
 */
export const ACTIVITY_TRACKS_MAX_MEMORY_BYTES = 3_000_000_000;

/**
 * Most runs one tracks answer may hold. Every run keeps at least two vertices
 * through Douglas–Peucker, so more runs than this could never fit
 * `ACTIVITY_TRACKS_MAX_POINTS` anyway: ClickHouse refuses them (→ 422
 * `too_many_points`) before Bun holds a single row.
 */
export const ACTIVITY_TRACKS_MAX_RESULT_ROWS = ACTIVITY_TRACKS_MAX_POINTS / 2;

/**
 * Most bytes of one tracks answer, as ClickHouse counts them (in memory, not
 * as JSON). A vertex `(UInt32, Float64, Float64)` is 20 B and a run's ids,
 * name and flag about 40 B (measured on 24.10). This allows twice the vertex
 * cap before Douglas–Peucker, plus that row overhead for a full
 * `ACTIVITY_TRACKS_MAX_RESULT_ROWS`: 90 MB. Over it is 422 `too_many_points`.
 */
export const ACTIVITY_TRACKS_MAX_RESULT_BYTES =
  2 * ACTIVITY_TRACKS_MAX_POINTS * 20 + ACTIVITY_TRACKS_MAX_RESULT_ROWS * 40;

/** ClickHouse `TOO_MANY_ROWS_OR_BYTES`: over `max_result_rows` / `max_result_bytes`. */
const CH_TOO_MANY_ROWS_OR_BYTES = "396";

/**
 * A 200 body that is not a whole answer: cut short, or ending in an error
 * ClickHouse could only append once the rows had started (its 60 s budget,
 * its memory cap). The routes answer 504 and cache nothing.
 */
export class IncompleteUpstreamAnswerError extends Error {}

export type RegistryRow = {
  vessel_id: number;
  type_id: number;
  flag: string;
  name: string | null;
};

type BuiltQuery = { query: string; query_params: Record<string, unknown> };

/**
 * The latest registry snapshot, cut to the requested flags and types. Each
 * refresh inserts a whole snapshot; ReplacingMergeTree folds older versions of
 * a vessel away, and the `snapshot = max` filter hides any that have not been
 * merged yet — and any vessel the registry has since dropped.
 */
export const REGISTRY_CTE = `reg AS (
    SELECT vessel_id, type_id, flag, name
    FROM ais_vessel_registry
    WHERE snapshot = (SELECT max(snapshot) FROM ais_vessel_registry)
      AND type_id IN {types:Array(Int32)}
      AND flag IN {flags:Array(String)}
  )`;

/** The credit rule, in one place for both queries. */
const CREDIT_SECONDS = "if(gap_s > 0 AND gap_s <= {maxGap:UInt32}, gap_s, 0)";

/** The lattice cell, `floor(lon / 0.1)` and `floor(lat / 0.03)` — activity.ts:activityCellIndex. */
const CELL_IX = "toInt32(floor(lo / {gridLon:Float64}))";
const CELL_IY = "toInt32(floor(la / {gridLat:Float64}))";

export type SpeedBandGroup = { min: number; max: number; types: number[] };

/**
 * The requested types grouped by identical speed band — at most three groups
 * today ([0.3, 7.5], [1, 5], [0.3, 5]). One group is one OR-term of the scan
 * predicate, so the band is tested on the raw fixes and the registry join can
 * wait until there is one row per (cell, vessel) instead of one per fix.
 */
export function speedBandGroups(types: number[]): SpeedBandGroup[] {
  const groups = new Map<string, SpeedBandGroup>();
  for (const type of types) {
    const band = ACTIVITY_SPEED_BANDS[type];
    if (!band) throw new Error(`no speed band for vessel type ${type}`);
    const key = `${band[0]}..${band[1]}`;
    const group = groups.get(key) ?? { min: band[0], max: band[1], types: [] };
    group.types.push(type);
    groups.set(key, group);
  }
  return [...groups.values()];
}

/**
 * `speed` inside the band of the vessel's own type. The SQL text depends only
 * on how many groups there are; bounds and type lists are bound parameters.
 */
function bandFilter(groups: SpeedBandGroup[]): {
  predicate: string;
  params: Record<string, unknown>;
} {
  const params: Record<string, unknown> = {};
  const terms = groups.map((g, i) => {
    params[`band${i}Min`] = g.min;
    params[`band${i}Max`] = g.max;
    params[`band${i}Types`] = g.types;
    return `(speed >= {band${i}Min:Float64} AND speed <= {band${i}Max:Float64}
        AND vessel_id IN (SELECT vessel_id FROM reg WHERE type_id IN {band${i}Types:Array(Int32)}))`;
  });
  return {
    predicate: `speed IS NOT NULL AND (${terms.join("\n        OR ")})`,
    params,
  };
}

/**
 * The minimum-run stage over `credited` (which must carry `event_time` and
 * `gap_s`). Off, it adds nothing and the caller reads `credited` as before,
 * so the query is the pre-minimum one, identical apart from whitespace.
 * On, two CTEs, `runs` then `kept`: each fix is numbered by its run, a run
 * being consecutive fixes with no step over the gap rule, `run_s` is that
 * run's credited seconds, and `keep` holds only `run_s >= {minRun:UInt32}`.
 * Computed over the whole in-window track before any cell or circle is cut,
 * so the bbox and the hover see the same runs (contract A3).
 */
function runStage(minRunSeconds: number, partitionBy: string) {
  if (minRunSeconds <= 0) {
    return { eventTime: "", ctes: "", from: "credited", keep: [] };
  }
  return {
    eventTime: "event_time, ",
    ctes: `runs AS (
    SELECT *,
      sum(if(gap_s > 0 AND gap_s <= {maxGap:UInt32}, 0, 1)) OVER (
        PARTITION BY ${partitionBy} ORDER BY event_time
        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS run
    FROM credited
  ),
  kept AS (
    SELECT *,
      sum(${CREDIT_SECONDS}) OVER (PARTITION BY ${partitionBy}, run) AS run_s
    FROM runs
  ),`,
    from: "kept",
    keep: ["run_s >= {minRun:UInt32}"],
  };
}

/**
 * `event_time` in `[{from}, {to})`, the two named parameters. Bound as UTC
 * explicitly: a bare `DateTime64(3)` parameter is read in the session's
 * timezone, so a server or session set to anything else would move every
 * window by its offset (the table stores UTC).
 */
function inWindow(from: string, to: string): string {
  return `event_time >= {${from}:DateTime64(3, 'UTC')} AND event_time < {${to}:DateTime64(3, 'UTC')}`;
}

/** `WHERE a AND b`, or nothing when there is no condition. */
function where(conditions: string[]): string {
  return conditions.length ? `WHERE ${conditions.join("\n      AND ")}` : "";
}

function lagGapSeconds(partitionBy: string): string {
  const frame = `PARTITION BY ${partitionBy} ORDER BY event_time
          ROWS BETWEEN 1 PRECEDING AND CURRENT ROW`;
  return `dateDiff('second', lagInFrame(event_time, 1, event_time) OVER (
          ${frame}), event_time)`;
}

/** Off keeps the original credit rule. A minimum requires consecutive
 * fishing fixes, so a measured break in fishing splits the run.
 */
function runTrack(
  minRunSeconds: number,
  predicate: string,
  partitionBy: string,
) {
  if (minRunSeconds <= 0) {
    return {
      points: "any((latitude, longitude))",
      filter: `AND ${predicate}`,
      gap: lagGapSeconds(partitionBy),
    };
  }
  const inBand = "tupleElement(p, 3)";
  const previousInBand = `lagInFrame(${inBand}, 1, toUInt8(0)) OVER (
        PARTITION BY ${partitionBy} ORDER BY event_time
        ROWS BETWEEN 1 PRECEDING AND CURRENT ROW)`;
  return {
    points: `argMax((latitude, longitude, toUInt8(ifNull(${predicate}, 0))), (ingest_time, source_id))`,
    filter: "AND vessel_id IN (SELECT vessel_id FROM reg)",
    gap: `if(${inBand} AND ${previousInBand}, ${lagGapSeconds(partitionBy)}, 0)`,
  };
}

/**
 * The heatmap query for one window. Exported so tests can guard what reaches prod.
 *
 * The bbox never changes a cell's minutes (contract A3). Each vessel's credit
 * is computed over its WHOLE in-window, in-band track — the gap to its previous
 * fix wherever that fix was — and only then are cells outside the bbox dropped.
 * So a regional cell equals the same cell in the global answer, and the hover
 * total over it. (Clipping fixes to the bbox before the lag credited a vessel
 * that left and came back with the whole time it was away.)
 *
 * The bbox still picks the candidate vessels, by the SAME lattice cells it
 * returns: a vessel with no in-band fix in a returned cell cannot have a
 * minute there, so its track is never read. (Picking by the exact bbox would
 * drop a vessel that fished only in the outside part of a cell the bbox cuts,
 * while that cell is still returned.)
 */
export function buildActivityCellsQuery(req: ActivityCellsRequest): BuiltQuery {
  const band = bandFilter(speedBandGroups(req.types));
  const minRunSeconds = req.minRunSeconds ?? ACTIVITY_DEFAULT_MIN_RUN_SECONDS;
  const track = runTrack(minRunSeconds, band.predicate, "vessel_id");
  const run = runStage(minRunSeconds, "vessel_id");
  const window = inWindow("from", "to");
  // The returned cells: every cell a point inside the bbox can fall in,
  // [floor(min / g), floor(max / g)] on each axis — whole cells, not the bbox.
  const inReturnedCells = (ix: string, iy: string) =>
    `${ix} >= toInt32(floor({minLon:Float64} / {gridLon:Float64}))
      AND ${ix} <= toInt32(floor({maxLon:Float64} / {gridLon:Float64}))
      AND ${iy} >= toInt32(floor({minLat:Float64} / {gridLat:Float64}))
      AND ${iy} <= toInt32(floor({maxLat:Float64} / {gridLat:Float64}))`;
  const regional = req.bbox
    ? {
        candidates: `AND vessel_id IN (
        SELECT DISTINCT vessel_id FROM ais_position_fixes
        WHERE ${window}
          AND ${inReturnedCells(
            "toInt32(floor(longitude / {gridLon:Float64}))",
            "toInt32(floor(latitude / {gridLat:Float64}))",
          )}
          AND ${band.predicate})`,
        cells: [inReturnedCells("ix", "iy")],
      }
    : { candidates: "", cells: [] };
  const query = `
  WITH
  ${REGISTRY_CTE},
  fx AS (
    SELECT vessel_id, event_time, ${track.points} AS p
    FROM ais_position_fixes
    WHERE ${window}
      ${regional.candidates}
      ${track.filter}
    GROUP BY vessel_id, event_time
  ),
  credited AS (
    SELECT vessel_id, ${run.eventTime}tupleElement(p, 1) AS la,
      tupleElement(p, 2) AS lo, ${track.gap} AS gap_s
    FROM fx
  ),
  ${run.ctes}
  per_vessel AS (
    SELECT ${CELL_IX} AS ix, ${CELL_IY} AS iy, vessel_id,
      sum(${CREDIT_SECONDS}) / 60 AS minutes
    FROM ${run.from}
    ${where([...run.keep, ...regional.cells])}
    GROUP BY ix, iy, vessel_id
    HAVING minutes > 0
  )
  SELECT ix, iy, count() AS vessels,
    groupArray((reg.flag, reg.type_id, per_vessel.minutes)) AS w
  FROM per_vessel INNER JOIN reg ON per_vessel.vessel_id = reg.vessel_id
  GROUP BY ix, iy`;
  return {
    query,
    query_params: {
      from: isoToCh(req.from),
      to: isoToCh(req.to),
      flags: req.flags,
      types: req.types,
      ...band.params,
      maxGap: ACTIVITY_MAX_GAP_SECONDS,
      ...(minRunSeconds > 0 ? { minRun: minRunSeconds } : {}),
      gridLon: ACTIVITY_GRID.lonDeg,
      gridLat: ACTIVITY_GRID.latDeg,
      ...(req.bbox
        ? {
            minLon: req.bbox[0],
            minLat: req.bbox[1],
            maxLon: req.bbox[2],
            maxLat: req.bbox[3],
          }
        : {}),
    },
  };
}

/** The hover prefilter: a latitude band and one or two longitude intervals. */
export type HoverPrefilter = {
  minLat: number;
  maxLat: number;
  /** Inclusive `[min, max]` intervals; two when the circle crosses ±180°. */
  lonRanges: Array<[number, number]>;
};

/**
 * A lat/lon area that holds every fix whose CELL CENTRE can be within
 * `radiusKm` of the point: the circle's extent plus a cell each way. Only a
 * prefilter (the exact haversine runs after); generous on purpose. A circle
 * that crosses the antimeridian wraps to the far side, so its longitudes are
 * split into two intervals rather than clamped at ±180°.
 */
export function hoverPrefilter(
  lat: number,
  lon: number,
  radiusKm: number,
): HoverPrefilter {
  const kmPerDegLat = (Math.PI / 180) * ACTIVITY_EARTH_RADIUS_KM;
  const dLat = radiusKm / kmPerDegLat + ACTIVITY_GRID.latDeg;
  const minLat = Math.max(-90, lat - dLat);
  const maxLat = Math.min(90, lat + dLat);
  const widestLat = Math.max(Math.abs(minLat), Math.abs(maxLat));
  const cos = Math.cos((widestLat * Math.PI) / 180);
  const everyLon: Array<[number, number]> = [[-180, 180]];
  if (cos < 0.01) return { minLat, maxLat, lonRanges: everyLon };
  const dLon = radiusKm / (kmPerDegLat * cos) + ACTIVITY_GRID.lonDeg;
  if (dLon >= 180) return { minLat, maxLat, lonRanges: everyLon };
  const west = lon - dLon;
  const east = lon + dLon;
  const lonRanges: Array<[number, number]> =
    west < -180
      ? [
          [-180, east],
          [west + 360, 180],
        ]
      : east > 180
        ? [
            [west, 180],
            [-180, east - 360],
          ]
        : [[west, east]];
  return { minLat, maxLat, lonRanges };
}

/**
 * The hover's per-vessel minutes, per window.
 *
 * Area rule (contract §2): a fix counts when the centre of ITS LATTICE CELL is
 * within `radiusKm` of the point — the same cells the FE sums heatmap weights
 * over. The gap credit is computed over each candidate vessel's whole in-band
 * track in the window, BEFORE the area cut, exactly as the heatmap computes it,
 * so a cell's minutes here equal its weights there. (Cutting first would let a
 * vessel that left the circle and came back be credited the time it was away.) *
 * Each fix belongs to one window (`multiIf`): the windows are disjoint, which
 * parseActivityVesselsQuery enforces (contract A2).
 */
export function buildActivityHoverQuery(req: ActivityHoverRequest): BuiltQuery {
  const windowParams: Record<string, string> = {};
  const inAnyWindow: string[] = [];
  const windowIndex: string[] = [];
  req.windows.forEach((w, i) => {
    windowParams[`w${i}f`] = isoToCh(w.from);
    windowParams[`w${i}t`] = isoToCh(w.to);
    const test = `(${inWindow(`w${i}f`, `w${i}t`)})`;
    inAnyWindow.push(test);
    windowIndex.push(test, String(i));
  });
  const anyWindow = `(${inAnyWindow.join(" OR ")})`;
  const area = hoverPrefilter(req.lat, req.lon, req.radiusKm);
  const areaParams: Record<string, number> = {
    minLat: area.minLat,
    maxLat: area.maxLat,
  };
  const lonTerms = area.lonRanges.map(([min, max], i) => {
    areaParams[`lon${i}Min`] = min;
    areaParams[`lon${i}Max`] = max;
    return `(longitude >= {lon${i}Min:Float64} AND longitude <= {lon${i}Max:Float64})`;
  });
  const band = bandFilter(speedBandGroups(req.types));
  const minRunSeconds = req.minRunSeconds ?? ACTIVITY_DEFAULT_MIN_RUN_SECONDS;
  const track = runTrack(minRunSeconds, band.predicate, "vessel_id, w");
  const run = runStage(minRunSeconds, "vessel_id, w");
  const query = `
  WITH
  ${REGISTRY_CTE},
  cand AS (
    SELECT DISTINCT vessel_id
    FROM ais_position_fixes
    WHERE ${anyWindow}
      AND latitude >= {minLat:Float64} AND latitude <= {maxLat:Float64}
      AND (${lonTerms.join(" OR ")})
      AND ${band.predicate}
  ),
  fx AS (
    SELECT vessel_id, multiIf(${windowIndex.join(", ")}, -1) AS w, event_time,
      ${track.points} AS p
    FROM ais_position_fixes
    WHERE ${anyWindow}
      AND vessel_id IN (SELECT vessel_id FROM cand)
      ${track.filter}
    GROUP BY vessel_id, w, event_time
  ),
  credited AS (
    SELECT vessel_id, w, ${run.eventTime}tupleElement(p, 1) AS la,
      tupleElement(p, 2) AS lo, ${track.gap} AS gap_s
    FROM fx
  ),
  ${run.ctes}
  centred AS (
    SELECT vessel_id, w, gap_s,
      round((${CELL_IX} + 0.5) * {gridLon:Float64}, 3) AS clon,
      round((${CELL_IY} + 0.5) * {gridLat:Float64}, 3) AS clat
    FROM ${run.from}
    ${where(run.keep)}
  ),
  per_vessel AS (
    SELECT w, vessel_id, sum(${CREDIT_SECONDS}) / 60 AS minutes
    FROM centred
    WHERE 2 * {earthKm:Float64} * asin(sqrt(
        pow(sin(radians(clat - {lat:Float64}) / 2), 2)
        + cos(radians({lat:Float64})) * cos(radians(clat))
          * pow(sin(radians(clon - {lon:Float64}) / 2), 2)
      )) <= {radiusKm:Float64}
    GROUP BY w, vessel_id
    HAVING minutes > 0
  )
  SELECT per_vessel.w AS w, per_vessel.vessel_id AS vessel_id, reg.name AS name,
    reg.flag AS flag, reg.type_id AS type_id, per_vessel.minutes AS minutes
  FROM per_vessel INNER JOIN reg ON per_vessel.vessel_id = reg.vessel_id`;
  return {
    query,
    query_params: {
      ...windowParams,
      flags: req.flags,
      types: req.types,
      ...band.params,
      maxGap: ACTIVITY_MAX_GAP_SECONDS,
      ...(minRunSeconds > 0 ? { minRun: minRunSeconds } : {}),
      gridLon: ACTIVITY_GRID.lonDeg,
      gridLat: ACTIVITY_GRID.latDeg,
      ...areaParams,
      lat: req.lat,
      lon: req.lon,
      radiusKm: req.radiusKm,
      earthKm: ACTIVITY_EARTH_RADIUS_KM,
    },
  };
}

/**
 * The tracks query for one window. Exported so tests can guard what reaches prod.
 *
 * Runs are the heatmap's (`buildActivityCellsQuery`): the same band, gap rule
 * and minimum, computed over each candidate vessel's WHOLE in-window track,
 * so a run is never cut by the bbox. Without a minimum, off-band fixes are
 * dropped before runs are formed, as the heatmap does; with one, an off-band
 * fix ends the run.
 *
 * Two fixes at one instant (pre-merge duplicates, two sources) are one: the
 * latest ingested wins (`argMax` by ingest time, then source id), with or
 * without a minimum, as clickhouse-repository.ts reads fixes. The candidate
 * scan reads raw fixes, so it is a superset of the vessels whose chosen fix
 * is in the bbox; the per-run bbox test decides.
 *
 * Time is the stored milliseconds, never second boundaries: the gap rule,
 * the credit, the minimum and the jump speed all use the elapsed time
 * between the two fixes. (The heatmap still counts second boundaries.)
 *
 * One rule more than the heatmap: a step faster than
 * `ACTIVITY_TRACKS_MAX_STEP_KNOTS` between two consecutive fixes (or two
 * fixes at one instant over a cable apart) is a bad position, and ends the
 * run just as a step over the gap rule does, crediting nothing. It is judged
 * on the ORIGINAL fixes, before any thinning, so every zoom sees the same
 * runs. Each resulting piece is then a run of its own: its credit, the
 * minimum, its bbox contact and its first and last fix are its own.
 *
 * The bbox picks the candidate vessels (an in-band fix inside it) and then
 * the runs (at least one fix inside); a picked run is returned whole, so its
 * first and last time are its own.
 *
 * Thinning starts here: within a run, consecutive fixes in one `tolerance`
 * grid cell fold to the first of them; a later return to that cell is a new
 * visit and keeps its own vertex. A run's first and last fix are always
 * kept. Douglas–Peucker then runs in TypeScript.
 */
export function buildActivityTracksQuery(
  req: ActivityTracksRequest,
): BuiltQuery {
  const band = bandFilter(speedBandGroups(req.types));
  const minRunSeconds = req.minRunSeconds ?? ACTIVITY_DEFAULT_MIN_RUN_SECONDS;
  // `fx` picks the latest-ingested fix per instant first, then (without a
  // minimum) keeps it only if in band: filtering first would let an older
  // in-band version stand in for a newer off-band one.
  const inBandOnly = minRunSeconds > 0 ? "" : "HAVING tupleElement(p, 3) = 1";
  const window = inWindow("from", "to");
  const inBbox = (lon: string, lat: string) =>
    `${lon} >= {minLon:Float64} AND ${lon} <= {maxLon:Float64}
        AND ${lat} >= {minLat:Float64} AND ${lat} <= {maxLat:Float64}`;
  // The vessel's previous fix (`fallback` on its first).
  const previous = (
    expr: string,
    fallback = expr,
  ) => `lagInFrame(${expr}, 1, ${fallback}) OVER (
        PARTITION BY vessel_id ORDER BY event_time
        ROWS BETWEEN 1 PRECEDING AND CURRENT ROW)`;
  const cell = (deg: string) => `toInt64(floor(${deg} / {tolerance:Float64}))`;
  const query = `
  WITH
  ${REGISTRY_CTE},
  fx AS (
    SELECT vessel_id, event_time,
      argMax((latitude, longitude, toUInt8(ifNull(${band.predicate}, 0))),
        (ingest_time, source_id)) AS p
    FROM ais_position_fixes
    WHERE ${window}
      AND vessel_id IN (
        SELECT DISTINCT vessel_id FROM ais_position_fixes
        WHERE ${window}
          AND ${inBbox("longitude", "latitude")}
          AND ${band.predicate})
      AND vessel_id IN (SELECT vessel_id FROM reg)
    GROUP BY vessel_id, event_time
    ${inBandOnly}
  ),
  stepped AS (
    SELECT vessel_id, event_time, tupleElement(p, 1) AS la,
      tupleElement(p, 2) AS lo, tupleElement(p, 3) AS in_band,
      ${previous("tupleElement(p, 3)", "toUInt8(0)")} AS prev_in_band,
      ${previous("tupleElement(p, 1)")} AS prev_la,
      ${previous("tupleElement(p, 2)")} AS prev_lo,
      toUnixTimestamp64Milli(event_time)
        - toUnixTimestamp64Milli(${previous("event_time")}) AS step_ms
    FROM fx
  ),
  credited AS (
    SELECT vessel_id, event_time, la, lo, in_band,
      2 * {earthNm:Float64} * asin(sqrt(least(1,
        pow(sin(radians(la - prev_la) / 2), 2)
        + cos(radians(prev_la)) * cos(radians(la))
          * pow(sin(radians(lo - prev_lo) / 2), 2)))) AS step_nm,
      if(step_ms > 0, step_nm * 3600000 > {maxKnots:Float64} * step_ms,
        step_nm > {sameSecondNm:Float64}) AS jump,
      in_band = 1 AND prev_in_band = 1 AND step_ms <= {maxGapMs:Int64}
        AND NOT jump AS continues,
      if(continues, step_ms, 0) AS credit_ms,
      ${cell("lo")} != ${cell("prev_lo")} OR ${cell("la")} != ${cell("prev_la")} AS new_cell
    FROM stepped
  ),
  runs AS (
    SELECT *,
      sum(if(continues, 0, 1)) OVER (
        PARTITION BY vessel_id ORDER BY event_time
        ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW) AS run
    FROM credited
  ),
  kept AS (
    SELECT *,
      sum(credit_ms) OVER (PARTITION BY vessel_id, run) AS run_ms,
      min(event_time) OVER (PARTITION BY vessel_id, run) AS run_start,
      max(event_time) OVER (PARTITION BY vessel_id, run) AS run_end,
      max(toUInt8(${inBbox("lo", "la")})) OVER (PARTITION BY vessel_id, run) AS touches
    FROM runs
  ),
  feat AS (
    SELECT vessel_id, run,
      arraySort(v -> v.1, groupArray(
        (toUInt32(toUnixTimestamp(event_time)), round(lo, 5), round(la, 5)))) AS pts
    FROM kept
    WHERE in_band = 1 AND touches = 1
      ${minRunSeconds > 0 ? "AND run_ms >= {minRunMs:Int64}" : ""}
      AND (new_cell OR event_time = run_start OR event_time = run_end)
    GROUP BY vessel_id, run
    HAVING count() >= 2
  )
  SELECT feat.vessel_id, reg.name, reg.flag, reg.type_id, feat.pts
  FROM feat INNER JOIN reg ON feat.vessel_id = reg.vessel_id`;
  return {
    query,
    query_params: {
      from: isoToCh(req.from),
      to: isoToCh(req.to),
      flags: req.flags,
      types: req.types,
      ...band.params,
      maxGapMs: ACTIVITY_MAX_GAP_SECONDS * 1000,
      ...(minRunSeconds > 0 ? { minRunMs: minRunSeconds * 1000 } : {}),
      maxKnots: ACTIVITY_TRACKS_MAX_STEP_KNOTS,
      sameSecondNm: ACTIVITY_TRACKS_SAME_SECOND_NM,
      earthNm: EARTH_RADIUS_NM,
      tolerance: req.tolerance,
      minLon: req.bbox[0],
      minLat: req.bbox[1],
      maxLon: req.bbox[2],
      maxLat: req.bbox[3],
    },
  };
}

/** What the activity routes need from wherever AIS lives. */
export interface ActivityDataSource {
  /** One window's heatmap: one row per lattice cell, per-vessel minutes inside. */
  getActivityCells(req: ActivityCellsRequest): Promise<ActivityCellRow[]>;
  /** Hover: per (window, vessel) minutes for cells whose centre is in the circle. */
  getHoverRows(req: ActivityHoverRequest): Promise<ActivityHoverRow[]>;
  /** One window's fishing runs touching the bbox, grid-thinned (activity-tracks.ts). */
  getActivityTracks(req: ActivityTracksRequest): Promise<ActivityTrackRow[]>;
  /**
   * Can this source answer truthfully right now? `false` makes the routes
   * answer 503 instead of caching an empty past as immutable.
   */
  isReady(): Promise<boolean>;
}

/** Server-side limits on one tracks query; tests may lower them. */
export type ActivityTracksLimits = {
  maxResultRows: number;
  maxResultBytes: number;
};

/** ClickHouse settings for one tracks query: its budget, memory and result limits. */
export function activityTracksSettings(limits: ActivityTracksLimits) {
  return {
    max_execution_time: ACTIVITY_QUERY_BUDGET_SECONDS,
    max_memory_usage: String(ACTIVITY_TRACKS_MAX_MEMORY_BYTES),
    max_result_rows: String(limits.maxResultRows),
    max_result_bytes: String(limits.maxResultBytes),
    // `fx` groups by (vessel_id, event_time), the table's sort-key prefix:
    // aggregated in order it streams instead of holding every fix at once
    // (a busy 800 deg² view over 92 days: 2.7 GB -> 1.2 GB on production).
    optimize_aggregation_in_order: 1 as const,
    result_overflow_mode: "throw" as const,
  };
}

export class ClickhouseActivitySource implements ActivityDataSource {
  private readonly tracksLimits: ActivityTracksLimits;

  constructor(
    private readonly client: ClickHouseClient,
    opts: { tracksLimits?: ActivityTracksLimits } = {},
  ) {
    this.tracksLimits = opts.tracksLimits ?? {
      maxResultRows: ACTIVITY_TRACKS_MAX_RESULT_ROWS,
      maxResultBytes: ACTIVITY_TRACKS_MAX_RESULT_BYTES,
    };
  }

  async getActivityCells(
    req: ActivityCellsRequest,
  ): Promise<ActivityCellRow[]> {
    const built = buildActivityCellsQuery(req);
    const rs = await this.client.query({
      ...built,
      format: "JSONCompactEachRow",
      clickhouse_settings: {
        max_execution_time: ACTIVITY_QUERY_BUDGET_SECONDS,
      },
    });
    return (await rs.json()) as ActivityCellRow[];
  }

  async getHoverRows(req: ActivityHoverRequest): Promise<ActivityHoverRow[]> {
    const built = buildActivityHoverQuery(req);
    const rs = await this.client.query({
      ...built,
      format: "JSONEachRow",
      clickhouse_settings: {
        max_execution_time: ACTIVITY_QUERY_BUDGET_SECONDS,
      },
    });
    const rows = (await rs.json()) as Array<{
      w: number;
      vessel_id: number;
      name: string | null;
      flag: string;
      type_id: number;
      minutes: number | string;
    }>;
    return rows.map((r) => ({
      window: Number(r.w),
      vesselId: Number(r.vessel_id),
      name: r.name?.trim() ? r.name.trim() : null,
      flag: r.flag,
      typeId: Number(r.type_id),
      minutes: Number(r.minutes),
    }));
  }

  async getActivityTracks(
    req: ActivityTracksRequest,
  ): Promise<ActivityTrackRow[]> {
    const built = buildActivityTracksQuery(req);
    let rs: Awaited<ReturnType<ClickHouseClient["query"]>>;
    try {
      // JSONCompact, not JSONCompactEachRow: one framed document that only
      // parses when it arrived whole, with its own row count.
      rs = await this.client.query({
        ...built,
        format: "JSONCompact",
        clickhouse_settings: activityTracksSettings(this.tracksLimits),
      });
    } catch (error) {
      // Refused before the first byte: an ordinary ClickHouse error. Any
      // other failure to open the query (connection refused…) stays as is.
      if ((error as { code?: unknown })?.code === CH_TOO_MANY_ROWS_OR_BYTES) {
        throw new TooManyTrackPointsError(null);
      }
      throw error;
    }
    let text: string;
    try {
      text = await rs.text();
    } catch {
      // The 200 had started: whatever broke the body, the answer is cut short.
      throw new IncompleteUpstreamAnswerError(
        "ClickHouse tracks answer cut short (connection lost mid-body)",
      );
    }
    return readTrackRows(text);
  }

  /** Ready once a registry snapshot exists: without one every answer is empty. */
  async isReady(): Promise<boolean> {
    return (await this.registrySize()) > 0;
  }

  /** Vessels in the latest registry snapshot (0 = never loaded). */
  async registrySize(): Promise<number> {
    const rs = await this.client.query({
      query: `SELECT count() AS n FROM ais_vessel_registry
        WHERE snapshot = (SELECT max(snapshot) FROM ais_vessel_registry)`,
      format: "JSONEachRow",
    });
    const rows = (await rs.json()) as Array<{ n: string | number }>;
    return Number(rows[0]?.n ?? 0);
  }

  /**
   * Writes one whole snapshot in a single INSERT (one block, so readers see
   * all of it or none of it — the `snapshot = max` filter flips atomically).
   */
  async writeRegistrySnapshot(
    rows: RegistryRow[],
    snapshotMs: number,
  ): Promise<void> {
    if (rows.length === 0) return;
    const snapshot = isoToCh(new Date(snapshotMs).toISOString());
    await this.client.insert({
      table: "ais_vessel_registry",
      values: rows.map((r) => ({ ...r, snapshot })),
      format: "JSONEachRow",
    });
  }
}

/**
 * A tracks answer's rows, only if the body is one whole JSONCompact document:
 * it parses, carries no `exception` (24.x writes an error after the first
 * rows there), its `rows` count matches `data`, and every row is one run.
 * A body cut short, or with an error appended as text (25.11+ tags it), does
 * not parse. An error that is the result limit is `too_many_points`; anything
 * else is `IncompleteUpstreamAnswerError`.
 */
export function readTrackRows(text: string): ActivityTrackRow[] {
  let body: { data?: unknown; rows?: unknown; exception?: unknown } | null;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  const whole =
    body !== null &&
    typeof body === "object" &&
    !("exception" in body) &&
    Array.isArray(body.data) &&
    body.rows === body.data.length;
  if (!whole) {
    const error =
      typeof body?.exception === "string" ? body.exception : text.slice(-4096);
    if (/\bCode: (\d+)\./.exec(error)?.[1] === CH_TOO_MANY_ROWS_OR_BYTES) {
      throw new TooManyTrackPointsError(null);
    }
    throw new IncompleteUpstreamAnswerError(
      "ClickHouse tracks answer cut short (timeout or error mid-stream)",
    );
  }
  const rows = (body as { data: unknown[] }).data;
  if (!rows.every((r) => Array.isArray(r) && r.length === 5)) {
    throw new IncompleteUpstreamAnswerError(
      "ClickHouse tracks answer holds a row that is not one run",
    );
  }
  return rows as ActivityTrackRow[];
}

/** ISO 'YYYY-MM-DDTHH:MM:SS.sssZ' → ClickHouse 'YYYY-MM-DD HH:MM:SS.sss' (UTC). */
function isoToCh(iso: string): string {
  return new Date(iso).toISOString().replace("T", " ").replace("Z", "");
}
