# Sandbox Design Document

## Overview

Plugin execution supports **subprocess sandbox** (default) or **in-process**. When `USE_PLUGIN_SANDBOX=subprocess`, each plugin runs in a separate Node process via `runPluginStandalone.ts`; the worker spawns it, passes config and upstream outputs on stdin, and reads the result from stdout. When `USE_PLUGIN_SANDBOX=` (empty), plugins run in-process.

## Current behavior

- **Subprocess (default)**: Each plugin run spawns a child process (`npx tsx src/engine/runPluginStandalone.ts` or `node dist/engine/runPluginStandalone.js`). Payload: one JSON line on stdin; result: one JSON line on stdout. Isolates plugin code from the worker process.
- **In-process**: Plugins (TEXT_TRANSFORM, API_PROXY, DATA_AGGREGATOR, DELAY, CONDITIONAL) run inside the same Node.js process as the worker. No isolation; lower latency.

## Sandbox options

### 1. Subprocess (Node child_process)

- **Pros**: Simple, no extra infra; separate V8 isolate per run.
- **Cons**: Cold start per node; need to define a small RPC contract (stdin/stdout or socket).
- **Design**: Worker spawns `node runner.js --plugin TEXT_TRANSFORM --config '...'`; runner loads plugin, runs, writes result to stdout; worker parses and persists.

### 2. WASM runtime (e.g. Wasmtime / wasmtime-go or JS WASM)

- **Pros**: Portable, sandboxed, deterministic; good for pure compute.
- **Cons**: Plugins must compile to WASM; limited system access by design; TEXT_TRANSFORM/API_PROXY need WASM bindings or host calls.
- **Design**: Each plugin type exposed as a WASM module; worker instantiates module, calls `run(input)` export, reads result.

### 3. Docker micro-executor

- **Pros**: Strong isolation; can run any runtime (Node, Python, etc.).
- **Cons**: Requires Docker daemon; higher latency and resource use; need image per plugin type or generic runner image.
- **Design**: Worker runs `docker run --rm plugin-runner TEXT_TRANSFORM '{"input":"..."}'`; image contains Node + plugin runner; output written to stdout or mounted volume.

## Recommendation

- **Phase 1 (current)**: In-process execution for speed and simplicity.
- **Phase 2**: Add **subprocess** sandbox for plugin types that need isolation (same codebase, spawn per node or per layer).
- **Phase 3**: Optional **Docker** executor for untrusted or multi-language plugins, with a single “runner” image that accepts plugin type + JSON config.

## Idempotency and determinism (Workflow Execution Engine)

- **Deterministic execution**: Same DAG (same nodes and edges) always yields the same topological order. Layers are computed once from the DAG; nodes in the same layer run in a fixed order. Same inputs to a node produce the same output (plugins are deterministic where specified).
- **Idempotent execution**: Each run is keyed by a unique `executionId`. Each node has at most one NodeLog per execution (unique index on `executionId` + `nodeId`). A node runs once per execution per layer; re-running the same workflow creates a new executionId and does not reuse previous node outputs. Retries (BullMQ) apply to the whole job; on retry the job may run again from the start or from a checkpoint (resume).
- Execution is keyed by `executionId`; each node has a single NodeLog per execution.
- Retries (BullMQ) are at the **whole execution** level; within a run, each node runs once per layer.