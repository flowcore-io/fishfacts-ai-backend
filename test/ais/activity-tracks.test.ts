import { describe, expect, test } from "bun:test";
import { ACTIVITY_RULES_VERSION } from "../../src/ais/activity";
import {
  ACTIVITY_TRACKS_MIN_TOLERANCE_DEG,
  ACTIVITY_TRACKS_VERSION,
  type ActivityTrackRow,
  TooManyTrackPointsError,
  TracksShapingTimeoutError,
  activityTracksCacheKey,
  activityTracksTolerance,
  buildActivityTrackCollection,
  parseActivityTracksQuery,
  simplifyIndices,
  simplifyRunIndices,
} from "../../src/ais/activity-tracks";

const NOW = Date.parse("2026-12-22T12:00:00Z");
const params = (q: string) => new URLSearchParams(q);
const BASE =
  "from=2024-03-01T00:00:00Z&to=2024-04-01T00:00:00Z&bbox=-10,60,-4,63&zoom=7";

describe("activityTracksTolerance", () => {
  test("half a pixel, never finer than FishFacts' files", () => {
    expect(activityTracksTolerance(6)).toBeCloseTo(0.011, 3);
    expect(activityTracksTolerance(8)).toBeCloseTo(0.0027, 4);
    expect(activityTracksTolerance(12)).toBe(ACTIVITY_TRACKS_MIN_TOLERANCE_DEG);
    expect(activityTracksTolerance(22)).toBe(ACTIVITY_TRACKS_MIN_TOLERANCE_DEG);
  });
});

describe("parseActivityTracksQuery", () => {
  test("a past month, with the zoom's tolerance", () => {
    const q = parseActivityTracksQuery(params(BASE), NOW);
    expect(q).toMatchObject({
      from: "2024-03-01T00:00:00.000Z",
      bbox: [-10, 60, -4, 63],
      zoom: 7,
      tolerance: activityTracksTolerance(7),
      minRunMinutes: 0,
    });
  });

  test("over 31 days the error names the 800 deg² limit, even above the heatmap's 2 500", () => {
    for (const bbox of ["-30,55,35,80", "-180,-85,180,85"]) {
      const q = parseActivityTracksQuery(
        params(
          `from=2024-03-01T00:00:00Z&to=2024-05-01T00:00:00Z&bbox=${bbox}&zoom=3`,
        ),
        NOW,
      );
      expect(q).toMatchObject({ status: 422, code: "global_window_too_long" });
      expect("error" in q && q.error).toContain("800 deg²");
    }
  });

  test("the cache key names the zoom and canonical filters", () => {
    const a = parseActivityTracksQuery(
      params(`${BASE}&flags=no,fo&types=3,2`),
      NOW,
    );
    const b = parseActivityTracksQuery(
      params(`${BASE}&flags=FO,NO&types=2,3`),
      NOW,
    );
    const c = parseActivityTracksQuery(
      params(`${BASE.replace("zoom=7", "zoom=8")}&flags=FO,NO&types=2,3`),
      NOW,
    );
    if ("code" in a || "code" in b || "code" in c) throw new Error("parse");
    expect(activityTracksCacheKey(a)).toBe(activityTracksCacheKey(b));
    expect(activityTracksCacheKey(c)).not.toBe(activityTracksCacheKey(b));
  });

  test("the cache key is in its own, bumped namespace", () => {
    const q = parseActivityTracksQuery(params(BASE), NOW);
    if ("code" in q) throw new Error("parse");
    expect(activityTracksCacheKey(q)).toStartWith(
      `tracks:v${ACTIVITY_RULES_VERSION}.${ACTIVITY_TRACKS_VERSION}|`,
    );
    expect(ACTIVITY_TRACKS_VERSION).toBe(2);
  });

  test.each([
    ["a blank bbox part", BASE.replace("bbox=-10,60,-4,63", "bbox=-7,61,,63")],
    [
      "a blank last bbox part",
      BASE.replace("bbox=-10,60,-4,63", "bbox=-7,61,-6,"),
    ],
    [
      "30 February",
      BASE.replace("2024-03-01T00:00:00Z", "2024-02-30T00:00:00Z"),
    ],
    ["31 April", BASE.replace("2024-04-01T00:00:00Z", "2024-04-31T00:00:00Z")],
    ["month 13", BASE.replace("2024-04-01T00:00:00Z", "2024-13-01T00:00:00Z")],
  ])("%s is a 400, not repaired", (_, query) => {
    expect(parseActivityTracksQuery(params(query), NOW)).toMatchObject({
      status: 400,
      code: "bad_request",
    });
  });

  test("29 February of a leap year is a day", () => {
    const q = parseActivityTracksQuery(
      params(BASE.replace("2024-03-01T00:00:00Z", "2024-02-29T00:00:00Z")),
      NOW,
    );
    expect(q).toMatchObject({ from: "2024-02-29T00:00:00.000Z" });
  });
});

describe("simplifyIndices", () => {
  test("keeps the ends and what bends more than the tolerance", () => {
    const line: Array<[number, number]> = [
      [0, 0],
      [1, 0.0001],
      [2, 0],
      [3, 1],
      [4, 0],
    ];
    expect(simplifyIndices(line, 0.01)).toEqual([0, 2, 3, 4]);
    expect(simplifyIndices(line, 2)).toEqual([0, 4]);
    expect(simplifyIndices(line.slice(0, 2), 2)).toEqual([0, 1]);
  });

  test("a run that comes back to where it started keeps its far point", () => {
    expect(
      simplifyIndices(
        [
          [0, 0],
          [1, 1],
          [0, 0],
        ],
        0.1,
      ),
    ).toEqual([0, 1, 2]);
  });
});

describe("buildActivityTrackCollection", () => {
  const meta = {
    from: "2024-03-01T00:00:00.000Z",
    to: "2024-04-01T00:00:00.000Z",
    bbox: [-10, 60, -4, 63] as [number, number, number, number],
    zoom: 7,
    tolerance: 0.001,
    minRunMinutes: 0,
    generatedAt: "2026-12-22T12:00:00.000Z",
    cached: false,
  };

  test("FishFacts' properties, sorted by vessel then start, single-vertex runs dropped", async () => {
    const body = await buildActivityTrackCollection(
      [
        [
          "9",
          null,
          "SE ",
          "3",
          [
            [1709251200, 1, 2],
            [1709251800, 1.01, 2],
          ],
        ],
        ["2", "A", "NO", 4, [[1709251200, 1, 2]]],
        [
          "2",
          "  ",
          "NO",
          4,
          [
            [1709337600, 1, 2],
            [1709338200, 1.01, 2],
          ],
        ],
      ],
      meta,
    );
    expect(
      body.features.map((f) => [
        f.properties.vessel_id,
        f.properties.vessel_name,
        f.properties.flag_iso,
        f.properties.coord_times[0],
      ]),
    ).toEqual([
      [2, null, "NO", "2024-03-02T00:00:00Z"],
      [9, null, "SE", "2024-03-01T00:00:00Z"],
    ]);
    expect(body.meta.points).toBe(4);
    expect(JSON.stringify(body).endsWith('"cached":false}}')).toBe(true);
  });

  test("one vessel's runs are in start order, whatever order they came in", async () => {
    const run = (start: number): ActivityTrackRow => [
      4,
      "X",
      "NO",
      3,
      [
        [start, 1, 2],
        [start + 600, 1.01, 2],
      ],
    ];
    const body = await buildActivityTrackCollection(
      [run(1709337600), run(1709251200), run(1709294400)],
      meta,
    );
    expect(body.features.map((f) => f.properties.coord_times[0])).toEqual([
      "2024-03-01T00:00:00Z",
      "2024-03-01T12:00:00Z",
      "2024-03-02T00:00:00Z",
    ]);
  });

  test("exactly the vertex cap is drawn; one more throws", async () => {
    const rows: ActivityTrackRow[] = [
      [
        1,
        null,
        "NO",
        3,
        [
          [0, 0, 0],
          [600, 0.001, 0.001],
        ],
      ],
    ];
    expect(
      (await buildActivityTrackCollection(rows, meta, { maxPoints: 2 })).meta
        .points,
    ).toBe(2);
    await expect(
      buildActivityTrackCollection(rows, meta, { maxPoints: 1 }),
    ).rejects.toThrow(TooManyTrackPointsError);
  });

  test("past the vertex cap it throws", async () => {
    await expect(
      buildActivityTrackCollection(
        [
          [
            1,
            null,
            "NO",
            3,
            [
              [0, 0, 0],
              [600, 0.001, 0.001],
            ],
          ],
        ],
        meta,
        { maxPoints: 1 },
      ),
    ).rejects.toThrow(TooManyTrackPointsError);
  });

  /** The cold review's zig-zag: nothing Douglas–Peucker can drop. */
  const zigzag = (n: number): ActivityTrackRow => [
    1,
    null,
    "NO",
    3,
    Array.from(
      { length: n },
      (_, i) =>
        [1751414400 + i * 60, 0.0004 * i, i % 2 ? 62.004 : 62] as [
          number,
          number,
          number,
        ],
    ),
  ];

  test("a 120 000-vertex zig-zag run is shaped in linear time, and the event loop keeps running", async () => {
    let fired = false;
    const timer = setTimeout(() => {
      fired = true;
    }, 10);
    const started = performance.now();
    let firedDuring = false;
    const body = await buildActivityTrackCollection(
      [zigzag(120_000)],
      { ...meta, tolerance: ACTIVITY_TRACKS_MIN_TOLERANCE_DEG },
      {
        // Read as shaping goes, so it sees the timer only if it fired before the end.
        clock: () => {
          firedDuring ||= fired;
          return performance.now();
        },
      },
    );
    const elapsed = performance.now() - started;
    clearTimeout(timer);
    expect(body.meta.points).toBe(120_000);
    // Unchunked this took 39 s; chunked it is well under a second.
    expect(elapsed).toBeLessThan(2_000);
    expect(firedDuring).toBe(true);
  });

  test("shaping past its budget throws, and stops", async () => {
    let t = 0;
    await expect(
      buildActivityTrackCollection([zigzag(60_000)], meta, {
        budgetMs: 10_000,
        clock: () => {
          t += 1_000;
          return t;
        },
      }),
    ).rejects.toThrow(TracksShapingTimeoutError);
    // The deadline is checked as it goes: well before the 240 chunks.
    expect(t).toBeLessThan(20_000);
  });

  test("a run in chunks keeps every chunk end and thins the rest as one", async () => {
    // A straight line: one pass keeps the ends, chunks keep their ends too.
    const line = Array.from(
      { length: 1_000 },
      (_, i) => [i * 0.001, 0] as const,
    );
    expect(await simplifyRunIndices(line, 0.01, undefined, 256)).toEqual([
      0, 255, 510, 765, 999,
    ]);
    expect(await simplifyRunIndices(line, 0.01, undefined, 2_000)).toEqual([
      0, 999,
    ]);
    // A bend survives wherever it falls.
    const bent = line.map(([x], i) => [x, i === 300 ? 1 : 0] as const);
    expect(await simplifyRunIndices(bent, 0.01, undefined, 256)).toEqual([
      0, 255, 299, 300, 301, 510, 765, 999,
    ]);
  });
});
