import { describe, expect, it } from "vitest";
import {
  buildMetricsQuery,
  parseRange,
  poolUsagePercent,
} from "../backend/metrics";

describe("metrics range selection", () => {
  it("defaults to 24h and rejects unsupported ranges", () => {
    expect(parseRange(undefined)).toBe("24h");
    expect(parseRange("180d")).toBe("180d");
    expect(parseRange("365d")).toBeNull();
  });

  it("selects only the requested recent tier for a short range", () => {
    const query = buildMetricsQuery("1h", 1_800_000);
    expect(query.sql).toContain("FROM telemetry");
    expect(query.sql).toContain("FROM rollup_5m");
    expect(query.sql).toContain("FROM rollup_1h");
    expect(query.values[0]).toBe(1_800_000 - 3600);
    expect(query.values[3]).toBe(1_800_000 - 3600);
    expect(query.values[4]).toBe(1_800_000 - 86400);
    expect(query.values[5]).toBe(1_800_000 - 7 * 86400);
    expect(query.values[7]).toBe(1_800_000 - 3600);
  });

  it("includes the six-hour tier for long ranges without changing range start", () => {
    const now = 2_000_000;
    const query = buildMetricsQuery("180d", now);
    expect(query.values[11]).toBe(now - 180 * 86400);
    expect(query.values[14]).toBe(now - 180 * 86400);
  });
});

describe("pool usage", () => {
  it("calculates combined capacity and ignores missing or empty pool sizes", () => {
    expect(
      poolUsagePercent([
        { usedBytes: 25, totalBytes: 100 },
        { usedBytes: 50, totalBytes: 100 },
        { usedBytes: null, totalBytes: null },
        { usedBytes: 5, totalBytes: 0 },
      ]),
    ).toBe(37.5);
    expect(
      poolUsagePercent([{ usedBytes: null, totalBytes: null }]),
    ).toBeNull();
  });
});
