import { describe, expect, test } from "bun:test";
import {
  ACTIVITY_TRACKS_MIN_TOLERANCE_DEG,
  type ActivityTrackRow,
  TooManyTrackPointsError,
  activityTracksCacheKey,
  activityTracksTolerance,
  buildActivityTrackCollection,
  parseActivityTracksQuery,
  simplifyIndices,
  splitAtJumps,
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

  test("FishFacts' properties, sorted by vessel then start, single-vertex runs dropped", () => {
    const body = buildActivityTrackCollection(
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

  test("past the vertex cap it throws", () => {
    expect(() =>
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
        1,
      ),
    ).toThrow(TooManyTrackPointsError);
  });
});

describe("splitAtJumps", () => {
  const T = 1709251200;
  test("a lone fix on the far side of the world is cut out; real steps stay", () => {
    const run: ActivityTrackRow[4] = [
      [T, -6.75, 62.01],
      [T + 600, -6.73, 62.02], // ~0.9 nm in 10 min: 5.6 kn
      [T + 1200, 179.9, 61.9], // across the world
      [T + 1800, -6.71, 62.03],
      [T + 2400, -6.69, 62.04],
    ];
    expect(splitAtJumps(run).map((piece) => piece.length)).toEqual([2, 1, 2]);
  });

  test("two fixes in one second a cable apart are one place; further is two", () => {
    expect(
      splitAtJumps([
        [T, 0, 60],
        [T, 0, 60.001],
      ]),
    ).toHaveLength(1);
    expect(
      splitAtJumps([
        [T, 0, 60],
        [T, 0, 60.1],
      ]),
    ).toHaveLength(2);
  });

  test("the collection drops the bad fix's piece and keeps both real ones", () => {
    const body = buildActivityTrackCollection(
      [
        [
          5,
          "X",
          "FO",
          3,
          [
            [T, -6.75, 62.01],
            [T + 600, -6.73, 62.02],
            [T + 1200, 179.9, 61.9],
            [T + 1800, -6.71, 62.03],
            [T + 2400, -6.69, 62.04],
          ],
        ],
      ],
      {
        from: "2024-03-01T00:00:00.000Z",
        to: "2024-04-01T00:00:00.000Z",
        bbox: [-10, 60, -4, 63],
        zoom: 7,
        tolerance: 0.001,
        minRunMinutes: 0,
        generatedAt: "2026-12-22T12:00:00.000Z",
        cached: false,
      },
    );
    expect(body.features.map((f) => f.geometry.coordinates)).toEqual([
      [
        [-6.75, 62.01],
        [-6.73, 62.02],
      ],
      [
        [-6.71, 62.03],
        [-6.69, 62.04],
      ],
    ]);
  });
});
