const ROLLUP = `
  INSERT INTO rollup_5m (
    bucket_start, sample_count,
    cpu_avg, cpu_min, cpu_max,
    memory_avg, memory_min, memory_max,
    load_avg, load_min, load_max,
    pool_avg, pool_min, pool_max
  )
  SELECT CAST(recorded_at / 300 AS INTEGER) * 300, COUNT(*),
    AVG(cpu_pct), MIN(cpu_pct), MAX(cpu_pct),
    AVG(memory_pct), MIN(memory_pct), MAX(memory_pct),
    AVG(load_avg), MIN(load_avg), MAX(load_avg),
    AVG(pool_used_pct), MIN(pool_used_pct), MAX(pool_used_pct)
  FROM telemetry
  WHERE recorded_at >= (SELECT cursor_at FROM rollup_state WHERE stage = 'raw_to_5m')
    AND recorded_at < ?
  GROUP BY CAST(recorded_at / 300 AS INTEGER) * 300
  ON CONFLICT(bucket_start) DO UPDATE SET
    sample_count = excluded.sample_count,
    cpu_avg = excluded.cpu_avg, cpu_min = excluded.cpu_min, cpu_max = excluded.cpu_max,
    memory_avg = excluded.memory_avg, memory_min = excluded.memory_min, memory_max = excluded.memory_max,
    load_avg = excluded.load_avg, load_min = excluded.load_min, load_max = excluded.load_max,
    pool_avg = excluded.pool_avg, pool_min = excluded.pool_min, pool_max = excluded.pool_max
`;

const ROLLUP_HOURLY = `
  INSERT INTO rollup_1h (
    bucket_start, sample_count,
    cpu_avg, cpu_min, cpu_max,
    memory_avg, memory_min, memory_max,
    load_avg, load_min, load_max,
    pool_avg, pool_min, pool_max
  )
  SELECT CAST(bucket_start / 3600 AS INTEGER) * 3600, SUM(sample_count),
    SUM(cpu_avg * sample_count) / NULLIF(SUM(CASE WHEN cpu_avg IS NOT NULL THEN sample_count ELSE 0 END), 0),
    MIN(cpu_min), MAX(cpu_max),
    SUM(memory_avg * sample_count) / NULLIF(SUM(CASE WHEN memory_avg IS NOT NULL THEN sample_count ELSE 0 END), 0),
    MIN(memory_min), MAX(memory_max),
    SUM(load_avg * sample_count) / NULLIF(SUM(CASE WHEN load_avg IS NOT NULL THEN sample_count ELSE 0 END), 0),
    MIN(load_min), MAX(load_max),
    SUM(pool_avg * sample_count) / NULLIF(SUM(CASE WHEN pool_avg IS NOT NULL THEN sample_count ELSE 0 END), 0),
    MIN(pool_min), MAX(pool_max)
  FROM rollup_5m
  WHERE bucket_start >= (SELECT cursor_at FROM rollup_state WHERE stage = '5m_to_1h')
    AND bucket_start < ?
  GROUP BY CAST(bucket_start / 3600 AS INTEGER) * 3600
  ON CONFLICT(bucket_start) DO UPDATE SET
    sample_count = excluded.sample_count,
    cpu_avg = excluded.cpu_avg, cpu_min = excluded.cpu_min, cpu_max = excluded.cpu_max,
    memory_avg = excluded.memory_avg, memory_min = excluded.memory_min, memory_max = excluded.memory_max,
    load_avg = excluded.load_avg, load_min = excluded.load_min, load_max = excluded.load_max,
    pool_avg = excluded.pool_avg, pool_min = excluded.pool_min, pool_max = excluded.pool_max
`;

const ROLLUP_SIX_HOUR = `
  INSERT INTO rollup_6h (
    bucket_start, sample_count,
    cpu_avg, cpu_min, cpu_max,
    memory_avg, memory_min, memory_max,
    load_avg, load_min, load_max,
    pool_avg, pool_min, pool_max
  )
  SELECT CAST(bucket_start / 21600 AS INTEGER) * 21600, SUM(sample_count),
    SUM(cpu_avg * sample_count) / NULLIF(SUM(CASE WHEN cpu_avg IS NOT NULL THEN sample_count ELSE 0 END), 0),
    MIN(cpu_min), MAX(cpu_max),
    SUM(memory_avg * sample_count) / NULLIF(SUM(CASE WHEN memory_avg IS NOT NULL THEN sample_count ELSE 0 END), 0),
    MIN(memory_min), MAX(memory_max),
    SUM(load_avg * sample_count) / NULLIF(SUM(CASE WHEN load_avg IS NOT NULL THEN sample_count ELSE 0 END), 0),
    MIN(load_min), MAX(load_max),
    SUM(pool_avg * sample_count) / NULLIF(SUM(CASE WHEN pool_avg IS NOT NULL THEN sample_count ELSE 0 END), 0),
    MIN(pool_min), MAX(pool_max)
  FROM rollup_1h
  WHERE bucket_start >= (SELECT cursor_at FROM rollup_state WHERE stage = '1h_to_6h')
    AND bucket_start < ?
  GROUP BY CAST(bucket_start / 21600 AS INTEGER) * 21600
  ON CONFLICT(bucket_start) DO UPDATE SET
    sample_count = excluded.sample_count,
    cpu_avg = excluded.cpu_avg, cpu_min = excluded.cpu_min, cpu_max = excluded.cpu_max,
    memory_avg = excluded.memory_avg, memory_min = excluded.memory_min, memory_max = excluded.memory_max,
    load_avg = excluded.load_avg, load_min = excluded.load_min, load_max = excluded.load_max,
    pool_avg = excluded.pool_avg, pool_min = excluded.pool_min, pool_max = excluded.pool_max
`;

export function buildRetentionBatch(
  db: D1Database,
  now: number,
): D1PreparedStatement[] {
  const rawCutoff = Math.floor((now - 24 * 60 * 60) / 300) * 300;
  const hourlyCutoff = Math.floor((now - 7 * 24 * 60 * 60) / 3600) * 3600;
  const sixHourCutoff = Math.floor((now - 30 * 24 * 60 * 60) / 21600) * 21600;
  const retentionCutoff = now - 180 * 24 * 60 * 60;

  return [
    db.prepare(ROLLUP).bind(rawCutoff),
    db
      .prepare(
        "UPDATE rollup_state SET cursor_at = MAX(cursor_at, ?) WHERE stage = 'raw_to_5m'",
      )
      .bind(rawCutoff),
    db.prepare("DELETE FROM telemetry WHERE recorded_at < ?").bind(rawCutoff),
    db.prepare(ROLLUP_HOURLY).bind(hourlyCutoff),
    db
      .prepare(
        "UPDATE rollup_state SET cursor_at = MAX(cursor_at, ?) WHERE stage = '5m_to_1h'",
      )
      .bind(hourlyCutoff),
    db
      .prepare("DELETE FROM rollup_5m WHERE bucket_start < ?")
      .bind(hourlyCutoff),
    db.prepare(ROLLUP_SIX_HOUR).bind(sixHourCutoff),
    db
      .prepare(
        "UPDATE rollup_state SET cursor_at = MAX(cursor_at, ?) WHERE stage = '1h_to_6h'",
      )
      .bind(sixHourCutoff),
    db
      .prepare("DELETE FROM rollup_1h WHERE bucket_start < ?")
      .bind(sixHourCutoff),
    db
      .prepare("DELETE FROM rollup_6h WHERE bucket_start < ?")
      .bind(retentionCutoff),
  ];
}
