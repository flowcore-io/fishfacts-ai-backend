/**
 * Fishing Activity tracks — the pure half of `/api/ais/activity/tracks`:
 * parameters, thinning, cache key and the response shape. The tracks of any
 * window FishFacts' own rolling track files do not cover (a past year, a
 * custom range), in exactly their shape:
 *
 *   `FeatureCollection` of `LineString`, one feature per fishing run, with
 *   `vessel_id`, `vessel_name`, `flag_iso`, `vessel_type_id` and
 *   `coord_times` (one ISO-second instant per vertex)
 *
 * so fishfacts-fe draws them with the layers, filters and track card it has.
 * A run is the heatmap's: consecutive in-band fixes with no step over the gap
 * rule, and, when a minimum is asked for, credited at least that long; an
 * impossible step (`ACTIVITY_TRACKS_MAX_STEP_KNOTS`) ends one too. The
 * contract lives in the run folder as CONTRACT-custom-tracks.md.
 *
 * Query time follows the window's days and payload follows days × area
 * (Usable dac32931), so the answer is thinned to the zoom it is drawn at:
 * about half a pixel, never finer than FishFacts' own files.
 */
import {
  ACTIVITY_MAX_GLOBAL_WINDOW_DAYS,
  ACTIVITY_RULES_VERSION,
  type ActivityBbox,
  type ActivityError,
  type ActivityQuery,
  bboxAreaDeg2,
  parseActivityQuery,
} from "./activity";

/** FishFacts' own Douglas–Peucker tolerance for its track files, degrees. */
export const ACTIVITY_TRACKS_MIN_TOLERANCE_DEG = 0.0003418;

/** The zooms a request may name. */
export const ACTIVITY_TRACKS_MAX_ZOOM = 22;

/**
 * More vertices than this, after thinning, is `422 too_many_points`: the
 * browser would choke on it before the user saw a line. Today's 30-day preset
 * file is 2.6 M vertices worldwide and draws, slowly.
 */
export const ACTIVITY_TRACKS_MAX_POINTS = 1_500_000;

/**
 * Over 31 days, the largest bbox (deg²) tracks are drawn for: about a country
 * at zoom 6. Measured on prod 2026-12-22 for 92 days (Sep–Nov): ~350 deg² took
 * 2.8–5.9 s and 0.7 GB in ClickHouse, 800 deg² 4.7–13.9 s and 1.0–1.3 GB, and
 * the North Atlantic at zoom 5 (~1 150 deg²) 27–31 s and 2.1–2.7 GB, over the
 * 30 s budget the query had then. Up to 31 days any bbox is fine (the world,
 * 30 days: 3.1 s).
 */
export const ACTIVITY_TRACKS_MAX_LONG_BBOX_DEG2 = 800;

export type ActivityTracksQuery = ActivityQuery & {
  bbox: ActivityBbox;
  zoom: number;
  /** Degrees; derived from `zoom`, carried so the SQL and the thinning agree. */
  tolerance: number;
};

/**
 * Half a pixel of a 256-px tile at `zoom`, in degrees of longitude, and never
 * finer than FishFacts' files: zoom 6 → 0.011°, 8 → 0.0027°, 12+ → 0.0003418°.
 */
export function activityTracksTolerance(zoom: number): number {
  return Math.max(ACTIVITY_TRACKS_MIN_TOLERANCE_DEG, 180 / (256 * 2 ** zoom));
}

/**
 * `/api/ais/activity`'s parameters and its 92-day limit, plus a required
 * `bbox` and `zoom`. Over 31 days the bbox must be at most
 * `ACTIVITY_TRACKS_MAX_LONG_BBOX_DEG2` (800 deg²), stricter than the
 * heatmap's 2 500 deg², and a refusal names the 800.
 */
export function parseActivityTracksQuery(
  params: URLSearchParams,
  nowMs: number,
): ActivityTracksQuery | ActivityError {
  if (params.get("bbox") == null) {
    return {
      status: 400,
      code: "bad_request",
      error: "bbox is required: minLon,minLat,maxLon,maxLat (degrees)",
    };
  }
  const zoomText = params.get("zoom")?.trim() ?? "";
  const zoom = /^\d+$/.test(zoomText) ? Number(zoomText) : Number.NaN;
  if (!Number.isInteger(zoom) || zoom > ACTIVITY_TRACKS_MAX_ZOOM) {
    return {
      status: 400,
      code: "bad_request",
      error: `zoom is required: a whole number from 0 to ${ACTIVITY_TRACKS_MAX_ZOOM}`,
    };
  }
  const tooWide: ActivityError = {
    status: 422,
    code: "global_window_too_long",
    error: `Tracks over ${ACTIVITY_MAX_GLOBAL_WINDOW_DAYS} days need a bbox of at most ${ACTIVITY_TRACKS_MAX_LONG_BBOX_DEG2} deg²`,
  };
  const q = parseActivityQuery(params, nowMs);
  // The heatmap's own gate (2 500 deg²) may refuse first; the limit to name is ours.
  if ("code" in q) return q.code === "global_window_too_long" ? tooWide : q;
  const bbox = q.bbox as ActivityBbox;
  if (
    q.toMs - q.fromMs > ACTIVITY_MAX_GLOBAL_WINDOW_DAYS * 86_400_000 &&
    bboxAreaDeg2(bbox) > ACTIVITY_TRACKS_MAX_LONG_BBOX_DEG2
  ) {
    return tooWide;
  }
  return {
    ...q,
    bbox,
    zoom,
    tolerance: activityTracksTolerance(zoom),
  };
}

/**
 * Bumped whenever what a tracks answer contains changes while the heatmap's
 * does not (thinning, splitting). Past windows are cached as immutable, so
 * this is what retires them. 2: jumps split runs before thinning, and a
 * return to a cell keeps its vertex.
 */
export const ACTIVITY_TRACKS_VERSION = 2;

/** As `activityCacheKey`, with the zoom; a separate namespace. */
export function activityTracksCacheKey(q: ActivityTracksQuery): string {
  return [
    `tracks:v${ACTIVITY_RULES_VERSION}.${ACTIVITY_TRACKS_VERSION}`,
    `${q.from}/${q.to}`,
    q.bbox.map(String).join(","),
    `z${q.zoom}`,
    q.flags.join(","),
    q.types.join(","),
    q.minRunMinutes,
  ].join("|");
}

/**
 * One run from ClickHouse: vessel id, registry name, flag, type id, and its
 * vertices `[unixSeconds, lon, lat]` in time order, already folded to one per
 * visit to a tolerance cell (first and last fix always kept). Already split
 * at impossible steps, so no two consecutive vertices are a jump.
 */
export type ActivityTrackRow = [
  number | string,
  string | null,
  string,
  number | string,
  Array<[number | string, number, number]>,
];

export type ActivityTrackFeature = {
  type: "Feature";
  geometry: { type: "LineString"; coordinates: Array<[number, number]> };
  properties: {
    vessel_id: number;
    vessel_name: string | null;
    flag_iso: string;
    vessel_type_id: number;
    coord_times: string[];
  };
};

export type ActivityTracksMeta = {
  from: string;
  to: string;
  bbox: ActivityBbox;
  zoom: number;
  tolerance: number;
  minRunMinutes: number;
  points: number;
  generatedAt: string;
  cached: boolean;
};

export type ActivityTrackCollection = {
  type: "FeatureCollection";
  features: ActivityTrackFeature[];
  meta: ActivityTracksMeta;
};

/**
 * A step faster than this between two consecutive fixes is a bad position,
 * not fishing: AIS carries the odd fix on the far side of the world, and one
 * drew a straight line across the whole map (seen on the try-out, 2026-12-22).
 * The run ends there (activity-source.ts, judged on the original fixes); a
 * lone bad fix is left a run of one and dropped. Fishing bands top out at
 * 7.5 kn, so 30 kn leaves room for any real fix.
 */
export const ACTIVITY_TRACKS_MAX_STEP_KNOTS = 30;

/** Two fixes in the same second further apart than this (a cable) are a jump. */
export const ACTIVITY_TRACKS_SAME_SECOND_NM = 0.1;

/** Earth radius for the jump's great-circle step, nautical miles. */
export const ACTIVITY_TRACKS_EARTH_RADIUS_NM = 3440.065;

/**
 * Too many vertices to draw; the route answers `422 too_many_points`.
 * `points` is null when ClickHouse refused the answer first (its result
 * limits, activity-source.ts), so it was never counted.
 */
export class TooManyTrackPointsError extends Error {
  constructor(readonly points: number | null) {
    super(
      points === null
        ? "tracks answer over ClickHouse's result limit"
        : `tracks answer holds ${points} vertices`,
    );
  }
}

/**
 * Douglas–Peucker on `[lon, lat]` in degrees, as FishFacts thins its files.
 * Returns the kept indices, ascending; the first and last are always kept.
 * Iterative, so a 10 000-vertex run cannot overflow the stack.
 */
export function simplifyIndices(
  coords: ReadonlyArray<readonly [number, number]>,
  tolerance: number,
): number[] {
  const n = coords.length;
  if (n <= 2) return coords.map((_, i) => i);
  const keep = new Uint8Array(n);
  keep[0] = 1;
  keep[n - 1] = 1;
  const stack: Array<[number, number]> = [[0, n - 1]];
  const tol2 = tolerance * tolerance;
  while (stack.length) {
    const [first, last] = stack.pop() as [number, number];
    const [ax, ay] = coords[first] as readonly [number, number];
    const [bx, by] = coords[last] as readonly [number, number];
    const dx = bx - ax;
    const dy = by - ay;
    const len2 = dx * dx + dy * dy;
    let worst = -1;
    let worstD2 = tol2;
    for (let i = first + 1; i < last; i++) {
      const [px, py] = coords[i] as readonly [number, number];
      let d2: number;
      if (len2 === 0) {
        d2 = (px - ax) ** 2 + (py - ay) ** 2;
      } else {
        const t = Math.max(
          0,
          Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2),
        );
        d2 = (px - ax - t * dx) ** 2 + (py - ay - t * dy) ** 2;
      }
      if (d2 > worstD2) {
        worstD2 = d2;
        worst = i;
      }
    }
    if (worst > 0) {
      keep[worst] = 1;
      stack.push([first, worst], [worst, last]);
    }
  }
  const out: number[] = [];
  for (let i = 0; i < n; i++) if (keep[i]) out.push(i);
  return out;
}

/**
 * Douglas–Peucker is quadratic in the worst case (a zig-zag it can only peel
 * one vertex at a time: 120 000 vertices took 39 s). A run longer than this
 * is simplified in chunks of this many vertices, each chunk's ends kept, so
 * the work is at most about `n × CHUNK / 2` steps: linear in the vertices.
 * Real runs thin almost the same: a chunk end is a fix the line passes
 * through anyway.
 */
export const ACTIVITY_TRACKS_SIMPLIFY_CHUNK = 256;

/** Shaping hands the event loop back after about this many vertices. */
export const ACTIVITY_TRACKS_YIELD_EVERY_VERTICES = 20_000;

/**
 * Most time shaping one answer may take (after ClickHouse's own 60 s); over
 * it is `504 upstream_timeout`, never cached.
 */
export const ACTIVITY_TRACKS_SHAPING_BUDGET_MS = 10_000;

/** Shaping ran past its budget; the route answers `504 upstream_timeout`. */
export class TracksShapingTimeoutError extends Error {
  constructor(readonly budgetMs: number) {
    super(`shaping the tracks answer took over ${budgetMs} ms`);
  }
}

/**
 * `simplifyIndices` over a run of any length, in chunks of `chunk` vertices
 * that share their end vertex (always kept). `tick(n)` is awaited after each
 * chunk with the vertices it covered, so the caller can yield and keep time.
 */
export async function simplifyRunIndices(
  coords: ReadonlyArray<readonly [number, number]>,
  tolerance: number,
  tick: (vertices: number) => Promise<void> = async () => {},
  chunk = ACTIVITY_TRACKS_SIMPLIFY_CHUNK,
): Promise<number[]> {
  const n = coords.length;
  if (n <= chunk) {
    const kept = simplifyIndices(coords, tolerance);
    await tick(n);
    return kept;
  }
  const out: number[] = [];
  for (let start = 0; start < n - 1; start += chunk - 1) {
    const end = Math.min(start + chunk - 1, n - 1);
    for (const i of simplifyIndices(coords.slice(start, end + 1), tolerance)) {
      // A chunk's first vertex is the previous chunk's last: already in.
      if (start + i > (out[out.length - 1] ?? -1)) out.push(start + i);
    }
    await tick(end - start + 1);
  }
  return out;
}

const yieldToEventLoop = () =>
  new Promise<void>((resolve) => setImmediate(resolve));

const isoSecond = (unixSeconds: number) =>
  `${new Date(unixSeconds * 1000).toISOString().slice(0, 19)}Z`;

/**
 * ClickHouse rows → FishFacts' track-file shape, thinned at `meta.tolerance`.
 * Features are ordered by vessel, then start, so one question always reads as
 * one body. Throws `TooManyTrackPointsError` past `ACTIVITY_TRACKS_MAX_POINTS`
 * and `TracksShapingTimeoutError` past `budgetMs`. Yields to the event loop
 * every `ACTIVITY_TRACKS_YIELD_EVERY_VERTICES`, so other requests are served
 * while a big answer is shaped.
 */
export async function buildActivityTrackCollection(
  rows: ActivityTrackRow[],
  meta: Omit<ActivityTracksMeta, "points">,
  opts: {
    maxPoints?: number;
    budgetMs?: number;
    clock?: () => number;
  } = {},
): Promise<ActivityTrackCollection> {
  const maxPoints = opts.maxPoints ?? ACTIVITY_TRACKS_MAX_POINTS;
  const budgetMs = opts.budgetMs ?? ACTIVITY_TRACKS_SHAPING_BUDGET_MS;
  const clock = opts.clock ?? (() => performance.now());
  const deadline = clock() + budgetMs;
  let sinceYield = 0;
  const tick = async (vertices: number) => {
    sinceYield += vertices;
    if (sinceYield >= ACTIVITY_TRACKS_YIELD_EVERY_VERTICES) {
      sinceYield = 0;
      await yieldToEventLoop();
    }
    if (clock() > deadline) throw new TracksShapingTimeoutError(budgetMs);
  };
  const features: ActivityTrackFeature[] = [];
  let points = 0;
  for (const [vesselId, name, flag, typeId, vertices] of rows) {
    if (vertices.length < 2) continue;
    const coords = vertices.map(
      ([, lon, lat]) => [Number(lon), Number(lat)] as [number, number],
    );
    const kept = await simplifyRunIndices(coords, meta.tolerance, tick);
    points += kept.length;
    if (points > maxPoints) throw new TooManyTrackPointsError(points);
    features.push({
      type: "Feature",
      geometry: {
        type: "LineString",
        coordinates: kept.map((i) => coords[i] as [number, number]),
      },
      properties: {
        vessel_id: Number(vesselId),
        vessel_name: name?.trim() ? name.trim() : null,
        flag_iso: flag.trim(),
        vessel_type_id: Number(typeId),
        coord_times: kept.map((i) =>
          isoSecond(Number((vertices[i] as ActivityTrackRow[4][number])[0])),
        ),
      },
    });
  }
  features.sort(
    (a, b) =>
      a.properties.vessel_id - b.properties.vessel_id ||
      (a.properties.coord_times[0] ?? "").localeCompare(
        b.properties.coord_times[0] ?? "",
      ),
  );
  return {
    type: "FeatureCollection",
    features,
    meta: {
      from: meta.from,
      to: meta.to,
      bbox: meta.bbox,
      zoom: meta.zoom,
      tolerance: meta.tolerance,
      minRunMinutes: meta.minRunMinutes,
      points,
      generatedAt: meta.generatedAt,
      cached: meta.cached,
    },
  };
}
