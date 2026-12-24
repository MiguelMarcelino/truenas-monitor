# TrueNAS Monitor

A small TrueNAS telemetry collector and dark dashboard deployed as a Cloudflare
Workers Module Worker. Hono handles the API, Cloudflare D1 stores snapshots and
rollups, and a standard-library Python script pushes data from TrueNAS on a
five-minute schedule.

## What it includes

- CPU and memory gauges, load average, uptime, pool capacity/health, and TrueNAS
  alerts.
- Historical CPU, memory, load, and combined pool-usage charts with average,
  minimum, and maximum values.
- A six-month, four-tier retention pipeline run by a five-minute Cron Trigger.
- Bearer-token-authenticated ingestion. Put the dashboard and read APIs behind
  Cloudflare Access; bypass Access only for `/api/ingest` and keep its bearer
  token enabled.

## Prerequisites

- Node.js 24 and npm.
- A Cloudflare account with Workers and D1 enabled; Wrangler authenticates with
  `npx wrangler login`.
- Python 3 on the TrueNAS host.
- A TrueNAS API key with permission to read system info, pools, and alerts.

## Set up the Worker and D1

Install dependencies and generate Worker binding types:

```sh
npm ci
npx wrangler types
```

For manual deployment, create the D1 database and copy its returned database
ID into the `database_id` field in `wrangler.jsonc` (replace the all-zero
placeholder):

```sh
npx wrangler d1 create truenas-monitor
```

Apply the initial migration locally, then start the Worker:

```sh
npm run db:local
npm run dev
```

For production, apply migrations deliberately before deployment:

```sh
npm run db:remote
npm run deploy
```

Configure the ingest credential as a Worker secret. Use the same random value
as `WORKER_SECRET` on TrueNAS:

```sh
openssl rand -base64 32
npx wrangler secret put INGEST_TOKEN
```

For local development, create the ignored `.dev.vars` file with:

```text
INGEST_TOKEN=replace-with-a-local-test-secret
```

The secret is checked for each `POST /api/ingest`; the dashboard does not need
it. `GET /health` is intentionally public and does not query D1.

## Run and verify locally

```sh
npm run db:local
npm run dev
```

In another terminal:

```sh
npm run typecheck
npm run lint
npm test
npm run build
python -m py_compile scripts/nas-push.py
python -m unittest discover -s test -p "test_*.py"
```

`npm run build` includes `wrangler deploy --dry-run`. To test ingestion, post a
valid payload to `http://localhost:8787/api/ingest` with the local bearer token:

```sh
curl -X POST http://localhost:8787/api/ingest \
  -H "Authorization: Bearer replace-with-a-local-test-secret" \
  -H "Content-Type: application/json" \
  -d '{"cpu_pct":12.5,"memory_pct":43,"load_avg":0.4,"uptime_seconds":7200,"pools":[{"name":"tank","health":"ONLINE","usedBytes":1000,"totalBytes":2000}],"alerts":[]}'
```

Then open `http://localhost:8787/`, or inspect `/api/status` and
`/api/metrics?range=24h`.

## Deploy and GitHub workflow

Use feature branches and open pull requests into `main`. CI runs on pushes to
all branches and on pull requests into `main` or `master` (the reference
repository's default branch). `.github/workflows/ci.yml` runs typecheck,
Prettier checks, unit tests, Python syntax validation, and a Wrangler dry run.

`.github/workflows/deploy.yml` runs the same checks before deployment to
`main` or `master` (or manually through `workflow_dispatch`). It creates the
`truenas-monitor` D1 database if it does not exist, configures the `DB` binding
with its UUID for that deployment, then applies remote D1 migrations **in CI
immediately before deploying the Worker**. Create these
GitHub settings before enabling automatic deployment:

- Actions secret `CLOUDFLARE_API_TOKEN`, with D1 read/write and Workers deploy
  permissions for this account.
- Actions variable `CLOUDFLARE_ACCOUNT_ID`.
- For manual deployments, a real D1 database ID in `wrangler.jsonc`. The
  deployment workflow provisions and configures the database automatically.

Deploy manually with:

```sh
npm run db:remote
npm run deploy
```

Do not run the migration step from a pull-request workflow. PR CI only runs the
dry-run build and never needs Cloudflare credentials.

## Configure Cloudflare Access

For Access, use a custom domain on a zone in your Cloudflare account:

1. In **Workers & Pages → truenas-monitor → Settings → Domains & Routes**, add
   a **Custom Domain** and wait until it is active. Set TrueNAS `WORKER_URL` to
   `https://<that-custom-domain>`.
2. In **Zero Trust → Access → Applications**, create or edit a self-hosted
   application for that exact hostname. Add an **Allow** policy for the people
   or identity groups permitted to view the dashboard. This protects `/`,
   `/api/status`, and `/api/metrics`.
3. In the application's **Destinations → Public path overrides**, add exactly
   `/api/ingest`, then apply the path and save the application. This path skips
   Access authentication and policies; do not use a wildcard.
4. Keep `INGEST_TOKEN` set as a Worker secret and use the exact same value as
   `WORKER_SECRET` on TrueNAS. The public path override is not authentication:
   ingestion still requires `Authorization: Bearer <INGEST_TOKEN>`.

The hostname in the Access application and TrueNAS `WORKER_URL` must match.
If you do not want the dashboard reachable through the separate `workers.dev`
hostname, disable that hostname under **Domains & Routes** after the custom
domain is working, or protect it equivalently.

The push agent does not implement Cloudflare Access service tokens. It uses
the public path override for `/api/ingest` plus the Worker bearer token.

## Install the TrueNAS push agent

Copy `scripts/nas-push.py` to a persistent dataset, for example
`/mnt/tank/apps/truenas-monitor/nas-push.py`. Copy `.env.example` as a
root-readable environment file outside the repository and fill in:

- `TRUENAS_URL`: the TrueNAS base URL, without `/api/v2.0`.
- `TRUENAS_API_KEY`: a read-only TrueNAS API key.
- `TRUENAS_CA_CERT` (optional): path to a PEM CA certificate if TrueNAS uses a
  private/self-signed HTTPS certificate. The agent still verifies the
  certificate; use a `TRUENAS_URL` hostname covered by that certificate.
- `WORKER_URL`: the deployed Worker URL or custom domain.
- `WORKER_SECRET`: the exact value configured as `INGEST_TOKEN`.
- `TRUENAS_MONITOR_STATE` (optional): writable persistent file for CPU counter
  deltas between runs.

After deploying, set `WORKER_URL` to the Worker URL printed by Wrangler (or the
custom domain routed to it). Set `INGEST_TOKEN` as a Worker secret and use that
same value for `WORKER_SECRET` in the protected TrueNAS environment file. Set
`TRUENAS_URL` and `TRUENAS_API_KEY` to the TrueNAS host and its read-only API
key; these values are specific to your installation and are not committed.
Run the push script once from the TrueNAS shell with that environment loaded
and confirm it prints `TrueNAS snapshot accepted` before scheduling it.

Set permissions so only the TrueNAS service account can read the credentials.
In **System Settings → Advanced → Cron Jobs**, create a job for the account
that can access the env file and state file, scheduled every five minutes.
Use a command equivalent to the following, adjusting the dataset path and
Python executable:

```sh
sh -c 'set -a; . /mnt/tank/apps/truenas-monitor/monitor.env; set +a; exec /usr/bin/python3 /mnt/tank/apps/truenas-monitor/nas-push.py'
```

In the Cron Job schedule, switch from the hourly preset to **Custom** (or
**Advanced**) and use the equivalent of `*/5 * * * *`:

| Field | Value |
| --- | --- |
| Minute | `*/5` |
| Hour | `*` |
| Day of month | `*` |
| Month | `*` |
| Day of week | `*` |

This runs the push agent every five minutes. If TrueNAS only offers schedule
presets, select the custom schedule option rather than the hourly preset.

The script uses only the Python standard library, makes requests with a
20-second timeout, retries transient network/server failures three times, and
prints the Worker response. CPU utilization is derived from consecutive
`/proc/stat` samples on Linux or `kern.cp_time` on FreeBSD; the first sample
after install/reboot is `null`. Memory is read from `/proc/meminfo`, with
TrueNAS system information and FreeBSD `sysctl` as fallbacks. Missing metrics
remain `null` rather than being reported as zero.

## Retention and storage model

The Cron Trigger runs every five minutes. It advances persisted D1 cursors and
performs each tier transition and source pruning in a single D1 batch, making
retries and duplicate scheduled events safe:

| Age | Table / resolution | Stored values |
| --- | --- | --- |
| 0–24 hours | `telemetry`, one row per push (default 5 minutes) | Snapshot values and pools/alerts JSON |
| 1–7 days | `rollup_5m`, 5-minute buckets | Sample count and CPU, memory, load, and combined pool-usage average/minimum/maximum |
| 7–30 days | `rollup_1h`, hourly buckets | Sample-weighted averages, min/max, and sample count |
| 30–180 days | `rollup_6h`, six-hour buckets | Sample-weighted averages, min/max, and sample count |
| Older than 180 days | Pruned | No historical rows retained |

Boundaries are aligned to the destination bucket size. Each rollup aggregates
the preceding tier, weighting averages by source sample count so downsampling
does not bias averages; minimum and maximum are propagated independently.
The same timestamp bucket is an upsert, not an additional row. If a scheduled
run is delayed, the saved cursor lets the next run catch up before source
records are pruned. Latest pools and alerts remain available in
`latest_snapshot`, independently of historical retention.

Pools and alerts are stored as JSON within each snapshot, not as one D1 row per
disk or alert. A five-minute push schedule is 288 snapshots/day (two D1 rows
per push: raw history and latest state), plus the relatively small rollup and
cleanup writes. A one-minute collection interval is possible by scheduling
the agent more frequently, but increases storage writes by about five times;
the dashboard's raw resolution follows the actual push cadence.

## API

- `POST /api/ingest` — bearer-token authenticated; validates and atomically
  writes raw telemetry and latest state.
- `GET /api/status` — latest snapshot, pools, alerts, age, and stale indicator
  (stale after 15 minutes).
- `GET /api/metrics?range=1h|24h|7d|30d|90d|180d` — merges the appropriate
  tiers chronologically.
- `GET /` — dashboard.
- `GET /health` — lightweight health response.
