import { Hono } from "hono";
import { buildMetricsQuery, parseRange, poolUsagePercent } from "./metrics";
import type { Env, IngestPayload, MetricPoint } from "./types";
import { ingestSchema } from "./validation";
import { dashboard } from "../frontend/dashboard";

const app = new Hono<{ Bindings: Env }>();

async function tokenMatches(
  candidate: string,
  expected: string,
): Promise<boolean> {
  const encoder = new TextEncoder();
  const [candidateHash, expectedHash] = await Promise.all([
    crypto.subtle.digest("SHA-256", encoder.encode(candidate)),
    crypto.subtle.digest("SHA-256", encoder.encode(expected)),
  ]);
  const left = new Uint8Array(candidateHash);
  const right = new Uint8Array(expectedHash);
  let difference = 0;
  for (let i = 0; i < left.length; i++) difference |= left[i] ^ right[i];
  return difference === 0;
}

app.get("/", (c) => c.html(dashboard));

app.get("/health", (c) =>
  c.json({ status: "ok", timestamp: Math.floor(Date.now() / 1000) }),
);

app.post("/api/ingest", async (c) => {
  if (!c.env.INGEST_TOKEN) {
    return c.json({ error: "Ingest authentication is not configured" }, 503);
  }
  const authorization = c.req.header("authorization") ?? "";
  const candidate = /^Bearer\s+(.+)$/i.exec(authorization)?.[1]?.trim() ?? "";
  if (!(await tokenMatches(candidate, c.env.INGEST_TOKEN))) {
    return c.json({ error: "Unauthorized" }, 401);
  }

  let input: unknown;
  try {
    input = await c.req.json();
  } catch {
    return c.json({ error: "Request body must be valid JSON" }, 400);
  }
  const parsed = ingestSchema.safeParse(input);
  if (!parsed.success) {
    return c.json(
      { error: "Invalid telemetry payload", details: parsed.error.issues },
      400,
    );
  }

  const payload: IngestPayload = parsed.data;
  const recordedAt = Math.floor(Date.now() / 1000);
  const poolsJson = JSON.stringify(payload.pools);
  const alertsJson = JSON.stringify(payload.alerts);
  const poolPct = poolUsagePercent(payload.pools);
  await c.env.DB.batch([
    c.env.DB.prepare(
      `INSERT INTO telemetry
        (recorded_at, cpu_pct, memory_pct, load_avg, uptime_seconds, pool_used_pct, pools_json, alerts_json)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    ).bind(
      recordedAt,
      payload.cpu_pct,
      payload.memory_pct,
      payload.load_avg,
      payload.uptime_seconds,
      poolPct,
      poolsJson,
      alertsJson,
    ),
    c.env.DB.prepare(
      `INSERT INTO latest_snapshot
        (id, recorded_at, cpu_pct, memory_pct, load_avg, uptime_seconds, pools_json, alerts_json)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(id) DO UPDATE SET
         recorded_at = excluded.recorded_at,
         cpu_pct = excluded.cpu_pct,
         memory_pct = excluded.memory_pct,
         load_avg = excluded.load_avg,
         uptime_seconds = excluded.uptime_seconds,
         pools_json = excluded.pools_json,
         alerts_json = excluded.alerts_json
       WHERE excluded.recorded_at >= latest_snapshot.recorded_at`,
    ).bind(
      recordedAt,
      payload.cpu_pct,
      payload.memory_pct,
      payload.load_avg,
      payload.uptime_seconds,
      poolsJson,
      alertsJson,
    ),
  ]);
  return c.json({ accepted: true, recorded_at: recordedAt }, 201);
});

app.get("/api/status", async (c) => {
  const row = await c.env.DB.prepare(
    `SELECT recorded_at, cpu_pct, memory_pct, load_avg, uptime_seconds, pools_json, alerts_json
     FROM latest_snapshot WHERE id = 1`,
  ).first<{
    recorded_at: number;
    cpu_pct: number | null;
    memory_pct: number | null;
    load_avg: number | null;
    uptime_seconds: number | null;
    pools_json: string;
    alerts_json: string;
  }>();
  const staleAfterSeconds = 15 * 60;
  const ageSeconds = row
    ? Math.max(0, Math.floor(Date.now() / 1000) - row.recorded_at)
    : null;
  return c.json({
    snapshot: row
      ? {
          recorded_at: row.recorded_at,
          cpu_pct: row.cpu_pct,
          memory_pct: row.memory_pct,
          load_avg: row.load_avg,
          uptime_seconds: row.uptime_seconds,
        }
      : null,
    pools: row ? JSON.parse(row.pools_json) : [],
    alerts: row ? JSON.parse(row.alerts_json) : [],
    age_seconds: ageSeconds,
    stale_after_seconds: staleAfterSeconds,
    stale: ageSeconds === null || ageSeconds > staleAfterSeconds,
  });
});

app.get("/api/metrics", async (c) => {
  const range = parseRange(c.req.query("range"));
  if (!range) {
    return c.json(
      {
        error: "Invalid range",
        allowed: ["1h", "24h", "7d", "30d", "90d", "180d"],
      },
      400,
    );
  }
  const now = Math.floor(Date.now() / 1000);
  const query = buildMetricsQuery(range, now);
  const result = await c.env.DB.prepare(query.sql)
    .bind(...query.values)
    .all<MetricPoint>();
  return c.json({ range, now, points: result.results });
});

export { app };
