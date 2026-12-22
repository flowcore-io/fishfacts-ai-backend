/**
 * `GET /api/ais/activity` and `GET /api/ais/activity/vessels` — the Fishing
 * Activity layer for windows FishFacts' own rolling files do not cover (past
 * seasons, 2021 onwards). Parameters, limits and error codes are fixed by the
 * contract agreed with fishfacts-fe; see activity.ts.
 */
import { promisify } from "node:util";
import { gunzip, gzip } from "node:zlib";
import { type Context, Hono } from "hono";
import {
  type ActivityError,
  type ActivityQuery,
  type ActivityVesselsQuery,
  activityCacheKey,
  buildActivityFeatureCollection,
  isImmutableWindow,
  mergeHoverRows,
  parseActivityQuery,
  parseActivityVesselsQuery,
  vesselsCacheKey,
} from "./activity";
import type { ActivityResponseCache, BuiltBodies } from "./activity-cache";
import {
  type ActivityDataSource,
  IncompleteUpstreamAnswerError,
} from "./activity-source";
import {
  type ActivityTracksQuery,
  TooManyTrackPointsError,
  TracksShapingTimeoutError,
  activityTracksCacheKey,
  buildActivityTrackCollection,
  parseActivityTracksQuery,
} from "./activity-tracks";

const gzipAsync = promisify(gzip);
const gunzipAsync = promisify(gunzip);

const IMMUTABLE_CACHE_CONTROL = "public, max-age=31536000, immutable";
const MUTABLE_CACHE_CONTROL = "public, max-age=300";
/** How long a "the source is ready" answer is trusted before asking again. */
const READY_CHECK_TTL_MS = 60_000;
/**
 * Cold builds running at once in one pod. A 30-day global window holds ~30 MB
 * of JSON while it is serialised; a pre-warm loop must queue, not stack.
 */
const DEFAULT_MAX_CONCURRENT_BUILDS = 2;

export type ActivityRouterDeps = {
  source: ActivityDataSource;
  cache: ActivityResponseCache;
  now?: () => number;
  maxConcurrentBuilds?: number;
  /** Shaping budget for one tracks answer (activity-tracks.ts); tests lower it. */
  tracksShapingBudgetMs?: number;
};

/** A failure the contract has a code for, thrown out of a cache build. */
class ActivityFailure extends Error {
  constructor(readonly failure: ActivityError) {
    super(failure.error);
  }
}

/**
 * ClickHouse/MySQL trouble → contract §3. Anything not recognisable as an
 * upstream timeout or outage returns null and stays a 500: a bug in our SQL
 * must not read as "History is unavailable right now".
 */
export function classifyUpstreamError(error: unknown): ActivityError | null {
  const e = (error ?? {}) as { code?: unknown; type?: unknown };
  const message = error instanceof Error ? error.message : String(error);
  // 241: over the query's memory cap, which only a long window over a wide
  // view reaches. Read as "too long", which is what the user can change.
  // A 200 body that was cut short is most likely the same, and must never
  // be shaped and cached as the whole answer.
  if (
    error instanceof IncompleteUpstreamAnswerError ||
    e.code === "159" ||
    e.code === "241" ||
    e.type === "TIMEOUT_EXCEEDED" ||
    e.type === "MEMORY_LIMIT_EXCEEDED" ||
    /timeout/i.test(message)
  ) {
    return {
      status: 504,
      code: "upstream_timeout",
      error: "History is taking too long. Try a shorter period.",
    };
  }
  const netCodes = [
    "ECONNREFUSED",
    "ENOTFOUND",
    "EAI_AGAIN",
    "ECONNRESET",
    "EHOSTUNREACH",
    "ETIMEDOUT",
  ];
  if (
    (typeof e.code === "string" && netCodes.includes(e.code)) ||
    /ECONNREFUSED|ENOTFOUND|EAI_AGAIN|ECONNRESET|EHOSTUNREACH|socket hang up|fetch failed|unable to connect/i.test(
      message,
    )
  ) {
    return {
      status: 503,
      code: "upstream_unavailable",
      error: "History is unavailable right now.",
    };
  }
  return null;
}

/**
 * Does `Accept-Encoding` allow gzip? An explicit `gzip` entry decides,
 * `gzip;q=0` included; only without one does `*` speak for it (RFC 9110
 * §12.5.3).
 */
export function acceptsGzip(header: string | undefined): boolean {
  if (!header) return false;
  const quality = new Map<string, number>();
  for (const part of header.split(",")) {
    const [coding, ...params] = part.trim().toLowerCase().split(";");
    const q = params.map((p) => p.trim()).find((p) => p.startsWith("q="));
    quality.set(coding?.trim() ?? "", q ? Number(q.slice(2)) : 1);
  }
  const q = quality.get("gzip") ?? quality.get("*");
  return q !== undefined && q > 0;
}

/** A tiny FIFO semaphore. */
function createLimiter(max: number) {
  let running = 0;
  const queue: Array<() => void> = [];
  return async <T>(task: () => Promise<T>): Promise<T> => {
    if (running >= max) await new Promise<void>((r) => queue.push(r));
    running++;
    try {
      return await task();
    } finally {
      running--;
      queue.shift()?.();
    }
  };
}

export function createActivityRouter(deps: ActivityRouterDeps): Hono {
  const app = new Hono();
  const now = deps.now ?? Date.now;
  const limit = createLimiter(
    deps.maxConcurrentBuilds ?? DEFAULT_MAX_CONCURRENT_BUILDS,
  );
  let readyUntil = 0;

  /**
   * A source that cannot answer yet (ours: no registry snapshot) would answer
   * empty. Refuse (503, never cached) rather than cache an empty season as
   * immutable truth.
   */
  async function requireReady(): Promise<void> {
    if (now() < readyUntil) return;
    if (!(await deps.source.isReady())) {
      throw new ActivityFailure({
        status: 503,
        code: "upstream_unavailable",
        error: "History is unavailable right now.",
      });
    }
    readyUntil = now() + READY_CHECK_TTL_MS;
  }

  async function respond(
    c: Context,
    opts: {
      key: string;
      immutable: boolean;
      contentType: string;
      build: () => Promise<BuiltBodies>;
    },
  ): Promise<Response> {
    let result: Awaited<ReturnType<ActivityResponseCache["get"]>>;
    try {
      result = await deps.cache.get(opts.key, opts.immutable, () =>
        limit(async () => {
          await requireReady();
          return opts.build();
        }),
      );
    } catch (error) {
      const failure =
        error instanceof ActivityFailure
          ? error.failure
          : classifyUpstreamError(error);
      if (!failure) throw error;
      console.error("[AIS] activity upstream failure", {
        code: failure.code,
        message: error instanceof Error ? error.message : String(error),
      });
      return c.json(
        { error: failure.error, code: failure.code },
        failure.status,
      );
    }

    const headers: Record<string, string> = {
      "Content-Type": opts.contentType,
      "Cache-Control": opts.immutable
        ? IMMUTABLE_CACHE_CONTROL
        : MUTABLE_CACHE_CONTROL,
      Vary: "Accept-Encoding",
      "X-Activity-Cache": result.source,
    };
    if (acceptsGzip(c.req.header("accept-encoding"))) {
      headers["Content-Encoding"] = "gzip";
      return c.body(result.gz as Uint8Array<ArrayBuffer>, 200, headers);
    }
    const plain = await gunzipAsync(result.gz);
    return c.body(plain as Uint8Array<ArrayBuffer>, 200, headers);
  }

  function badParams(c: Context, failure: ActivityError): Response {
    return c.json({ error: failure.error, code: failure.code }, failure.status);
  }

  app.get("/", async (c) => {
    const nowMs = now();
    const q = parseActivityQuery(new URL(c.req.url).searchParams, nowMs);
    if ("code" in q) return badParams(c, q);
    return respond(c, {
      key: activityCacheKey(q),
      immutable: isImmutableWindow(q.toMs, nowMs),
      contentType: "application/geo+json",
      build: () => buildHeatmap(deps, q, now),
    });
  });

  app.get("/tracks", async (c) => {
    const nowMs = now();
    const q = parseActivityTracksQuery(new URL(c.req.url).searchParams, nowMs);
    if ("code" in q) return badParams(c, q);
    return respond(c, {
      key: activityTracksCacheKey(q),
      immutable: isImmutableWindow(q.toMs, nowMs),
      contentType: "application/geo+json",
      build: () => buildTracks(deps, q, now),
    });
  });

  app.get("/vessels", async (c) => {
    const nowMs = now();
    const q = parseActivityVesselsQuery(new URL(c.req.url).searchParams, nowMs);
    if ("code" in q) return badParams(c, q);
    return respond(c, {
      key: vesselsCacheKey(q),
      immutable: q.windows.every((w) =>
        isImmutableWindow(Date.parse(w.to), nowMs),
      ),
      contentType: "application/json",
      build: () => buildHover(deps, q),
    });
  });

  return app;
}

/** `"cached":false}}` closes every heatmap body: meta is the last key, cached its last. */
const FRESH_SUFFIX = '"cached":false}}';
const STORED_SUFFIX = '"cached":true}}';

async function buildHeatmap(
  deps: ActivityRouterDeps,
  q: ActivityQuery,
  now: () => number,
): Promise<BuiltBodies> {
  const rows = await deps.source.getActivityCells({
    from: q.from,
    to: q.to,
    bbox: q.bbox,
    flags: q.flags,
    types: q.types,
    minRunSeconds: q.minRunMinutes * 60,
  });
  const fresh = JSON.stringify(
    buildActivityFeatureCollection(rows, {
      from: q.from,
      to: q.to,
      bbox: q.bbox,
      generatedAt: new Date(now()).toISOString(),
      minRunMinutes: q.minRunMinutes,
      cached: false,
    }),
  );
  return gzipWithCachedTail(fresh);
}

async function buildTracks(
  deps: ActivityRouterDeps,
  q: ActivityTracksQuery,
  now: () => number,
): Promise<BuiltBodies> {
  let collection: Awaited<ReturnType<typeof buildActivityTrackCollection>>;
  try {
    // ClickHouse's result limits refuse an answer too big to draw before Bun
    // holds it; the vertex count after thinning catches the rest.
    const rows = await deps.source.getActivityTracks({
      from: q.from,
      to: q.to,
      bbox: q.bbox,
      flags: q.flags,
      types: q.types,
      tolerance: q.tolerance,
      minRunSeconds: q.minRunMinutes * 60,
    });
    collection = await buildActivityTrackCollection(
      rows,
      {
        from: q.from,
        to: q.to,
        bbox: q.bbox,
        zoom: q.zoom,
        tolerance: q.tolerance,
        minRunMinutes: q.minRunMinutes,
        generatedAt: new Date(now()).toISOString(),
        cached: false,
      },
      { budgetMs: deps.tracksShapingBudgetMs },
    );
  } catch (error) {
    if (error instanceof TracksShapingTimeoutError) {
      throw new ActivityFailure({
        status: 504,
        code: "upstream_timeout",
        error: "History is taking too long. Try a shorter period.",
      });
    }
    if (!(error instanceof TooManyTrackPointsError)) throw error;
    throw new ActivityFailure({
      status: 422,
      code: "too_many_points",
      error: "Too many tracks to draw. Zoom in, or pick a shorter period.",
    });
  }
  return gzipWithCachedTail(JSON.stringify(collection));
}

/**
 * The body as built, and the copy later readers get, which says it came from
 * the cache. Swapping the tail costs one string copy; re-serialising 30 MB of
 * features would cost more.
 */
async function gzipWithCachedTail(fresh: string): Promise<BuiltBodies> {
  if (!fresh.endsWith(FRESH_SUFFIX)) {
    throw new Error("activity body does not end with meta.cached");
  }
  const stored = `${fresh.slice(0, -FRESH_SUFFIX.length)}${STORED_SUFFIX}`;
  const [freshGz, storedGz] = await Promise.all([
    gzipAsync(fresh),
    gzipAsync(stored),
  ]);
  return { fresh: freshGz, stored: storedGz };
}

async function buildHover(
  deps: ActivityRouterDeps,
  q: ActivityVesselsQuery,
): Promise<BuiltBodies> {
  const rows = await deps.source.getHoverRows({
    windows: q.windows,
    lat: q.lat,
    lon: q.lon,
    radiusKm: q.radiusKm,
    flags: q.flags,
    types: q.types,
    minRunSeconds: q.minRunMinutes * 60,
  });
  const gz = await gzipAsync(JSON.stringify(mergeHoverRows(rows)));
  return { fresh: gz, stored: gz };
}
