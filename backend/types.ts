export interface Env {
  DB: D1Database;
  INGEST_TOKEN: string;
}

export interface Pool {
  name: string;
  health: string;
  usedBytes: number | null;
  totalBytes: number | null;
}

export interface Alert {
  level: string;
  message: string;
  datetime: string | null;
}

export interface IngestPayload {
  cpu_pct: number | null;
  memory_pct: number | null;
  load_avg: number | null;
  uptime_seconds: number | null;
  pools: Pool[];
  alerts: Alert[];
}

export const RANGE_SECONDS = {
  "1h": 60 * 60,
  "24h": 24 * 60 * 60,
  "7d": 7 * 24 * 60 * 60,
  "30d": 30 * 24 * 60 * 60,
  "90d": 90 * 24 * 60 * 60,
  "180d": 180 * 24 * 60 * 60,
} as const;

export type MetricsRange = keyof typeof RANGE_SECONDS;

export interface MetricPoint {
  timestamp: number;
  tier: "raw" | "5m" | "1h" | "6h";
  sample_count: number;
  cpu_avg: number | null;
  cpu_min: number | null;
  cpu_max: number | null;
  memory_avg: number | null;
  memory_min: number | null;
  memory_max: number | null;
  load_avg: number | null;
  load_min: number | null;
  load_max: number | null;
  pool_avg: number | null;
  pool_min: number | null;
  pool_max: number | null;
}
