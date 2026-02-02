# Workflow Orchestration Platform

DAG-based workflow builder and execution platform (Node.js, Express, MongoDB, Redis, BullMQ, Socket.IO, Next.js, React Flow).

## Application overview (what it does for users)

Users **create workflows**, **build flows visually** (drag-and-drop nodes and edges on a canvas), **save versions**, and **run** executions. They then **watch runs in real time** (status and per-node logs) and can **cancel** or **inspect history**. Node types include text transform (Caesar cipher + SHA-256), API proxy, data aggregator, and delay.

- **User guide (how to use the app):** [docs/USER_GUIDE.md](docs/USER_GUIDE.md)  
- **Short overview:** [docs/APPLICATION_OVERVIEW.md](docs/APPLICATION_OVERVIEW.md)

## Deliverables

- **System architecture**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- **DAG engine diagram**: [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md#dag-engine-diagram-mermaid)
- **OpenAPI spec**: Exposed at `GET /api/v1/openapi.json` and Swagger UI at `GET /api-docs`
- **Sandbox design**: [docs/SANDBOX_DESIGN.md](docs/SANDBOX_DESIGN.md)
- **Trade-off analysis**: [docs/TRADE_OFFS.md](docs/TRADE_OFFS.md)

## Tech stack (locked)

- **Backend**: Node.js, Express, TypeScript, MongoDB (Mongoose), Redis, BullMQ, Socket.IO, REST + OpenAPI, Zod, Pino
- **Frontend**: Next.js (App Router), TypeScript, TailwindCSS, React Flow, Socket.IO client, Zustand, Axios
- **DevOps**: docker-compose (MongoDB, Redis, Backend), ESLint, Prettier, Jest (unit tests), load test script, deploy script

## Three pillars (evaluation areas)

### 1. Workflow Builder (UI + definition layer)

- **Drag & drop DAG-based workflows**: React Flow canvas; add nodes, connect edges.
- **Parallel steps & branching (IF/ELSE)**: Topological layers for parallel execution; CONDITIONAL node with edge `sourceHandle` for branching.
- **Versioning**: Each save creates a new WorkflowVersion (DAG snapshot); versioning panel on workflow page.

### 2. Workflow Execution Engine (core)

- **Actually executes workflows**: BullMQ worker loads DAG, runs nodes by layer, persists NodeLogs and Execution status.
- **DAG execution**: Topological sort; layers run in order; nodes in same layer run in parallel.
- **Parallel execution**: `Promise.all(toRun.map(...))` per layer.
- **Retry with exponential backoff**: BullMQ `attempts: 3`, `backoff: { type: 'exponential', delay: 1000 }`.
- **Deterministic & idempotent**: Same DAG → same order; each execution has unique ID; each node has one NodeLog per execution. See [docs/SANDBOX_DESIGN.md](docs/SANDBOX_DESIGN.md#idempotency-and-determinism-workflow-execution-engine).
- **Pause / Resume / Cancel**: PATCH pause (worker exits when PAUSED); PATCH resume (re-enqueue, continues from completed nodes); PATCH cancel.

### 3. Plugin Runtime (mandatory)

- **All plugins implemented and executed**: TEXT_TRANSFORM, API_PROXY, DATA_AGGREGATOR, DELAY, CONDITIONAL.
- **Sandboxed environment**: Default `USE_PLUGIN_SANDBOX=subprocess` — each plugin runs in a separate Node process (`runPluginStandalone.ts`); worker spawns it, passes config/upstream on stdin, reads result from stdout. Set `USE_PLUGIN_SANDBOX=` (empty) for in-process.
- **Plugin versioning**: `PLUGIN_VERSIONS` map per type; `pluginType` and `pluginVersion` stored in NodeLog.
- **Produce logs**: NodeLog has input, output, error, errorStack, startedAt, finishedAt, durationMs, pluginType, pluginVersion.

## Core requirements coverage

| Requirement | Implementation |
|-------------|----------------|
| **Plugin types** | TEXT_TRANSFORM (Caesar + reverse + SHA-256), API_PROXY (headers, cache toggle), DATA_AGGREGATOR, DELAY (blocking/non-blocking), CONDITIONAL (IF-else branching) |
| **DAG engine** | Topological layers, parallel execution, IF-else via CONDITIONAL + edge sourceHandle, retry (BullMQ exponential backoff), deterministic ordering |
| **Execution logs** | Step inputs/outputs, timestamps, duration, error + errorStack in NodeLog |
| **Pause / Resume / Cancel** | PATCH `/executions/:id/pause`, `/resume`, `/cancel`; worker checks PAUSED each layer; resume re-enqueues and continues from completed nodes |
| **NDJSON stream** | GET `/executions/:id/logs/stream` and GET `/runs/:id/logs/stream` |
| **REST + WebSocket** | REST API + Socket.IO live execution/node status |
| **RBAC** | `x-user-role: admin` → list all workflows; `x-user-role: user` (default) → CRUD only own workflows (`x-user-id` / `x-owner-id`) |
| **Persistence** | Workflows, versions (DAG), executions, NodeLogs in MongoDB |
| **Frontend** | Drag-and-drop builder (React Flow), real-time DAG execution viewer (nodes colored by status), execution history, NDJSON stream viewer, workflow versioning panel |
| **CI** | Linting (ESLint), unit tests (Jest), load test (`scripts/load-test.sh`), deploy script (`scripts/deploy-staging.sh`) |

## Prerequisites

- Node.js 18+
- Docker and Docker Compose (for MongoDB and Redis)
- npm or yarn

## Run instructions

### 1. Start MongoDB and Redis

```bash
cd workflow-orchestration-platform
docker-compose up -d mongodb redis
```

Wait until both are healthy (e.g. `docker-compose ps`).

### 2. Backend

```bash
cd backend
npm install
npm run dev
```

Backend runs at **http://localhost:4000**.

- Health: `GET http://localhost:4000/health`
- OpenAPI JSON: `GET http://localhost:4000/api/v1/openapi.json`
- Swagger UI: **http://localhost:4000/api-docs**

### 3. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at **http://localhost:3000**.

### 4. End-to-end

1. Open http://localhost:3000.
2. Go to **Workflows** → **New Workflow** → create a workflow.
3. Open the workflow → add nodes and edges in the React Flow canvas → **Save version**.
4. Click **Run** → you are redirected to the execution detail page; logs update in real time via Socket.IO.
5. Optionally open **http://localhost:4000/api-docs** to call REST APIs.

### Environment (optional)

- **Backend** (`backend/.env` or env):
  - `PORT` — default `4000`
  - `MONGODB_URI` — default `mongodb://localhost:27017/workflow_db`
  - `REDIS_URL` — default `redis://localhost:6379`
  - `CORS_ORIGIN` — default `http://localhost:3000`
  - `USE_PLUGIN_SANDBOX` — `subprocess` (default) = run each plugin in a separate Node process; empty = in-process
- **Frontend** (`frontend/.env.local`):
  - `NEXT_PUBLIC_API_URL` — default `http://localhost:4000/api/v1`

## Project structure

```
workflow-orchestration-platform/
├── backend/
│   ├── src/
│   │   ├── config.ts
│   │   ├── index.ts
│   │   ├── db/
│   │   ├── engine/          # DAG topological sort + plugins
│   │   ├── models/          # Mongoose schemas
│   │   ├── openapi.ts
│   │   ├── queue/           # BullMQ queue + connection
│   │   ├── routes/          # REST + Swagger
│   │   ├── socket.ts        # Socket.IO server
│   │   ├── utils/
│   │   └── workers/         # Execution worker
│   ├── Dockerfile
│   ├── package.json
│   └── tsconfig.json
├── frontend/
│   ├── src/
│   │   ├── app/             # Next.js App Router pages
│   │   ├── components/     # WorkflowBuilder, DagNode
│   │   ├── lib/            # api, socket
│   │   └── store/          # Zustand workflow store
│   ├── package.json
│   └── tailwind.config.ts
├── docs/
│   ├── ARCHITECTURE.md
│   ├── SANDBOX_DESIGN.md
│   └── TRADE_OFFS.md
├── docker-compose.yml
└── README.md
```

## Features

- **Workflows**: CRUD workflows (name, description).
- **Versions**: Each version stores a DAG (nodes + edges); create version via POST with `dag` payload.
- **Execution**: POST to `/workflows/:workflowId/versions/:versionId/execute` enqueues a job; BullMQ worker runs DAG (topological layers, parallel per layer), writes NodeLogs, updates Execution status, emits Socket.IO events.
- **Real-time**: Frontend subscribes to `execution:${id}` and receives `execution:status` and `node:status`.
- **Logs**: GET `/executions/:id/logs` (JSON) or GET `/executions/:id/logs/stream` (NDJSON).
- **Cancel**: PATCH `/executions/:id/cancel` for PENDING/RUNNING.

## Plugin types (implemented)

- **TEXT_TRANSFORM**: Caesar cipher (configurable shift), reverse, SHA-256 checksum.
- **API_PROXY**: Fetch URL with optional headers; useCache / bypass cache.
- **DATA_AGGREGATOR**: Aggregate upstream outputs into a summary map.
- **DELAY**: Blocking or non-blocking delay (configurable ms).

