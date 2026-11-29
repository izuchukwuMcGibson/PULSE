# PULSE backend

Next.js + TypeScript API for the PULSE health-system resilience hackathon project. It uses the generated artifacts in `analysis/output/`; the Python ML/analysis code is not imported or executed by the web server. This keeps requests fast and makes the backend deployable without Python or scikit-learn.

## Run locally

Requirements: Node.js 18.17+.

```bash
npm install
npm run dev
```

The service runs at `http://localhost:3000`. Verify it with `GET /api/health`.

For production:

```bash
npm run typecheck
npm run build
npm start
```

## API

All endpoints are under `/api` and return JSON. Region IDs are the `system_id` values from `pulse_regions.json`.

### `GET /api/regions`

Returns paginated map/ranking data. Supported query parameters:

- `page` and `limit` (default `1` and `50`; maximum limit `212`)
- `q` — search system code, region name, or country
- `country` — exact country name
- `rating` — for example `AAA`, `BBB`, or `D`
- `crash_result` — `PASS`, `AT RISK`, or `FAIL`
- `sort=pulse_score` — sort by score instead of system ID (best first by default)
- `order` — `asc` or `desc` to override the sort direction

Example: `GET /api/regions?country=United%20Kingdom&sort=pulse_score`

### `GET /api/regions/:systemId`

Returns the complete generated row for one region, including scores, 2024 metrics, crash results, twin data, and impact estimates.

### `GET /api/regions/:systemId/timeseries`

Returns that region's quarterly time series from `pulse_timeseries.csv`.

### `GET /api/regions/:systemId/twin`

Returns the selected cross-country twin and the comparison/re-test impact fields. Regions without a credible twin return `twin: null` and a human-readable message.

### `POST /api/stress-test`

Replays the region's own pandemic damage against its 2024 baseline. The live calculation follows the project specification: ICU and waits increase, ER four-hour performance decreases, ICU is capped at 100, and 0/1/2+ broken danger lines produce `PASS`/`AT RISK`/`FAIL`.

```json
{
  "system_id": 1,
  "severity": 1.25,
  "thresholds": {
    "icu_occupancy_pct": 85,
    "ed_4hr_pct": 60,
    "elective_wait_weeks": 18
  }
}
```

`severity` is optional and constrained to `0.5`–`1.5`; it defaults to `1`. Thresholds are optional and default to the generated PULSE configuration.

### `POST /api/report`

```json
{ "system_id": 1 }
```

Returns a deterministic one-page board brief built only from that region's generated row. There is no invented data and no external AI dependency. It includes a synthetic-data caveat and the scenario-model limitation.

## Data and design notes

- Source data: `analysis/output/pulse_regions.json`, `pulse_timeseries.csv`, and `pulse_config.json`.
- Data is loaded lazily and cached in memory for the lifetime of the Node process.
- CSV parsing is intentionally local because the supplied timeseries has a simple, fixed schema and no quoted commas.
- Request validation is handled with Zod. Invalid IDs return `400`/`404`; malformed JSON bodies return `422`.
- The generated dataset is synthetic. Results are not real-world evidence and the crash test is a scenario replay, not an epidemic forecast.

## Frontend integration

The frontend can call these routes directly when served by the same Next.js app. The list response includes pagination metadata. For a separate frontend origin, the API response helper currently permits cross-origin requests with `Access-Control-Allow-Origin: *`; add authentication/restrict the origin before production deployment.
