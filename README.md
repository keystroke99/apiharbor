# APIHARBOR

APIHARBOR is a local-first platform for recording and debugging API workflows. This repository contains **milestone 1**: a small, runnable foundation that captures synthetic HTTP interactions over a REST API, stores them in a local JSONL file, and displays them in a React dashboard.

Replay, workflow dependency tracking, response comparison, fault injection and mock services are intentionally out of scope for this milestone.

## Requirements

- Node.js 22 or newer
- npm 10 or newer
- No external services, databases, Docker, Python or message brokers required

## Quick start

```bash
npm install
npm run dev
```

This starts both processes:

| Service | URL |
| --- | --- |
| Dashboard | http://localhost:5173 |
| Backend API | http://127.0.0.1:3001 |
| Health check | http://127.0.0.1:3001/health |

The Vite dev server proxies `/api` and `/health` to the backend, so the dashboard talks to the real API.

To seed the dashboard, send a synthetic interaction:

```bash
curl -X POST http://127.0.0.1:3001/api/recordings \
  -H 'Content-Type: application/json' \
  -d '{
    "workflowId": "checkout-flow",
    "method": "POST",
    "url": "https://api.example.test/v1/orders",
    "request": { "headers": { "content-type": "application/json" }, "body": "{\"sku\":\"ABC-123\"}" },
    "response": { "headers": { "content-type": "application/json" }, "body": "{\"id\":\"ord_1\"}" },
    "statusCode": 201,
    "durationMs": 142
  }'
```

Then refresh the dashboard, select a row and open its detail view.

## npm scripts

Run these from the repository root:

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start backend and frontend in watch mode |
| `npm run dev:backend` | Start only the backend |
| `npm run dev:frontend` | Start only the frontend |
| `npm run build` | Type-check and build both packages |
| `npm start` | Run the compiled backend (`dist/src/index.js`) |
| `npm test` | Run backend unit and integration tests |
| `npm run typecheck` | Type-check backend and frontend without emitting |

## Configuration

The backend reads these environment variables:

| Variable | Default | Description |
| --- | --- | --- |
| `APIHARBOR_HOST` | `127.0.0.1` | Listen address |
| `APIHARBOR_PORT` | `3001` | Listen port |
| `APIHARBOR_DATA_FILE` | `./data/recordings.jsonl` (relative to the backend working directory) | JSONL storage file |
| `LOG_LEVEL` | `info` | Pino log level |

If you change `APIHARBOR_PORT`, also update the proxy target in `frontend/vite.config.ts` or set `VITE_API_URL` for the frontend.

## API

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Liveness check |
| `POST` | `/api/recordings` | Create a recording; returns `201` with the stored object |
| `GET` | `/api/recordings` | List recordings, newest first. Optional `workflowId`, `limit` (1–500), `offset` |
| `GET` | `/api/recordings/:id` | Retrieve one recording |
| `GET` | `/api/stats` | Counts, success rate, average duration and breakdowns |

`POST /api/recordings` accepts:

```json
{
  "workflowId": "checkout-flow",
  "method": "GET",
  "url": "https://api.example.test/v1/products",
  "request": { "headers": {}, "query": {}, "body": null },
  "response": { "headers": {}, "body": null },
  "statusCode": 200,
  "durationMs": 48
}
```

`workflowId`, `method`, `url`, `statusCode` and `durationMs` are required. `request` and `response` are optional and default to empty headers; nested `headers`, `query` and `body` are optional. The server assigns `id` (UUID) and `timestamp` (ISO 8601). Unknown fields are rejected.

Errors use a consistent shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Invalid recording payload", "details": [{ "path": "method", "message": "Invalid enum value..." }] } }
```

Codes: `VALIDATION_ERROR` (400), `BAD_REQUEST` (400), `NOT_FOUND` (404), `INTERNAL_ERROR` (500).

## Persistence

Recordings are appended as one JSON object per line to `backend/data/recordings.jsonl` by default. On startup the file is read into an in-memory index; corrupt lines are logged and skipped so one bad line cannot block the service. Writes are append-only, so data survives backend restarts. Storage sits behind the `RecordingStorage` interface in `backend/src/storage/storage.ts`, ready to be replaced later.

Only synthetic example data should be used. Do not capture real credentials or personal data.

## Project structure

```text
backend/
  src/app.ts                 Fastify app, routes and error handling
  src/index.ts               Process entry point and graceful shutdown
  src/models/recording.ts    Recording TypeScript model
  src/schemas/recording.ts   Zod validation schemas
  src/storage/               Storage interface and JSONL implementation
  src/stats.ts               Dashboard aggregation
  test/                      Vitest unit and integration tests
frontend/
  src/App.tsx                Dashboard, table, stats and detail view
  src/api.ts                 Typed fetch client
  src/styles.css             Developer-tool styling
  vite.config.ts             Dev server and API proxy
scripts/dev.mjs              Concurrent dev launcher
```

## Testing

```bash
npm test
```

Covers health checks, recording creation and defaults, Zod validation, JSONL persistence/reload, listing and filtering, retrieval by id, 404s and stats aggregation.

## Roadmap (later milestones)

Workflow replay engine, workflow dependency tracking, response comparison, fault injection and a mock service engine.
