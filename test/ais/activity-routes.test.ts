import { describe, expect, test } from "bun:test";
import { gunzipSync } from "node:zlib";
import type { ActivityCellRow, ActivityHoverRow } from "../../src/ais/activity";
import {
  type ActivityCacheStore,
  ActivityResponseCache,
} from "../../src/ais/activity-cache";
import {
  acceptsGzip,
  classifyUpstreamError,
  createActivityRouter,
} from "../../src/ais/activity-routes";
import {
  type ActivityCellsRequest,
  type ActivityDataSource,
  type ActivityHoverRequest,
  type ActivityTracksRequest,
  IncompleteUpstreamAnswerError,
} from "../../src/ais/activity-source";
import {
  type ActivityTrackRow,
  TooManyTrackPointsError,
} from "../../src/ais/activity-tracks";

const NOW = Date.parse("2026-11-09T12:00:00Z");
const SEASON =
  "/?from=2025-09-10T00:00:00Z&to=2025-10-29T00:00:00Z&bbox=-30,55,35,80";
const HOVER =
  "/vessels?windows=2025-09-10T00:00:00Z/2025-10-29T00:00:00Z,2024-09-10T00:00:00Z/2024-10-29T00:00:00Z&lat=62.2351&lon=-4.25&radiusKm=15";

type Calls = {
  cells: ActivityCellsRequest[];
  hover: ActivityHoverRequest[];
  tracks: ActivityTracksRequest[];
  ready: number;
};

const TRACK_ROW: ActivityTrackRow = [
  "7",
  "NORDBORG ",
  "FO",
  2,
  [
    [1759276800, -6.75, 62.01],
    [1759277400, -6.74, 62.01],
    [1759278000, -6.73, 62.01],
  ],
];

function fakeSource(
  opts: {
    cells?: ActivityCellRow[];
    hover?: ActivityHoverRow[];
    tracks?: ActivityTrackRow[];
    ready?: boolean;
    fail?: unknown;
  } = {},
): { source: ActivityDataSource; calls: Calls } {
  const calls: Calls = { cells: [], hover: [], tracks: [], ready: 0 };
  return {
    calls,
    source: {
      async getActivityCells(req) {
        calls.cells.push(req);
        if (opts.fail) throw opts.fail;
        return opts.cells ?? [[-69, 2067, 2, [["FO", 3, 30]]]];
      },
      async getHoverRows(req) {
        calls.hover.push(req);
        if (opts.fail) throw opts.fail;
        return (
          opts.hover ?? [
            {
              window: 0,
              vesselId: 7,
              name: "NORDBORG",
              flag: "FO",
              typeId: 2,
              minutes: 12.5,
            },
          ]
        );
      },
      async getActivityTracks(req) {
        calls.tracks.push(req);
        if (opts.fail) throw opts.fail;
        return opts.tracks ?? [TRACK_ROW];
      },
      async isReady() {
        calls.ready++;
        return opts.ready ?? true;
      },
    },
  };
}

class MemoryStore implements ActivityCacheStore {
  readonly entries = new Map<string, Uint8Array>();
  async get(key: string) {
    return this.entries.get(key) ?? null;
  }
  async put(key: string, gz: Uint8Array) {
    this.entries.set(key, gz);
  }
}

function makeApp(
  source: ActivityDataSource,
  store: ActivityCacheStore | null = null,
  now = () => NOW,
  tracksShapingBudgetMs?: number,
) {
  const cache = new ActivityResponseCache({
    store,
    memoryMaxBytes: 10_000_000,
    mutableTtlMs: 300_000,
    now,
  });
  return createActivityRouter({ source, cache, now, tracksShapingBudgetMs });
}

async function errorOf(res: Response) {
  return { status: res.status, body: await res.json() };
}

describe("GET /api/ais/activity", () => {
  test("200 GeoJSON in FishFacts' file shape, gzip when asked", async () => {
    const { source, calls } = fakeSource();
    const res = await makeApp(source).request(SEASON, {
      headers: { "Accept-Encoding": "gzip, deflate, br" },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/geo+json");
    expect(res.headers.get("content-encoding")).toBe("gzip");
    expect(res.headers.get("vary")).toBe("Accept-Encoding");
    const body = JSON.parse(
      gunzipSync(new Uint8Array(await res.arrayBuffer())).toString(),
    );
    expect(body.type).toBe("FeatureCollection");
    expect(body.features[0]).toEqual({
      type: "Feature",
      geometry: { type: "Point", coordinates: [-6.85, 62.025] },
      properties: { weights: { FO: { "3": 30 } }, vessels: 2 },
    });
    expect(body.meta).toMatchObject({
      from: "2025-09-10T00:00:00.000Z",
      to: "2025-10-29T00:00:00.000Z",
      bbox: [-30, 55, 35, 80],
      grid: [0.1, 0.03],
      minRunMinutes: 0,
      cached: false,
    });
    // the source gets the normalised query
    expect(calls.cells[0]).toEqual({
      from: "2025-09-10T00:00:00.000Z",
      to: "2025-10-29T00:00:00.000Z",
      bbox: [-30, 55, 35, 80],
      flags: ["CA", "DK", "FO", "GB", "GL", "IE", "IS", "NO", "NZ", "RU", "SE"],
      types: [2, 3, 4, 5, 6, 8, 10, 28, 29],
      minRunSeconds: 0,
    });
  });

  test("no minimum is off; a requested one gets its own cache entry", async () => {
    const { source, calls } = fakeSource();
    const app = makeApp(source);

    for (const [query, minutes] of [
      ["", 0],
      ["&minRunMinutes=0", 0],
      ["&minRunMinutes=10", 10],
      ["&minRunMinutes=180", 180],
    ] as const) {
      const heatmap = await app.request(SEASON + query);
      expect(heatmap.status).toBe(200);
      expect((await heatmap.json()).meta.minRunMinutes).toBe(minutes);
      expect((await app.request(HOVER + query)).status).toBe(200);
    }

    // "" and "0" are the same request, so the second is a cache hit.
    expect(calls.cells.map((req) => req.minRunSeconds)).toEqual([
      0, 600, 10800,
    ]);
    expect(calls.hover.map((req) => req.minRunSeconds)).toEqual([
      0, 600, 10800,
    ]);
  });

  test.each(["", "-1", "2.5", "Infinity", "120min", "132481"])(
    "both routes reject invalid minRunMinutes %j",
    async (minutes) => {
      const { source } = fakeSource();
      const app = makeApp(source);
      expect(
        (await app.request(`${SEASON}&minRunMinutes=${minutes}`)).status,
      ).toBe(400);
      expect(
        (await app.request(`${HOVER}&minRunMinutes=${minutes}`)).status,
      ).toBe(400);
    },
  );

  test("plain JSON when the client does not accept gzip", async () => {
    const { source } = fakeSource();
    const res = await makeApp(source).request(SEASON, {
      headers: { "Accept-Encoding": "gzip;q=0, identity" },
    });
    expect(res.status).toBe(200);
    expect(res.headers.get("content-encoding")).toBeNull();
    const body = (await res.json()) as { features: unknown[] };
    expect(body.features).toHaveLength(1);
  });

  test("a past window is immutable; one ending within 24 h is max-age=300", async () => {
    const { source } = fakeSource();
    const app = makeApp(source);
    const past = await app.request(SEASON);
    expect(past.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    const recent = await app.request(
      `/?from=2026-11-02T00:00:00Z&to=${new Date(NOW - 3_600_000).toISOString()}`,
    );
    expect(recent.headers.get("cache-control")).toBe("public, max-age=300");
  });

  test("a repeat request is served from cache with meta.cached true, without a second query", async () => {
    const { source, calls } = fakeSource();
    const app = makeApp(source);
    const first = (await (await app.request(SEASON)).json()) as {
      meta: { cached: boolean };
    };
    const second = await app.request(SEASON);
    const body = (await second.json()) as { meta: { cached: boolean } };
    expect(first.meta.cached).toBe(false);
    expect(body.meta.cached).toBe(true);
    expect(second.headers.get("x-activity-cache")).toBe("memory");
    expect(calls.cells).toHaveLength(1);
  });

  test("an immutable window built on one pod is served by another from the shared store", async () => {
    const store = new MemoryStore();
    const podA = fakeSource();
    await makeApp(podA.source, store).request(SEASON);
    const podB = fakeSource();
    const res = await makeApp(podB.source, store).request(SEASON);
    expect(res.headers.get("x-activity-cache")).toBe("store");
    expect(podB.calls.cells).toHaveLength(0);
    expect(store.entries.size).toBe(1);
  });

  test("a recent window is never written to the shared store", async () => {
    const store = new MemoryStore();
    const { source } = fakeSource();
    await makeApp(source, store).request(
      `/?from=2026-11-02T00:00:00Z&to=${new Date(NOW - 3_600_000).toISOString()}`,
    );
    expect(store.entries.size).toBe(0);
  });

  test("concurrent identical requests share one build", async () => {
    const { source, calls } = fakeSource();
    const app = makeApp(source);
    const results = await Promise.all([
      app.request(SEASON),
      app.request(SEASON),
      app.request(SEASON),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(calls.cells).toHaveLength(1);
  });

  test.each([
    ["missing to", "/?from=2025-09-10T00:00:00Z", 400, "bad_request"],
    [
      "unknown flag",
      "/?from=2025-10-01T00:00:00Z&to=2025-10-08T00:00:00Z&flags=US",
      400,
      "bad_request",
    ],
    [
      "over 92 days",
      "/?from=2025-06-01T00:00:00Z&to=2025-10-01T00:00:00Z&bbox=-30,55,35,80",
      422,
      "window_too_long",
    ],
    [
      "over 31 days global",
      "/?from=2025-09-10T00:00:00Z&to=2025-10-29T00:00:00Z",
      422,
      "global_window_too_long",
    ],
  ])("%s → %d %s, nothing queried", async (_n, url, status, code) => {
    const { source, calls } = fakeSource();
    const res = await makeApp(source).request(url);
    const { status: got, body } = await errorOf(res);
    expect(got).toBe(status);
    expect(body.code).toBe(code);
    expect(typeof body.error).toBe("string");
    expect(calls.cells).toHaveLength(0);
  });

  test("a source that is not ready → 503 upstream_unavailable, and nothing is cached", async () => {
    const store = new MemoryStore();
    const { source, calls } = fakeSource({ ready: false });
    const res = await makeApp(source, store).request(SEASON);
    const { status, body } = await errorOf(res);
    expect(status).toBe(503);
    expect(body.code).toBe("upstream_unavailable");
    expect(calls.cells).toHaveLength(0);
    expect(store.entries.size).toBe(0);
  });

  test("a ClickHouse timeout → 504 upstream_timeout, and the next request retries", async () => {
    const timeout = Object.assign(
      new Error("Timeout exceeded: elapsed 30.1 seconds"),
      {
        code: "159",
        type: "TIMEOUT_EXCEEDED",
      },
    );
    const { source, calls } = fakeSource({ fail: timeout });
    const app = makeApp(source);
    const { status, body } = await errorOf(await app.request(SEASON));
    expect(status).toBe(504);
    expect(body.code).toBe("upstream_timeout");
    await app.request(SEASON);
    expect(calls.cells).toHaveLength(2);
  });

  test("connection refused → 503 upstream_unavailable", async () => {
    const { source } = fakeSource({
      fail: Object.assign(new Error("connect ECONNREFUSED 10.0.0.1:8123"), {
        code: "ECONNREFUSED",
      }),
    });
    const { status, body } = await errorOf(
      await makeApp(source).request(SEASON),
    );
    expect(status).toBe(503);
    expect(body.code).toBe("upstream_unavailable");
  });

  test("an unrecognised failure is not dressed up as an upstream outage", async () => {
    const { source } = fakeSource({
      fail: new Error("synthetic test error: not an upstream failure"),
    });
    // Thrown on to the app's onError (500), never mapped to 503/504.
    const res = await makeApp(source).request(SEASON);
    expect(res.status).toBe(500);
  });
});

describe("GET /api/ais/activity/vessels", () => {
  test("200 with the contract shape; the source gets rounded, sorted inputs", async () => {
    const { source, calls } = fakeSource({
      hover: [
        {
          window: 0,
          vesselId: 1,
          name: "A",
          flag: "FO",
          typeId: 2,
          minutes: 10,
        },
        {
          window: 1,
          vesselId: 1,
          name: "A",
          flag: "FO",
          typeId: 2,
          minutes: 5,
        },
        {
          window: 1,
          vesselId: 2,
          name: null,
          flag: "NO",
          typeId: 3,
          minutes: 20,
        },
      ],
    });
    const res = await makeApp(source).request(HOVER);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/json");
    expect(res.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    expect(await res.json()).toEqual({
      vesselCount: 2,
      totalMinutes: 35,
      vessels: [
        { vesselId: 2, name: null, flag: "NO", typeId: 3, minutes: 20 },
        { vesselId: 1, name: "A", flag: "FO", typeId: 2, minutes: 15 },
      ],
    });
    expect(calls.hover[0]).toMatchObject({
      windows: [
        { from: "2024-09-10T00:00:00.000Z", to: "2024-10-29T00:00:00.000Z" },
        { from: "2025-09-10T00:00:00.000Z", to: "2025-10-29T00:00:00.000Z" },
      ],
      lat: 62.235,
      lon: -4.25,
      radiusKm: 15,
    });
  });

  test("a window still within the last day makes the answer max-age=300", async () => {
    const { source } = fakeSource();
    const res = await makeApp(source).request(
      `/vessels?windows=2026-11-01T00:00:00Z/${new Date(NOW - 60_000).toISOString()}&lat=62&lon=-7&radiusKm=10`,
    );
    expect(res.headers.get("cache-control")).toBe("public, max-age=300");
  });

  test.each([
    ["no windows", "/vessels?lat=62&lon=-7&radiusKm=10", 400, "bad_request"],
    [
      "radius 0",
      "/vessels?windows=2025-09-10T00:00:00Z/2025-10-29T00:00:00Z&lat=62&lon=-7&radiusKm=0",
      400,
      "bad_request",
    ],
    [
      "window over 92 days",
      "/vessels?windows=2025-01-01T00:00:00Z/2025-06-01T00:00:00Z&lat=62&lon=-7&radiusKm=10",
      422,
      "window_too_long",
    ],
  ])("%s → %d %s", async (_n, url, status, code) => {
    const { source, calls } = fakeSource();
    const { status: got, body } = await errorOf(
      await makeApp(source).request(url),
    );
    expect(got).toBe(status);
    expect(body.code).toBe(code);
    expect(calls.hover).toHaveLength(0);
  });

  test("a ClickHouse timeout → 504 upstream_timeout", async () => {
    const { source } = fakeSource({ fail: new Error("Timeout error.") });
    const { status, body } = await errorOf(
      await makeApp(source).request(HOVER),
    );
    expect(status).toBe(504);
    expect(body.code).toBe("upstream_timeout");
  });
});

describe("classifyUpstreamError", () => {
  test("knows timeouts and outages, and nothing else", () => {
    expect(classifyUpstreamError({ code: "159" })?.code).toBe(
      "upstream_timeout",
    );
    expect(classifyUpstreamError(new Error("socket hang up"))?.code).toBe(
      "upstream_unavailable",
    );
    expect(classifyUpstreamError(new Error("Unknown column"))).toBeNull();
    expect(
      classifyUpstreamError(new IncompleteUpstreamAnswerError("cut"))?.code,
    ).toBe("upstream_timeout");
  });
});

describe("acceptsGzip", () => {
  test.each([
    ["gzip", true],
    ["br, gzip;q=0.5", true],
    ["*", true],
    ["*;q=1", true],
    ["identity", false],
    ["gzip;q=0", false],
    ["gzip;q=0, *;q=1", false],
    ["*;q=1, gzip;q=0", false],
    ["*;q=0, gzip", true],
    ["*;q=0", false],
  ])("%s → %p", (header, gzip) => {
    expect(acceptsGzip(header)).toBe(gzip);
  });

  test("a refused gzip gets the plain body even with a wildcard", async () => {
    const { source } = fakeSource();
    const res = await makeApp(source).request(SEASON, {
      headers: { "Accept-Encoding": "gzip;q=0, *;q=1" },
    });
    expect(res.headers.get("content-encoding")).toBeNull();
    expect((await res.json()).type).toBe("FeatureCollection");
  });
});

const TRACKS =
  "/tracks?from=2025-10-01T00:00:00Z&to=2025-10-08T00:00:00Z&bbox=-10,60,-4,63&zoom=7";

describe("GET /api/ais/activity/tracks", () => {
  test("200 in FishFacts' track-file shape, thinned to the zoom", async () => {
    const { source, calls } = fakeSource();
    const res = await makeApp(source).request(TRACKS);
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("application/geo+json");
    expect(res.headers.get("cache-control")).toBe(
      "public, max-age=31536000, immutable",
    );
    const body = await res.json();
    // The middle vertex is on the line: thinned away; times follow the vertices.
    expect(body.features).toEqual([
      {
        type: "Feature",
        geometry: {
          type: "LineString",
          coordinates: [
            [-6.75, 62.01],
            [-6.73, 62.01],
          ],
        },
        properties: {
          vessel_id: 7,
          vessel_name: "NORDBORG",
          flag_iso: "FO",
          vessel_type_id: 2,
          coord_times: ["2025-10-01T00:00:00Z", "2025-10-01T00:20:00Z"],
        },
      },
    ]);
    expect(body.meta).toMatchObject({
      bbox: [-10, 60, -4, 63],
      zoom: 7,
      points: 2,
      minRunMinutes: 0,
      cached: false,
    });
    expect(calls.tracks[0]).toMatchObject({
      from: "2025-10-01T00:00:00.000Z",
      to: "2025-10-08T00:00:00.000Z",
      bbox: [-10, 60, -4, 63],
      tolerance: 180 / (256 * 2 ** 7),
      minRunSeconds: 0,
    });
  });

  test("a repeat is a cache hit; another zoom is its own entry", async () => {
    const { source, calls } = fakeSource();
    const app = makeApp(source);
    await app.request(TRACKS);
    const again = await app.request(TRACKS);
    expect((await again.json()).meta.cached).toBe(true);
    await app.request(TRACKS.replace("zoom=7", "zoom=9"));
    expect(calls.tracks).toHaveLength(2);
  });

  test.each([
    ["bbox", TRACKS.replace("bbox=-10,60,-4,63", "bbox=-10,60,-4,62")],
    ["minRunMinutes", `${TRACKS}&minRunMinutes=30`],
    ["flags", `${TRACKS}&flags=NO`],
    ["types", `${TRACKS}&types=3`],
    ["window", TRACKS.replace("2025-10-08", "2025-10-09")],
  ])("a request differing only in %s is its own entry", async (_, other) => {
    const { source, calls } = fakeSource();
    const app = makeApp(source);
    await app.request(TRACKS);
    const res = await app.request(other);
    expect(res.headers.get("x-activity-cache")).toBe("built");
    expect(calls.tracks).toHaveLength(2);
  });

  test("ClickHouse refusing an answer over its result limits → 422 too_many_points, not cached", async () => {
    const { source, calls } = fakeSource({
      fail: new TooManyTrackPointsError(null),
    });
    const app = makeApp(source);
    for (let i = 0; i < 2; i++) {
      expect(await errorOf(await app.request(TRACKS))).toEqual({
        status: 422,
        body: { error: expect.any(String), code: "too_many_points" },
      });
    }
    expect(calls.tracks).toHaveLength(2);
  });

  test("shaping past its budget → 504 upstream_timeout, not cached", async () => {
    const { source, calls } = fakeSource();
    const app = makeApp(source, null, () => NOW, -1);
    for (let i = 0; i < 2; i++) {
      expect(await errorOf(await app.request(TRACKS))).toEqual({
        status: 504,
        body: { error: expect.any(String), code: "upstream_timeout" },
      });
    }
    expect(calls.tracks).toHaveLength(2);
  });

  test("an answer cut short → 504 upstream_timeout, not cached", async () => {
    const { source, calls } = fakeSource({
      fail: new IncompleteUpstreamAnswerError("cut short"),
    });
    const app = makeApp(source);
    for (let i = 0; i < 2; i++) {
      expect((await app.request(TRACKS)).status).toBe(504);
    }
    expect(calls.tracks).toHaveLength(2);
  });

  test.each([
    ["no bbox", TRACKS.replace("&bbox=-10,60,-4,63", ""), 400, "bad_request"],
    ["no zoom", TRACKS.replace("&zoom=7", ""), 400, "bad_request"],
    ["zoom 23", TRACKS.replace("zoom=7", "zoom=23"), 400, "bad_request"],
    ["zoom 6.5", TRACKS.replace("zoom=7", "zoom=6.5"), 400, "bad_request"],
    [
      "93 days",
      "/tracks?from=2025-07-01T00:00:00Z&to=2025-10-02T00:00:00Z&bbox=-10,60,-4,63&zoom=7",
      422,
      "window_too_long",
    ],
    [
      "60 days over the world",
      "/tracks?from=2025-08-01T00:00:00Z&to=2025-09-30T00:00:00Z&bbox=-180,-85,180,85&zoom=2",
      422,
      "global_window_too_long",
    ],
  ])("%s → %i %s", async (_, url, status, code) => {
    const { source, calls } = fakeSource();
    const res = await makeApp(source).request(url);
    expect(await errorOf(res)).toEqual({
      status,
      body: { error: expect.any(String), code },
    });
    expect(calls.tracks).toHaveLength(0);
  });

  test("92 days in a country view and 31 days over the world are fine; 92 days over the North Atlantic is not", async () => {
    const { source } = fakeSource();
    const app = makeApp(source);
    expect(
      (
        await app.request(
          "/tracks?from=2025-07-01T00:00:00Z&to=2025-10-01T00:00:00Z&bbox=-10,60,30,80&zoom=6",
        )
      ).status,
    ).toBe(200);
    expect(
      await errorOf(
        await app.request(
          "/tracks?from=2025-07-01T00:00:00Z&to=2025-10-01T00:00:00Z&bbox=-30,55,35,80&zoom=5",
        ),
      ),
    ).toEqual({
      status: 422,
      body: { error: expect.any(String), code: "global_window_too_long" },
    });
    expect(
      (
        await app.request(
          "/tracks?from=2025-09-01T00:00:00Z&to=2025-10-02T00:00:00Z&bbox=-180,-85,180,85&zoom=2",
        )
      ).status,
    ).toBe(200);
  });

  test("too many vertices → 422 too_many_points, not cached", async () => {
    // 600 000 zig-zags of 3 vertices nothing can thin: 1.8 M vertices.
    const zigzag: ActivityTrackRow = [
      1,
      null,
      "NO",
      3,
      [
        [1759276800, 0, 0],
        [1759276900, 0.01, 0.001],
        [1759277000, 0, 0.002],
      ],
    ];
    const rows = Array.from({ length: 600_000 }, () => zigzag);
    const { source, calls } = fakeSource({ tracks: rows });
    const app = makeApp(source);
    for (let i = 0; i < 2; i++) {
      expect(await errorOf(await app.request(TRACKS))).toEqual({
        status: 422,
        body: { error: expect.any(String), code: "too_many_points" },
      });
    }
    expect(calls.tracks).toHaveLength(2);
  });

  test("over ClickHouse's memory cap reads as a timeout", async () => {
    const { source } = fakeSource({
      fail: Object.assign(new Error("Memory limit (for query) exceeded"), {
        code: "241",
        type: "MEMORY_LIMIT_EXCEEDED",
      }),
    });
    expect((await makeApp(source).request(TRACKS)).status).toBe(504);
  });
});
