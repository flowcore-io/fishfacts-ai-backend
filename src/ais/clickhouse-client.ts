import type { Env } from "@/env";
import { type ClickHouseClient, createClient } from "@clickhouse/client";

/**
 * How long a request may go without a byte from ClickHouse before the client
 * gives up (the library's default is 30 s). Above the slowest query budget we
 * set (`ACTIVITY_QUERY_BUDGET_SECONDS`, 60 s), so ClickHouse ends an overlong
 * query itself and answers with its own timeout error.
 *
 * Above 60 s the library logs a warning at start-up about progress headers.
 * They are left off on purpose: no load balancer sits between the pod and
 * ClickHouse (an in-cluster service), and with them ClickHouse commits a 200
 * before the query has finished, so a timeout would arrive inside a 200 body.
 */
export const CLICKHOUSE_REQUEST_TIMEOUT_MS = 75_000;

/**
 * Main ClickHouse client (database-scoped). The projector batches inserts
 * app-side (thousands of rows per request), so no async_insert is needed.
 *
 * keep_alive.idle_socket_ttl MUST be below ClickHouse's keep_alive_timeout
 * (3s by default) — otherwise the client reuses a socket the server already
 * closed and the insert fails with ECONNRESET under sustained load.
 */
export function createClickhouseClient(env: Env): ClickHouseClient {
  return createClient({
    url: env.CLICKHOUSE_URL,
    username: env.CLICKHOUSE_USER,
    password: env.CLICKHOUSE_PASSWORD,
    database: env.CLICKHOUSE_DATABASE,
    max_open_connections: 10,
    request_timeout: CLICKHOUSE_REQUEST_TIMEOUT_MS,
    keep_alive: { enabled: true, idle_socket_ttl: 2500 },
  });
}
