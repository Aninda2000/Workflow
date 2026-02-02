# System Architecture

## High-level diagram (Mermaid)

Renders on GitHub and in [Mermaid Live](https://mermaid.live). Export as PNG/SVG from the live editor if you need an image.

```mermaid
flowchart TB
  subgraph Frontend["Frontend (Next.js)"]
    FE[React Flow · Zustand · Socket.IO client]
  end

  subgraph Backend["Backend API (Express)"]
    API[REST + OpenAPI · Socket.IO server · BullMQ producer]
  end

  subgraph Data["Data & Workers"]
    MongoDB[(MongoDB\nWorkflows, Versions\nExecutions, NodeLogs)]
    Redis[(Redis\nBullMQ queues)]
    Worker[BullMQ Worker\nDAG engine · Plugins · NodeLog · Socket emit]
  end

  Frontend <-->|"HTTP / WebSocket"| Backend
  Backend --> MongoDB
  Backend --> Redis
  Backend --> Worker
  Worker --> Redis
  Worker --> MongoDB
  Worker -.->|"emit status"| Backend
```

## High-level diagram (ASCII)

```
+------------------+     HTTP/WS      +------------------+
|                  | <---------------> |                  |
|   Next.js        |   REST + Socket   |   Express.js     |
|   (Frontend)     |                  |   (Backend API)  |
|                  |                  |                  |
|  - React Flow    |                  |  - REST + OpenAPI|
|  - Zustand       |                  |  - Socket.IO     |
|  - Socket.IO     |                  |  - BullMQ producer|
+------------------+                  +--------+---------+
                                                 |
                    +----------------------------+----------------------------+
                    |                            |                            |
                    v                            v                            v
            +---------------+            +---------------+            +---------------+
            |   MongoDB     |            |   Redis       |            | BullMQ Worker|
            |               |            |               |            | (subprocess) |
            | - Workflows   |            | - Bull queues |            | - DAG engine |
            | - Versions    |            | - Job state   |            | - Plugins    |
            | - Executions  |            |               |            | - Node logs  |
            | - NodeLogs    |            |               |            | - Socket emit|
            +---------------+            +---------------+            +---------------+
```

## DAG engine diagram (Mermaid)

```mermaid
flowchart LR
  subgraph Input
    A[DAG Definition]
    B[Execution ID]
  end

  subgraph Engine
    C[Topological Sort]
    D[Layer 0 Nodes]
    E[Layer 1 Nodes]
    F[Layer N Nodes]
    C --> D
    C --> E
    C --> F
    D --> P[Run Plugins]
    E --> P
    F --> P
    P --> Q[NodeLog + Socket]
    Q --> R{More layers?}
    R -->|Yes| D
    R -->|No| S[Update Execution]
  end

  subgraph Output
    S --> T[SUCCESS/FAILED]
  end
```

## Component responsibilities

| Component       | Responsibility |
|----------------|----------------|
| Frontend       | Workflow builder (React Flow), execution list/detail, real-time logs via Socket.IO |
| Backend API    | REST CRUD workflows/versions/executions, enqueue execution job, serve OpenAPI |
| Socket.IO      | Real-time execution status and per-node status to subscribed clients |
| BullMQ Queue  | Async execution job queue with retries and exponential backoff |
| BullMQ Worker | Load DAG, topological sort, run nodes by layer, persist NodeLog, emit socket |
| MongoDB        | Workflows, WorkflowVersions (DAG), Executions, NodeLogs |
| Redis          | BullMQ job store and state |
