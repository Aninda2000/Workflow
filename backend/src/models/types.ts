/**
 * Shared types for DAG nodes and edges (React Flow compatible).
 */

export type NodeType =
  | 'TEXT_TRANSFORM'
  | 'API_PROXY'
  | 'DATA_AGGREGATOR'
  | 'DELAY'
  | 'CONDITIONAL';

export type ExecutionStatus =
  | 'PENDING'
  | 'RUNNING'
  | 'SUCCESS'
  | 'FAILED'
  | 'PAUSED'
  | 'CANCELLED';

export interface NodePosition {
  x: number;
  y: number;
}

export interface WorkflowNodeData {
  label: string;
  type: NodeType;
  config?: Record<string, unknown>;
}

export interface WorkflowNode {
  id: string;
  type: string;
  position: NodePosition;
  data: WorkflowNodeData;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null;
  targetHandle?: string | null;
}

export interface DAGDefinition {
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}
