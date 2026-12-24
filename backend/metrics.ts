import { RANGE_SECONDS, type MetricsRange } from "./types";

export function parseRange(value: string | undefined): MetricsRange | null {
  if (value === undefined) return "24h";
  return value in RANGE_SECONDS ? (value as MetricsRange) : null;
}

export interface MetricsQuery {
  sql: string;
  values: number[];
}

export function buildMetricsQuery(
  range: MetricsRange,
  now: number,
): MetricsQuery {
  const start = now - RANGE_SECONDS[range];
  const day = now - 24 * 60 * 60;
  const week = now - 7 * 24 * 60 * 60;
  const month = now - 30 * 24 * 60 * 60;
  return {
    sql: `
      SELECT recorded_at AS timestamp, 'raw' AS tier, 1 AS sample_count,
        cpu_pct AS cpu_avg, cpu_pct AS cpu_min, cpu_pct AS cpu_max,
        memory_pct AS memory_avg, memory_pct AS memory_min, memory_pct AS memory_max,
        load_avg AS load_avg, load_avg AS load_min, load_avg AS load_max,
        pool_used_pct AS pool_avg, pool_used_pct AS pool_min, pool_used_pct AS pool_max
      FROM telemetry
      WHERE recorded_at >= ? AND recorded_at < ? AND recorded_at >= ?
      UNION ALL
      SELECT bucket_start AS timestamp, '5m' AS tier, sample_count,
        cpu_avg, cpu_min, cpu_max, memory_avg, memory_min, memory_max,
        load_avg, load_min, load_max, pool_avg, pool_min, pool_max
      FROM rollup_5m
      WHERE bucket_start >= ? AND bucket_start < ? AND bucket_start < ? AND bucket_start >= ?
      UNION ALL
      SELECT bucket_start AS timestamp, '1h' AS tier, sample_count,
        cpu_avg, cpu_min, cpu_max, memory_avg, memory_min, memory_max,
        load_avg, load_min, load_max, pool_avg, pool_min, pool_max
      FROM rollup_1h
      WHERE bucket_start >= ? AND bucket_start < ? AND bucket_start < ? AND bucket_start >= ?
      UNION ALL
      SELECT bucket_start AS timestamp, '6h' AS tier, sample_count,
        cpu_avg, cpu_min, cpu_max, memory_avg, memory_min, memory_max,
        load_avg, load_min, load_max, pool_avg, pool_min, pool_max
      FROM rollup_6h
      WHERE bucket_start >= ? AND bucket_start < ? AND bucket_start < ? AND bucket_start >= ?
      ORDER BY timestamp
    `,
    values: [
      Math.max(start, day),
      now,
      day,
      Math.max(start, week),
      day,
      week,
      start,
      Math.max(start, month),
      week,
      month,
      start,
      start,
      month,
      month,
      start,
    ],
  };
}

export function poolUsagePercent(
  pools: ReadonlyArray<{ usedBytes: number | null; totalBytes: number | null }>,
): number | null {
  let used = 0;
  let total = 0;
  for (const pool of pools) {
    if (
      pool.usedBytes !== null &&
      pool.totalBytes !== null &&
      pool.totalBytes > 0
    ) {
      used += pool.usedBytes;
      total += pool.totalBytes;
    }
  }
  return total > 0 ? (used / total) * 100 : null;
}
