/**
 * What `/api/ais/activity/tracks` does with a body ClickHouse did not finish.
 * The real `@clickhouse/client`, router and memory cache, pointed at a
 * loopback HTTP fixture that answers like ClickHouse would: whole, cut short
 * after clean end-of-body, with an error appended as text (25.11+ tags it),
 * with 24.x's `exception` field, or refused before the first byte. Only a
 * whole answer may become a 200, and only a 200 is cached.
 */
import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { type AddressInfo, createServer } from "node:net";
import { type ClickHouseClient, createClient } from "@clickhouse/client";
import { ActivityResponseCache } from "../../src/ais/activity-cache";
import { createActivityRouter } from "../../src/ais/activity-routes";
import { ClickhouseActivitySource } from "../../src/ais/activity-source";

const NOW = Date.parse("2026-11-09T12:00:00Z");
const TRACKS =
  "/tracks?from=2025-10-01T00:00:00Z&to=2025-10-08T00:00:00Z&bbox=-10,60,-4,63&zoom=7";

const META = `"meta":[{"name":"vessel_id","type":"Int32"},{"name":"name","type":"Nullable(String)"},{"name":"flag","type":"String"},{"name":"type_id","type":"Int32"},{"name":"pts","type":"Array(Tuple(UInt32, Float64, Float64))"}]`;
const ROW_A = `[7,"NORDBORG","FO",2,[[1759276800,-6.75,62.01],[1759278000,-6.73,62.01]]]`;
const ROW_B = `[8,"KRONBORG","FO",2,[[1759276800,-5.75,62.01],[1759278000,-5.73,62.01]]]`;
const STATS = `"statistics":{"elapsed":0.01,"rows_read":10,"bytes_read":100}`;
const whole = (rows: string[]) =>
  `{${META},"data":[${rows.join(",")}],"rows":${rows.length},${STATS}}\n`;

type Reply = { status?: number; body: string; headers?: HeadersInit };
const BODIES: Record<string, Reply> = {
  whole: { body: whole([ROW_A, ROW_B]) },
  // One whole row, then the next cut mid-way; the HTTP body still ends cleanly.
  truncated: { body: `{${META},"data":[${ROW_A},[8,"KRONBORG","FO",2,[[17592` },
  // A whole document, then the error ClickHouse appends once rows have gone.
  plainException: {
    body: `${whole([ROW_A])}Code: 241. DB::Exception: Memory limit (for query) exceeded. (MEMORY_LIMIT_EXCEEDED)`,
  },
  // 25.11+: the error after a marker and the tag from the response header.
  taggedException: {
    headers: { "X-ClickHouse-Exception-Tag": "abcdefghijklmnop" },
    body: `{${META},"data":[${ROW_A},\r\n__exception__\r\nabcdefghijklmnop\r\nCode: 159. DB::Exception: Timeout exceeded: elapsed 30.1 seconds, maximum: 30. (TIMEOUT_EXCEEDED)\r\n120 abcdefghijklmnop\r\n__exception__\r\n`,
  },
  // 24.x JSONCompact: the error as a field of a document that still parses.
  exceptionField: {
    body: `{${META},"data":[${ROW_A}],"rows":1,"exception":"Code: 159. DB::Exception: Timeout exceeded: elapsed 30.1 seconds, maximum: 30. (TIMEOUT_EXCEEDED)"}\n`,
  },
  resultLimitField: {
    body: `{${META},"data":[],"rows":0,"exception":"Code: 396. DB::Exception: Limit for result exceeded, max bytes: 90.00 MB, current bytes: 91.00 MB. (TOO_MANY_ROWS_OR_BYTES)"}\n`,
  },
  // Refused before the first byte: an HTTP error, as for a small answer.
  resultLimitStatus: {
    status: 500,
    headers: { "X-ClickHouse-Exception-Code": "396" },
    body: "Code: 396. DB::Exception: Limit for result exceeded, max rows: 750.00 thousand, current rows: 750.10 thousand. (TOO_MANY_ROWS_OR_BYTES) (version 24.10.4.191 (official build))\n",
  },
  // Framed and whole, but a row that is not a run.
  notARun: { body: whole([`["Code: 241. DB::Exception: x"]`]) },
  // The row count disagrees with the rows.
  miscounted: {
    body: `{${META},"data":[${ROW_A}],"rows":2,${STATS}}\n`,
  },
};

let server: ReturnType<typeof Bun.serve>;
let client: ClickHouseClient;
let reply: keyof typeof BODIES = "whole";
let hits = 0;
let lastUrl: URL | null = null;

beforeAll(() => {
  server = Bun.serve({
    port: 0,
    hostname: "127.0.0.1",
    async fetch(req) {
      await req.text();
      hits++;
      lastUrl = new URL(req.url);
      const r = BODIES[reply] as Reply;
      return new Response(r.body, {
        status: r.status ?? 200,
        headers: {
          "Content-Type": "application/json; charset=UTF-8",
          "X-ClickHouse-Format": "JSONCompact",
          ...r.headers,
        },
      });
    },
  });
  client = createClient({ url: `http://127.0.0.1:${server.port}` });
});

afterAll(async () => {
  await client.close();
  server.stop(true);
});

function makeApp(on: ClickHouseClient = client) {
  const source = new ClickhouseActivitySource(on);
  source.isReady = async () => true;
  const cache = new ActivityResponseCache({
    store: null,
    memoryMaxBytes: 10_000_000,
    mutableTtlMs: 300_000,
    now: () => NOW,
  });
  return createActivityRouter({ source, cache, now: () => NOW });
}

async function get(app: ReturnType<typeof makeApp>) {
  const res = await app.request(TRACKS);
  const body = await res.json();
  return {
    status: res.status,
    cache: res.headers.get("x-activity-cache"),
    code: body.code as string | undefined,
    features: body.features?.length as number | undefined,
  };
}

describe("tracks over a real ClickHouse client, bodies ClickHouse did not finish", () => {
  test("a whole answer is a 200, built once and then served from memory", async () => {
    const app = makeApp();
    reply = "whole";
    expect(await get(app)).toEqual({
      status: 200,
      cache: "built",
      code: undefined,
      features: 2,
    });
    expect((await get(app)).cache).toBe("memory");
  });

  test("the query carries its budget, memory cap, result limits and in-order aggregation", async () => {
    reply = "whole";
    await get(makeApp());
    const settings = Object.fromEntries(
      [
        "max_execution_time",
        "max_memory_usage",
        "max_result_rows",
        "max_result_bytes",
        "optimize_aggregation_in_order",
        "result_overflow_mode",
      ].map((k) => [k, lastUrl?.searchParams.get(k)]),
    );
    expect(settings).toEqual({
      max_execution_time: "30",
      max_memory_usage: "3000000000",
      max_result_rows: "750000",
      max_result_bytes: "90000000",
      optimize_aggregation_in_order: "1",
      result_overflow_mode: "throw",
    });
  });

  test.each([
    ["cut short after a whole row", "truncated"],
    ["a plain-text error after the document", "plainException"],
    ["a tagged error mid-document", "taggedException"],
    ["24.x's exception field", "exceptionField"],
    ["a row that is not one run", "notARun"],
    ["a row count that disagrees", "miscounted"],
  ] as const)("%s → 504, never cached; the retry rebuilds", async (_, bad) => {
    const app = makeApp();
    reply = bad;
    const before = hits;
    expect(await get(app)).toMatchObject({
      status: 504,
      code: "upstream_timeout",
    });
    expect(await get(app)).toMatchObject({ status: 504 });
    expect(hits - before).toBe(2);
    reply = "whole";
    expect(await get(app)).toEqual({
      status: 200,
      cache: "built",
      code: undefined,
      features: 2,
    });
    expect(hits - before).toBe(3);
  });

  test.each([
    ["mid-stream, in the exception field", "resultLimitField"],
    ["before the first byte, as an HTTP error", "resultLimitStatus"],
  ] as const)(
    "over ClickHouse's result limit %s → 422 too_many_points, not cached",
    async (_, over) => {
      const app = makeApp();
      reply = over;
      const before = hits;
      for (let i = 0; i < 2; i++) {
        expect(await get(app)).toMatchObject({
          status: 422,
          code: "too_many_points",
        });
      }
      expect(hits - before).toBe(2);
    },
  );
});

describe("tracks over a real ClickHouse client, a connection that breaks", () => {
  test("closed mid-body after HTTP 200 → 504, never cached; the retry rebuilds", async () => {
    let whole = false;
    let hits = 0;
    const raw = createServer((socket) => {
      socket.once("data", () => {
        hits++;
        const body = whole
          ? (BODIES.whole?.body ?? "")
          : `{${META},"data":[${ROW_A},`;
        const head = [
          "HTTP/1.1 200 OK",
          "Content-Type: application/json; charset=UTF-8",
          "X-ClickHouse-Format: JSONCompact",
          "Transfer-Encoding: chunked",
        ].join("\r\n");
        const size = Buffer.byteLength(body).toString(16);
        socket.write(`${head}\r\n\r\n${size}\r\n${body}\r\n`);
        if (whole) socket.end("0\r\n\r\n");
        else setTimeout(() => socket.destroy(), 20);
      });
    });
    await new Promise<void>((r) => raw.listen(0, "127.0.0.1", r));
    const port = (raw.address() as AddressInfo).port;
    const on = createClient({ url: `http://127.0.0.1:${port}` });
    try {
      const app = makeApp(on);
      expect(await get(app)).toMatchObject({
        status: 504,
        code: "upstream_timeout",
      });
      expect(await get(app)).toMatchObject({ status: 504 });
      whole = true;
      expect(await get(app)).toMatchObject({ status: 200, cache: "built" });
      expect(hits).toBe(3);
    } finally {
      await on.close();
      raw.close();
    }
  });

  test("a query that cannot be opened (connection refused) stays 503", async () => {
    const closed = createServer();
    await new Promise<void>((r) => closed.listen(0, "127.0.0.1", r));
    const port = (closed.address() as AddressInfo).port;
    await new Promise<void>((r) => closed.close(() => r()));
    const on = createClient({ url: `http://127.0.0.1:${port}` });
    try {
      expect(await get(makeApp(on))).toMatchObject({
        status: 503,
        code: "upstream_unavailable",
      });
    } finally {
      await on.close();
    }
  });
});
