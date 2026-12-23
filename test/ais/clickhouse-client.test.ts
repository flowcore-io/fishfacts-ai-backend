import { describe, expect, test } from "bun:test";
import { ACTIVITY_QUERY_BUDGET_SECONDS } from "../../src/ais/activity-source";
import { CLICKHOUSE_REQUEST_TIMEOUT_MS } from "../../src/ais/clickhouse-client";

describe("ClickHouse client request timeout", () => {
  test("outlasts the activity query budget, so ClickHouse ends an overlong query itself", () => {
    expect(ACTIVITY_QUERY_BUDGET_SECONDS).toBe(60);
    expect(CLICKHOUSE_REQUEST_TIMEOUT_MS).toBeGreaterThanOrEqual(
      (ACTIVITY_QUERY_BUDGET_SECONDS + 10) * 1000,
    );
  });
});
