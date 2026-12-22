/**
 * Executes both activity query builders against a REAL ClickHouse, on tiny
 * synthetic tables made by the production DDL (runClickhouseMigrations), and
 * asserts the minutes they return. The string guards in activity-source.test.ts
 * cannot see units, the gap rule or how the bbox interacts with the lag; this
 * file can.
 *
 * Runs when TEST_CLICKHOUSE_URL is set (CI sets it, with a ClickHouse service
 * container). Without it the suite is skipped, loudly. With it, any setup
 * failure fails the suite: a configured ClickHouse that cannot be reached is a
 * broken test environment, never a pass.
 *
 *   docker run -d --rm -p 127.0.0.1:18124:8123 -e CLICKHOUSE_PASSWORD=test \
 *     clickhouse/clickhouse-server:24.10
 *   TEST_CLICKHOUSE_URL=http://127.0.0.1:18124 TEST_CLICKHOUSE_PASSWORD=test \
 *     bun test test/ais/activity-source.clickhouse.test.ts
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type ClickHouseClient, createClient } from "@clickhouse/client";
import {
  ACTIVITY_DEFAULT_FLAGS,
  ACTIVITY_DEFAULT_TYPES,
  type ActivityBbox,
  type ActivityCellRow,
  activityCellIndex,
  mergeHoverRows,
} from "../../src/ais/activity";
import { ActivityResponseCache } from "../../src/ais/activity-cache";
import { createActivityRouter } from "../../src/ais/activity-routes";
import {
  type ActivityHoverRequest,
  ClickhouseActivitySource,
} from "../../src/ais/activity-source";
import {
  ACTIVITY_TRACKS_MIN_TOLERANCE_DEG,
  type ActivityTrackRow,
  activityTracksTolerance,
  buildActivityTrackCollection,
} from "../../src/ais/activity-tracks";
import { runClickhouseMigrations } from "../../src/ais/clickhouse-migrate";
import type { Env } from "../../src/env";

const CH_URL = process.env.TEST_CLICKHOUSE_URL;
const CH_USER = process.env.TEST_CLICKHOUSE_USER ?? "default";
const CH_PASSWORD = process.env.TEST_CLICKHOUSE_PASSWORD ?? "";
const DATABASE = `activity_test_${process.pid}_${Date.now()}`;

if (!CH_URL) {
  console.warn(
    "[activity-source.clickhouse.test] SKIPPED: set TEST_CLICKHOUSE_URL to execute the activity SQL",
  );
}

const FLAGS = [...ACTIVITY_DEFAULT_FLAGS].sort();
const TYPES = [...ACTIVITY_DEFAULT_TYPES].sort((a, b) => a - b);
/** Inside type 3's [1, 5] kn band. */
const KN = 3;
/** The contract's North Atlantic region. */
const NA: ActivityBbox = [-30, 55, 35, 80];

/** Every scenario has its own vessel and its own day, so they never mix. */
const V = {
  gapRule: 1,
  leavesAndReturns: 2,
  entersFromOutside: 3,
  straddlesEdge: 4,
  antimeridianWest: 5,
  antimeridianEast: 6,
  twoWindows: 7,
  nonFishingType: 8,
  outsidePartOnly: 9,
  insidePartPartner: 10,
  shortAndLongRun: 11,
  steaming: 12,
  twoRuns: 13,
  fourRuns: 14,
  allShort: 15,
  shortTransit: 16,
  atUpperBound: 17,
  jumpAtZoom: 18,
  loneBadFix: 19,
  splitOutside: 20,
  revisit: 21,
  twoZooms: 22,
  subSecondJump: 23,
  subSecondStep: 24,
  gapBySubSecond: 25,
  shortBySubSecond: 26,
  duplicate: 27,
  duplicateFirst: 28,
  staleDuplicate: 29,
} as const;

type Fix = {
  vessel: number;
  at: string; // ISO
  lat: number;
  lon: number;
  speed?: number | null;
  /** Defaults to `at`. */
  ingest?: string;
};

let sourceId = 0;
function row(f: Fix) {
  const t = new Date(f.at).toISOString().replace("T", " ").replace("Z", "");
  return {
    source_id: ++sourceId,
    vessel_id: f.vessel,
    latitude: f.lat,
    longitude: f.lon,
    speed: f.speed === undefined ? KN : f.speed,
    event_time: t,
    ingest_time: f.ingest
      ? new Date(f.ingest).toISOString().replace("T", " ").replace("Z", "")
      : t,
    observed_at: t,
    source: "test",
  };
}

const day = (d: string, hhmm: string) => `2025-10-${d}T${hhmm}:00Z`;
const minuteOf = (d: string, minutes: number) =>
  new Date(Date.parse(day(d, "00:00")) + minutes * 60_000).toISOString();

function fishingRun(
  vessel: number,
  date: string,
  startHour: number,
  hours: number,
  lon: number,
): Fix[] {
  return Array.from({ length: hours * 6 + 1 }, (_, index) => ({
    vessel,
    at: new Date(
      Date.parse(day(date, "00:00")) + (startHour * 60 + index * 10) * 60_000,
    ).toISOString(),
    lat: 62.01,
    lon,
  }));
}

const FIXES: Fix[] = [
  // Gap rule, one cell: 10 + 10 + (dup) + 30 (exactly the cap) + 0 (31 > cap)
  // + 5 = 55 min. The 9 kn fix is out of band: dropped, not a lag boundary.
  ...(
    [
      ["00:00", KN],
      ["00:10", KN],
      ["00:10", KN],
      ["00:15", 9],
      ["00:20", KN],
      ["00:50", KN],
      ["01:21", KN],
      ["01:26", KN],
    ] as const
  ).map(([t, speed]) => ({
    vessel: V.gapRule,
    at: day("01", t),
    lat: 62.01,
    lon: -6.75,
    speed,
  })),

  // The cold review's case: inside NA, out across lat 55 for one fix, back in.
  { vessel: V.leavesAndReturns, at: day("02", "00:00"), lat: 55.01, lon: 0.05 },
  { vessel: V.leavesAndReturns, at: day("02", "00:10"), lat: 54.97, lon: 0.05 },
  { vessel: V.leavesAndReturns, at: day("02", "00:20"), lat: 55.01, lon: 0.05 },

  // Starts outside NA, then enters: the first fix inside is credited the
  // 10 min since the fix outside it.
  {
    vessel: V.entersFromOutside,
    at: day("03", "00:00"),
    lat: 54.97,
    lon: 0.05,
  },
  {
    vessel: V.entersFromOutside,
    at: day("03", "00:10"),
    lat: 55.01,
    lon: 0.05,
  },
  {
    vessel: V.entersFromOutside,
    at: day("03", "00:20"),
    lat: 55.01,
    lon: 0.05,
  },

  // A cell that straddles the bbox edge (cell [54.99, 55.02) vs minLat 55):
  // fixes on both sides of the edge, all in that one cell: 10 + 10 + 25 min.
  // (Clipped to the bbox, the two inside fixes would be 45 min apart: 0.)
  { vessel: V.straddlesEdge, at: day("04", "00:00"), lat: 55.01, lon: 0.05 },
  { vessel: V.straddlesEdge, at: day("04", "00:10"), lat: 54.995, lon: 0.05 },
  { vessel: V.straddlesEdge, at: day("04", "00:20"), lat: 54.995, lon: 0.05 },
  { vessel: V.straddlesEdge, at: day("04", "00:45"), lat: 55.01, lon: 0.05 },

  // A returned edge cell [54.99, 55.02) that one vessel fishes only in the part
  // OUTSIDE the bbox (minLat 55): no raw fix of its is inside the bbox, but
  // its minutes belong to a cell the regional answer returns.
  { vessel: V.outsidePartOnly, at: day("08", "00:00"), lat: 54.995, lon: 0.05 },
  { vessel: V.outsidePartOnly, at: day("08", "00:10"), lat: 54.995, lon: 0.05 },
  {
    vessel: V.insidePartPartner,
    at: day("08", "00:00"),
    lat: 55.01,
    lon: 0.05,
  },
  {
    vessel: V.insidePartPartner,
    at: day("08", "00:10"),
    lat: 55.01,
    lon: 0.05,
  },

  // The antimeridian, one vessel on each side, each on its own day.
  {
    vessel: V.antimeridianWest,
    at: day("05", "00:00"),
    lat: -40,
    lon: -179.95,
  },
  {
    vessel: V.antimeridianWest,
    at: day("05", "00:10"),
    lat: -40,
    lon: -179.95,
  },
  { vessel: V.antimeridianEast, at: day("06", "00:00"), lat: -40, lon: 179.95 },
  { vessel: V.antimeridianEast, at: day("06", "00:10"), lat: -40, lon: 179.95 },

  // Two adjacent hover windows: 00:00–01:00 and 01:00–02:00.
  ...["00:30", "00:50", "01:05", "01:15"].map((t) => ({
    vessel: V.twoWindows,
    at: day("07", t),
    lat: 62.01,
    lon: -6.75,
  })),

  // The minimum run: a 20-min run (00:00–00:20), a 40-min hole that ends it,
  // then a 40-min run (01:00–01:40). Only the second is credited.
  ...[
    "00:00",
    "00:10",
    "00:20",
    "01:00",
    "01:10",
    "01:20",
    "01:30",
    "01:40",
  ].map((t) => ({
    vessel: V.shortAndLongRun,
    at: day("09", t),
    lat: 62.01,
    lon: -6.75,
  })),

  // A pelagic vessel's band reaches 7.5 kn; 8 kn is steaming.
  ...["00:00", "00:10", "00:20", "00:30", "00:40"].map((t) => ({
    vessel: V.steaming,
    at: day("10", t),
    lat: 62.01,
    lon: -6.75,
    speed: 8,
  })),

  ...fishingRun(V.twoRuns, "11", 0, 5, -6.75),
  ...fishingRun(V.twoRuns, "11", 6, 2, -7.75),
  ...fishingRun(V.fourRuns, "12", 0, 1, -7.75),
  ...fishingRun(V.fourRuns, "12", 2, 2, -7.75),
  ...fishingRun(V.fourRuns, "12", 5, 1, -7.75),
  ...fishingRun(V.fourRuns, "12", 7, 5, -6.75),
  ...fishingRun(V.allShort, "12", 7, 2, -6.75),

  ...fishingRun(V.shortTransit, "13", 0, 2, -7.75),
  {
    vessel: V.shortTransit,
    at: day("13", "02:10"),
    lat: 62.01,
    lon: -7.25,
    speed: 8,
  },
  ...fishingRun(V.shortTransit, "13", 0, 5, -6.75).map((fix) => ({
    ...fix,
    at: new Date(Date.parse(fix.at) + 140 * 60_000).toISOString(),
  })),

  // A fix exactly at the window's end belongs to the next window.
  ...(
    [
      ["14", "23:40", -6.75],
      ["14", "23:50", -6.74],
      ["15", "00:00", -6.73],
    ] as const
  ).map(([d, t, lon]) => ({
    vessel: V.atUpperBound,
    at: day(d, t),
    lat: 62.01,
    lon,
  })),

  // The cold review's zoom-dependent jump: a fix a minute, 0.001° apart, then
  // 0.121° (~205 kn) between minutes 9 and 10. Thinned first, zoom 3 kept
  // minutes 0, 1, 10, 11 and saw a 9-minute step under 30 kn.
  ...[
    ...Array.from({ length: 10 }, (_, i) => -6.75 + 0.001 * i),
    -6.62,
    -6.619,
  ].map((lon, i) => ({
    vessel: V.jumpAtZoom,
    at: minuteOf("15", i),
    lat: 62,
    lon,
  })),
  // One bad fix on the far side of the world, between real ones.
  ...(
    [
      [-6.75, 62.01],
      [-6.73, 62.02],
      [179.9, 61.9],
      [-6.71, 62.03],
      [-6.69, 62.04],
    ] as const
  ).map(([lon, lat], i) => ({
    vessel: V.loneBadFix,
    at: minuteOf("15", i * 10),
    lat,
    lon,
  })),

  // The cold review's split run: 10 min near the Faroes, a jump to the North
  // Sea, 10 min there. Neither piece is 25 min; the second is outside the bbox.
  ...(
    [
      [-6.76, 62],
      [-6.75, 62],
      [0, 55],
      [0.01, 55],
    ] as const
  ).map(([lon, lat], i) => ({
    vessel: V.splitOutside,
    at: minuteOf("16", i * 10),
    lat,
    lon,
  })),

  // The cold review's out-and-back: east, back to the minute-10 spot, north.
  ...(
    [
      [-6.76, 62],
      [-6.75, 62],
      [-6.73, 62],
      [-6.75, 62],
      [-6.75, 62.01],
    ] as const
  ).map(([lon, lat], i) => ({
    vessel: V.revisit,
    at: minuteOf("17", i * 10),
    lat,
    lon,
  })),

  // Seven fixes 0.01° apart, all inside one zoom-3 cell (0.0879°).
  ...Array.from({ length: 7 }, (_, i) => ({
    vessel: V.twoZooms,
    at: minuteOf("18", i * 10),
    lat: 62.01,
    lon: -6.76 + 0.01 * i,
  })),

  // The second cold review's elapsed-time cases, at latitude 0: two fixes
  // each, times in milliseconds.
  ...(
    [
      // 200 ms, 0.0001° (~108 kn): a jump.
      [V.subSecondJump, "19", "00:00:00.900", 0, "00:00:01.100", 0.0001],
      // 800 ms within one second, 0.00001° (~2.7 kn): a run.
      [V.subSecondStep, "20", "00:00:00.100", 0.00001, "00:00:00.900", 0.00002],
      // 30 min 0.8 s: over the gap rule.
      [V.gapBySubSecond, "21", "00:00:00.100", 0, "00:30:00.900", 0.001],
      // 59.9 s: under a one-minute minimum.
      [V.shortBySubSecond, "22", "00:00:00.100", 0, "00:01:00.000", 0.001],
    ] as const
  ).flatMap(([vessel, d, t1, lon1, t2, lon2]) => [
    { vessel, at: `2025-10-${d}T${t1}Z`, lat: 0, lon: lon1 },
    { vessel, at: `2025-10-${d}T${t2}Z`, lat: 0, lon: lon2 },
  ]),

  // The second cold review's duplicates: two fixes at 00:10, the later
  // ingested one the only fix inside the bbox [-6.005, 61, -5.99, 63]. Day 23
  // inserts it second (higher source id), as the review did; day 24 first
  // (lower source id), so ingest time, not source id, must decide.
  ...(
    [
      [V.duplicate, "23", false],
      [V.duplicateFirst, "24", true],
    ] as const
  ).flatMap(([vessel, d, laterFirst]) => {
    const older = { vessel, at: day(d, "00:10"), lat: 62, lon: -6.01 };
    const later = { ...older, lon: -6.0, ingest: day(d, "00:15") };
    return [
      { vessel, at: day(d, "00:00"), lat: 62, lon: -6.01 },
      ...(laterFirst ? [later, older] : [older, later]),
      { vessel, at: day(d, "00:20"), lat: 62, lon: -6.01 },
    ];
  }),

  // The third cold review's duplicate: at 00:10 an older in-band fix at
  // -6.01 and a later-ingested off-band one (9 kn) at -6. The later one wins,
  // so without a minimum 00:10 is dropped, not drawn from the older fix.
  { vessel: V.staleDuplicate, at: day("27", "00:00"), lat: 62, lon: -6 },
  { vessel: V.staleDuplicate, at: day("27", "00:10"), lat: 62, lon: -6.01 },
  {
    vessel: V.staleDuplicate,
    at: day("27", "00:10"),
    lat: 62,
    lon: -6,
    speed: 9,
    ingest: day("27", "00:15"),
  },
  { vessel: V.staleDuplicate, at: day("27", "00:20"), lat: 62, lon: -6 },

  // A registered non-fishing type at fishing speed, right on scenario 1's cell.
  { vessel: V.nonFishingType, at: day("01", "00:00"), lat: 62.01, lon: -6.75 },
  { vessel: V.nonFishingType, at: day("01", "00:10"), lat: 62.01, lon: -6.75 },
];

const REGISTRY = [
  ...Object.values(V)
    .filter((id) => id !== V.nonFishingType)
    .map((vessel_id) => ({
      vessel_id,
      type_id: 3,
      flag: "NZ",
      name: `Test ${vessel_id}`,
    })),
  { vessel_id: V.nonFishingType, type_id: 1, flag: "NZ", name: "Cargo" },
];
// The steaming scenario's vessel is pelagic, whose band reaches 7.5 kn.
const steamer = REGISTRY.find((r) => r.vessel_id === V.steaming);
if (steamer) steamer.type_id = 2;

let admin: ClickHouseClient | null = null;
let client: ClickHouseClient | null = null;
let source: ClickhouseActivitySource;

function chEnv(): Env {
  return {
    CLICKHOUSE_URL: CH_URL,
    CLICKHOUSE_USER: CH_USER,
    CLICKHOUSE_PASSWORD: CH_PASSWORD,
    CLICKHOUSE_DATABASE: DATABASE,
    CLICKHOUSE_CLUSTER: "",
  } as Env;
}

const THIRTY_MINUTES = 30 * 60;

/**
 * Heatmap minutes per cell key `"ix,iy"`, summed over flags/types. Without a
 * minimum run, as the API answers when none is asked for; the minimum run has
 * its own scenarios, which pass one.
 */
async function cells(
  d: string,
  bbox: ActivityBbox | null,
  minRunSeconds = 0,
): Promise<Map<string, number>> {
  const rows: ActivityCellRow[] = await source.getActivityCells({
    from: day(d, "00:00"),
    to: day(String(Number(d) + 1).padStart(2, "0"), "00:00"),
    bbox,
    flags: FLAGS,
    types: TYPES,
    minRunSeconds,
  });
  return new Map(
    rows.map(([ix, iy, , w]) => [
      `${ix},${iy}`,
      w.reduce((sum, [, , minutes]) => sum + Number(minutes), 0),
    ]),
  );
}

const cellKey = (lat: number, lon: number) =>
  activityCellIndex(lon, lat).join(",");

async function hover(
  windows: ActivityHoverRequest["windows"],
  lat: number,
  lon: number,
  radiusKm: number,
  minRunSeconds = 0,
) {
  return source.getHoverRows({
    windows,
    lat,
    lon,
    radiusKm,
    flags: FLAGS,
    types: TYPES,
    minRunSeconds,
  });
}

const dayWindow = (d: string) => ({
  from: day(d, "00:00"),
  to: day(String(Number(d) + 1).padStart(2, "0"), "00:00"),
});

describe.skipIf(!CH_URL)("activity SQL, executed on ClickHouse", () => {
  beforeAll(async () => {
    // No try/catch: a configured ClickHouse that fails setup fails the suite.
    await runClickhouseMigrations(chEnv());
    admin = createClient({
      url: CH_URL,
      username: CH_USER,
      password: CH_PASSWORD,
    });
    client = createClient({
      url: CH_URL,
      username: CH_USER,
      password: CH_PASSWORD,
      database: DATABASE,
    });
    source = new ClickhouseActivitySource(client);
    await client.insert({
      table: "ais_position_fixes",
      values: FIXES.map(row),
      format: "JSONEachRow",
    });
    await source.writeRegistrySnapshot(
      REGISTRY,
      Date.parse(day("01", "00:00")),
    );
    expect(await source.isReady()).toBe(true);
  });

  afterAll(async () => {
    await client?.close();
    if (admin) {
      await admin.command({ query: `DROP DATABASE IF EXISTS \`${DATABASE}\`` });
      await admin.close();
    }
  });

  test("minutes are the time between in-band fixes, the 30-min cap included, the 31st minute not", async () => {
    const map = await cells("01", null);
    expect(map.get(cellKey(62.01, -6.75))).toBeCloseTo(55, 9);
    expect(map.size).toBe(1); // the non-fishing type adds no cell and no minute
    const rows = await hover([dayWindow("01")], 62.025, -6.75, 1);
    expect(rows.map((r) => [r.vesselId, r.minutes])).toEqual([[V.gapRule, 55]]);
  });

  test("leave the bbox and re-enter: the regional cell keeps the global minutes (A3)", async () => {
    const inside = cellKey(55.01, 0.05);
    const outside = cellKey(54.97, 0.05);
    const global = await cells("02", null);
    const regional = await cells("02", NA);
    expect(global.get(inside)).toBeCloseTo(10, 9);
    expect(global.get(outside)).toBeCloseTo(10, 9);
    expect(regional.get(inside)).toBeCloseTo(10, 9);
    expect(regional.has(outside)).toBe(false); // outside the bbox: not returned
    const rows = await hover([dayWindow("02")], 55.005, 0.05, 1);
    expect(rows.map((r) => r.minutes)).toEqual([10]);
  });

  test("the first fix inside the bbox is credited the gap from the fix outside it", async () => {
    const inside = cellKey(55.01, 0.05);
    const global = await cells("03", null);
    const regional = await cells("03", NA);
    expect(global.get(inside)).toBeCloseTo(20, 9);
    expect(regional.get(inside)).toBeCloseTo(20, 9);
    const rows = await hover([dayWindow("03")], 55.005, 0.05, 1);
    expect(rows.map((r) => r.minutes)).toEqual([20]);
  });

  test("a cell straddling the bbox edge is returned whole", async () => {
    const edge = cellKey(55.01, 0.05);
    expect(cellKey(54.995, 0.05)).toBe(edge);
    const global = await cells("04", null);
    const regional = await cells("04", NA);
    expect(global.get(edge)).toBeCloseTo(45, 9);
    expect(regional.get(edge)).toBeCloseTo(45, 9);
  });

  test("a vessel only in the outside part of a returned edge cell still counts there", async () => {
    const edge = cellKey(55.01, 0.05);
    expect(cellKey(54.995, 0.05)).toBe(edge);
    const global = await cells("08", null);
    const regional = await cells("08", NA);
    expect(global.get(edge)).toBeCloseTo(20, 9);
    expect(regional.get(edge)).toBeCloseTo(20, 9);
    const rows = await hover([dayWindow("08")], 55.005, 0.05, 1);
    expect(
      rows
        .map((r) => [r.vesselId, r.minutes])
        .sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0)),
    ).toEqual([
      [V.outsidePartOnly, 10],
      [V.insidePartPartner, 10],
    ]);
  });

  test("regional = global = hover, cell by cell, for every scenario day", async () => {
    for (const d of ["01", "02", "03", "04", "07", "08"]) {
      const global = await cells(d, null);
      const regional = await cells(d, NA);
      for (const [key, minutes] of regional) {
        expect(global.get(key)).toBeCloseTo(minutes, 9);
      }
      for (const [key, minutes] of global) {
        const [ix = 0, iy = 0] = key.split(",").map(Number);
        const [lon, lat] = [(ix + 0.5) * 0.1, (iy + 0.5) * 0.03];
        const rows = await hover([dayWindow(d)], lat, lon, 1);
        expect(rows.reduce((s, r) => s + r.minutes, 0)).toBeCloseTo(minutes, 9);
      }
    }
  });

  test("antimeridian: a hover east of ±180 finds the vessel just west of it", async () => {
    const global = await cells("05", null);
    expect(global.get(cellKey(-40, -179.95))).toBeCloseTo(10, 9);
    const rows = await hover([dayWindow("05")], -40.005, 179.95, 25);
    expect(rows.map((r) => [r.vesselId, r.minutes])).toEqual([
      [V.antimeridianWest, 10],
    ]);
  });

  test("antimeridian: a hover west of ±180 finds the vessel just east of it", async () => {
    const global = await cells("06", null);
    expect(global.get(cellKey(-40, 179.95))).toBeCloseTo(10, 9);
    const rows = await hover([dayWindow("06")], -40.005, -179.95, 25);
    expect(rows.map((r) => [r.vesselId, r.minutes])).toEqual([
      [V.antimeridianEast, 10],
    ]);
  });

  test("hover windows: each is its own track, as its own heatmap is, and the minutes add", async () => {
    const w0 = { from: day("07", "00:00"), to: day("07", "01:00") };
    const w1 = { from: day("07", "01:00"), to: day("07", "02:00") };
    const rows = await hover([w0, w1], 62.025, -6.75, 1);
    // w0: 00:50 is credited 20; w1: 01:05 starts a new track, 01:15 gets 10
    expect(
      rows
        .map((r) => [r.window, r.minutes])
        .sort((a, b) => (a[0] ?? 0) - (b[0] ?? 0)),
    ).toEqual([
      [0, 20],
      [1, 10],
    ]);
    const merged = mergeHoverRows(rows);
    expect(merged.vessels).toHaveLength(1);
    expect(merged.vessels[0]?.minutes).toBeCloseTo(30, 9);
  });

  test("a run credited less than the minimum credits nothing; a longer one all of it", async () => {
    const key = cellKey(62.01, -6.75);
    // Off: 20 + 40 min. On: the 20-min run goes, the 40-min run stays whole.
    expect((await cells("09", null)).get(key)).toBeCloseTo(60, 9);
    expect((await cells("09", null, THIRTY_MINUTES)).get(key)).toBeCloseTo(
      40,
      9,
    );
    expect((await cells("09", NA, THIRTY_MINUTES)).get(key)).toBeCloseTo(40, 9);
    const rows = await hover(
      [dayWindow("09")],
      62.025,
      -6.75,
      1,
      THIRTY_MINUTES,
    );
    expect(rows.map((r) => [r.vesselId, r.minutes])).toEqual([
      [V.shortAndLongRun, 40],
    ]);
  });

  test.each([
    ["11", V.twoRuns, 120],
    ["12", V.fourRuns, 240],
  ])(
    "a 3 h minimum leaves only the 5 h run on day %s",
    async (date, vesselId, shortMinutes) => {
      const longCell = cellKey(62.01, -6.75);
      const shortCell = cellKey(62.01, -7.75);
      const off = await cells(date, null);
      expect(off.get(shortCell)).toBe(shortMinutes);
      expect(off.get(longCell)).toBe(date === "12" ? 420 : 300);

      const selectedMinimum = 3 * 60 * 60;
      expect(await cells(date, null, selectedMinimum)).toEqual(
        new Map([[longCell, 300]]),
      );
      expect(
        await hover([dayWindow(date)], 62.025, -7.75, 1, selectedMinimum),
      ).toEqual([]);
      const rows = await hover(
        [dayWindow(date)],
        62.025,
        -6.75,
        1,
        selectedMinimum,
      );
      expect(mergeHoverRows(rows)).toMatchObject({
        vesselCount: 1,
        totalMinutes: 300,
        vessels: [{ vesselId, minutes: 300 }],
      });
    },
  );

  test("a short observed transit splits fishing runs when a higher minimum is selected", async () => {
    const longCell = cellKey(62.01, -6.75);
    const shortCell = cellKey(62.01, -7.75);
    const off = await cells("13", null);
    expect(off.get(shortCell)).toBe(120);
    expect(off.get(longCell)).toBe(320);

    const minimum = 3 * 60 * 60;
    expect(await cells("13", null, minimum)).toEqual(
      new Map([[longCell, 300]]),
    );
    expect(await cells("13", NA, minimum)).toEqual(new Map([[longCell, 300]]));
    expect(await hover([dayWindow("13")], 62.025, -7.75, 1, minimum)).toEqual(
      [],
    );
    expect(
      await hover([dayWindow("13")], 62.025, -6.75, 1, minimum),
    ).toMatchObject([{ minutes: 300, vesselId: V.shortTransit }]);
  });

  test("a run exactly at the minimum still counts", async () => {
    expect(
      (await cells("11", null, 2 * 60 * 60)).get(cellKey(62.01, -7.75)),
    ).toBe(120);
  });

  test("a pelagic vessel at 8 kn is steaming: no cell, no hover row", async () => {
    expect((await cells("10", null)).size).toBe(0);
    expect(await hover([dayWindow("10")], 62.025, -6.75, 1)).toEqual([]);
  });

  /** Runs per vessel as `[vesselId, [[HH:MM, lon, lat], …]]`, in start order. */
  async function tracks(
    d: string,
    bbox: ActivityBbox,
    minRunSeconds = 0,
    tolerance = ACTIVITY_TRACKS_MIN_TOLERANCE_DEG,
  ) {
    const rows: ActivityTrackRow[] = await source.getActivityTracks({
      ...dayWindow(d),
      bbox,
      flags: FLAGS,
      types: TYPES,
      tolerance,
      minRunSeconds,
    });
    const hhmm = (s: number | string) =>
      new Date(Number(s) * 1000).toISOString().slice(11, 16);
    return rows
      .map(
        ([id, , , , pts]) =>
          [
            Number(id),
            pts.map(([t, lon, lat]) => [hhmm(t), lon, lat]),
          ] as const,
      )
      .sort(
        (a, b) =>
          a[0] - b[0] ||
          String(a[1][0]?.[0]).localeCompare(String(b[1][0]?.[0])),
      );
  }

  const FAROES: ActivityBbox = [-8, 61.5, -6, 62.5];

  test("tracks: runs split at the gap rule; a stay in one cell folds to its first fix; first and last kept", async () => {
    // 00:00–00:50 (the out-of-band 00:15 fix dropped, 00:10 and 00:20 in the
    // start's own cell folded into it), then the 31-min hole, then
    // 01:21–01:26. The cargo vessel is not a fishing type.
    expect(await tracks("01", FAROES)).toEqual([
      [
        V.gapRule,
        [
          ["00:00", -6.75, 62.01],
          ["00:50", -6.75, 62.01],
        ],
      ],
      [
        V.gapRule,
        [
          ["01:21", -6.75, 62.01],
          ["01:26", -6.75, 62.01],
        ],
      ],
    ]);
  });

  test("tracks: a run touching the bbox comes back whole, outside fixes included", async () => {
    expect(await tracks("02", NA)).toEqual([
      [
        V.leavesAndReturns,
        [
          ["00:00", 0.05, 55.01],
          ["00:10", 0.05, 54.97],
          ["00:20", 0.05, 55.01],
        ],
      ],
    ]);
    expect(await tracks("02", FAROES)).toEqual([]);
  });

  test("tracks: the minimum run drops the short run and splits at an observed transit", async () => {
    const [short, long] = await tracks("09", FAROES);
    expect(short?.[1].map(([t]) => t)).toEqual(["00:00", "00:20"]);
    expect(long?.[1].map(([t]) => t)).toEqual(["01:00", "01:40"]);
    expect(
      (await tracks("09", FAROES, 30 * 60)).map(([, pts]) => pts[0]?.[0]),
    ).toEqual(["01:00"]);

    // Off: the 8 kn fix is dropped, but the 20-min step it leaves crosses 1°
    // of longitude (~85 kn), a jump: two runs all the same. (Scenario 1 has
    // an off-band fix dropped inside one run.)
    expect((await tracks("13", FAROES)).map(([, pts]) => pts[0]?.[0])).toEqual([
      "00:00",
      "02:20",
    ]);
    const split = await tracks("13", FAROES, 3 * 60 * 60);
    expect(split).toHaveLength(1);
    expect(split[0]?.[1][0]).toEqual(["02:20", -6.75, 62.01]);
  });

  test("tracks: a run that stays at one spot is its first and last fix", async () => {
    const fine = await tracks("11", [-8, 61.5, -7.5, 62.5]);
    expect(fine).toHaveLength(1);
    expect(fine[0]?.[1].map(([t]) => t)).toEqual(["06:00", "08:00"]);
  });

  test("tracks: the zoom's tolerance sets the fold; a coarser one folds more, never the ends", async () => {
    const times = async (zoom: number) =>
      (await tracks("18", FAROES, 0, activityTracksTolerance(zoom))).map(
        ([, pts]) => pts.map(([t]) => t),
      );
    expect(await times(12)).toEqual([
      ["00:00", "00:10", "00:20", "00:30", "00:40", "00:50", "01:00"],
    ]);
    expect(await times(3)).toEqual([["00:00", "01:00"]]);
  });

  test("tracks: a run exactly at the minimum still comes back", async () => {
    expect(
      (await tracks("11", FAROES, 2 * 60 * 60)).map(([, pts]) => pts[0]?.[0]),
    ).toEqual(["00:00", "06:00"]);
  });

  test("tracks: a fix exactly at the window's end is not in it", async () => {
    expect(await tracks("14", FAROES)).toEqual([
      [
        V.atUpperBound,
        [
          ["23:40", -6.75, 62.01],
          ["23:50", -6.74, 62.01],
        ],
      ],
    ]);
  });

  /** As drawn: `[vesselId, [HH:MM, …]]` per feature, after Douglas–Peucker. */
  async function drawn(
    d: string,
    bbox: ActivityBbox,
    zoom: number,
    minRunSeconds = 0,
    on = source,
  ) {
    const rows = await on.getActivityTracks({
      ...dayWindow(d),
      bbox,
      flags: FLAGS,
      types: TYPES,
      tolerance: activityTracksTolerance(zoom),
      minRunSeconds,
    });
    const body = await buildActivityTrackCollection(rows, {
      ...dayWindow(d),
      bbox,
      zoom,
      tolerance: activityTracksTolerance(zoom),
      minRunMinutes: minRunSeconds / 60,
      generatedAt: "2026-12-22T00:00:00.000Z",
      cached: false,
    });
    return body.features.map(
      (f) =>
        [
          f.properties.vessel_id,
          f.properties.coord_times.map((t) => t.slice(11, 16)),
        ] as const,
    );
  }

  test("tracks: a jump splits the run on the original fixes, so every zoom draws the same runs", async () => {
    const pieces: Array<readonly [number, string[]]> = [
      [V.jumpAtZoom, ["00:00", "00:09"]],
      [V.jumpAtZoom, ["00:10", "00:11"]],
    ];
    const jumpOnly = (f: readonly [number, string[]]) => f[0] === V.jumpAtZoom;
    expect((await drawn("15", FAROES, 12)).filter(jumpOnly)).toEqual(pieces);
    expect((await drawn("15", FAROES, 3)).filter(jumpOnly)).toEqual(pieces);
  });

  test("tracks: a lone fix on the far side of the world is cut out; the real pieces stay", async () => {
    expect(
      (await drawn("15", FAROES, 12)).filter(([id]) => id === V.loneBadFix),
    ).toEqual([
      [V.loneBadFix, ["00:00", "00:10"]],
      [V.loneBadFix, ["00:30", "00:40"]],
    ]);
  });

  test("tracks: each piece of a split run must qualify and touch the bbox on its own", async () => {
    const bbox: ActivityBbox = [-7, 61, -6, 63];
    expect(await drawn("16", bbox, 12, 25 * 60)).toEqual([]);
    expect(await drawn("16", bbox, 12)).toEqual([
      [V.splitOutside, ["00:00", "00:10"]],
    ]);
  });

  test("tracks: a return to a cell keeps its vertex, so an out-and-back keeps its turn", async () => {
    const bbox: ActivityBbox = [-7, 61, -6, 63];
    expect(
      (await tracks("17", bbox)).map(([, pts]) => pts.map(([t]) => t)),
    ).toEqual([["00:00", "00:10", "00:20", "00:30", "00:40"]]);
    expect(await drawn("17", bbox, 12)).toEqual([
      [V.revisit, ["00:00", "00:20", "00:30", "00:40"]],
    ]);
  });

  test("tracks: steps are elapsed milliseconds, not second boundaries", async () => {
    const equator: ActivityBbox = [-1, -1, 1, 1];
    // 200 ms across a second boundary at ~108 kn: a jump, two lone fixes.
    expect(await tracks("19", equator)).toEqual([]);
    // 800 ms inside one second at ~2.7 kn: one run.
    expect(await tracks("20", equator)).toEqual([
      [
        V.subSecondStep,
        [
          ["00:00", 0.00001, 0],
          ["00:00", 0.00002, 0],
        ],
      ],
    ]);
    // 30 min 0.8 s is over the gap rule.
    expect(await tracks("21", equator)).toEqual([]);
    // 59.9 s of credit is under a one-minute minimum; without one it is a run.
    expect(await tracks("22", equator, 60)).toEqual([]);
    expect(await tracks("22", equator)).toHaveLength(1);
  });

  test("tracks: duplicate fixes resolve to the latest ingested, with or without a minimum", async () => {
    const bbox: ActivityBbox = [-6.005, 61, -5.99, 63];
    const expected: Array<readonly [number, Array<Array<string | number>>]> = [
      [
        V.duplicate,
        [
          ["00:00", -6.01, 62],
          ["00:10", -6, 62],
          ["00:20", -6.01, 62],
        ],
      ],
    ];
    expect(await tracks("23", bbox)).toEqual(expected);
    expect(await tracks("23", bbox, 60)).toEqual(expected);
    const first = expected.map(([, pts]) => [V.duplicateFirst, pts] as const);
    expect(await tracks("24", bbox)).toEqual(first);
    expect(await tracks("24", bbox, 60)).toEqual(first);
  });

  test("tracks: the latest-ingested fix decides the band before off-band fixes drop", async () => {
    const bbox: ActivityBbox = [-6.02, 61.9, -5.99, 62.1];
    expect(await tracks("27", bbox)).toEqual([
      [
        V.staleDuplicate,
        [
          ["00:00", -6, 62],
          ["00:20", -6, 62],
        ],
      ],
    ]);
  });

  test("tracks: the query carries its result limits, and a real refusal is 422 too_many_points", async () => {
    const request = (limits: {
      maxResultRows: number;
      maxResultBytes: number;
    }) => {
      const limited = new ClickhouseActivitySource(client as ClickHouseClient, {
        tracksLimits: limits,
      });
      const cache = new ActivityResponseCache({
        store: null,
        memoryMaxBytes: 10_000_000,
        mutableTtlMs: 300_000,
      });
      return createActivityRouter({ source: limited, cache }).request(
        `/tracks?from=${day("01", "00:00")}&to=${day("02", "00:00")}&bbox=${FAROES.join(",")}&zoom=12`,
      );
    };
    // Day 1 has two runs.
    const ok = await request({ maxResultRows: 2, maxResultBytes: 1_000_000 });
    expect(ok.status).toBe(200);
    for (const limits of [
      { maxResultRows: 1, maxResultBytes: 1_000_000 },
      { maxResultRows: 1_000, maxResultBytes: 64 },
    ]) {
      const res = await request(limits);
      expect({ status: res.status, code: (await res.json()).code }).toEqual({
        status: 422,
        code: "too_many_points",
      });
    }
  });

  test("windows are UTC whatever the session's timezone", async () => {
    const elsewhere = createClient({
      url: CH_URL,
      username: CH_USER,
      password: CH_PASSWORD,
      database: DATABASE,
      clickhouse_settings: { session_timezone: "America/New_York" },
    });
    try {
      const ny = new ClickhouseActivitySource(elsewhere);
      const req = {
        ...dayWindow("01"),
        bbox: null,
        flags: FLAGS,
        types: TYPES,
        minRunSeconds: 0,
      };
      const utcCells = await source.getActivityCells(req);
      expect(utcCells.length).toBeGreaterThan(0);
      expect(await ny.getActivityCells(req)).toEqual(utcCells);

      const hoverReq = {
        windows: [dayWindow("01")],
        lat: 62.025,
        lon: -6.75,
        radiusKm: 1,
        flags: FLAGS,
        types: TYPES,
        minRunSeconds: 0,
      };
      const utcHover = await source.getHoverRows(hoverReq);
      expect(utcHover.length).toBeGreaterThan(0);
      expect(await ny.getHoverRows(hoverReq)).toEqual(utcHover);

      const utcTracks = await drawn("01", FAROES, 12);
      expect(utcTracks.length).toBeGreaterThan(0);
      expect(await drawn("01", FAROES, 12, 0, ny)).toEqual(utcTracks);
    } finally {
      await elsewhere.close();
    }
  });

  test("tracks: steaming draws nothing", async () => {
    expect(await tracks("10", FAROES)).toEqual([]);
  });
});
