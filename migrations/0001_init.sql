CREATE TABLE telemetry (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  recorded_at INTEGER NOT NULL,
  cpu_pct REAL,
  memory_pct REAL,
  load_avg REAL,
  uptime_seconds REAL,
  pool_used_pct REAL,
  pools_json TEXT NOT NULL,
  alerts_json TEXT NOT NULL
);
CREATE INDEX telemetry_recorded_at ON telemetry(recorded_at);

CREATE TABLE rollup_5m (
  bucket_start INTEGER PRIMARY KEY,
  sample_count INTEGER NOT NULL,
  cpu_avg REAL, cpu_min REAL, cpu_max REAL,
  memory_avg REAL, memory_min REAL, memory_max REAL,
  load_avg REAL, load_min REAL, load_max REAL,
  pool_avg REAL, pool_min REAL, pool_max REAL
);

CREATE TABLE rollup_1h (
  bucket_start INTEGER PRIMARY KEY,
  sample_count INTEGER NOT NULL,
  cpu_avg REAL, cpu_min REAL, cpu_max REAL,
  memory_avg REAL, memory_min REAL, memory_max REAL,
  load_avg REAL, load_min REAL, load_max REAL,
  pool_avg REAL, pool_min REAL, pool_max REAL
);

CREATE TABLE rollup_6h (
  bucket_start INTEGER PRIMARY KEY,
  sample_count INTEGER NOT NULL,
  cpu_avg REAL, cpu_min REAL, cpu_max REAL,
  memory_avg REAL, memory_min REAL, memory_max REAL,
  load_avg REAL, load_min REAL, load_max REAL,
  pool_avg REAL, pool_min REAL, pool_max REAL
);

CREATE TABLE latest_snapshot (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  recorded_at INTEGER NOT NULL,
  cpu_pct REAL,
  memory_pct REAL,
  load_avg REAL,
  uptime_seconds REAL,
  pools_json TEXT NOT NULL,
  alerts_json TEXT NOT NULL
);

CREATE TABLE rollup_state (
  stage TEXT PRIMARY KEY,
  cursor_at INTEGER NOT NULL DEFAULT 0
);
INSERT INTO rollup_state(stage, cursor_at) VALUES
  ('raw_to_5m', 0),
  ('5m_to_1h', 0),
  ('1h_to_6h', 0);
