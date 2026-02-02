/**
 * DAG engine: topological sort and dependency resolution for deterministic,
 * parallel-ready execution order.
 */

import type { DAGDefinition, WorkflowNode } from '../models/types';

export interface TopoLayer {
  layer: number;
  nodeIds: string[];
}

/**
 * Build adjacency list: nodeId -> list of nodes that depend on it (incoming).
 * For execution we need: for each node, which nodes must complete before it.
 */
function buildIncoming(dag: DAGDefinition): Map<string, string[]> {
  const incoming = new Map<string, string[]>();
  for (const n of dag.nodes) {
    incoming.set(n.id, []);
  }
  for (const e of dag.edges) {
    const list = incoming.get(e.target) ?? [];
    list.push(e.source);
    incoming.set(e.target, list);
  }
  return incoming;
}

/**
 * Topological layers: layer 0 = no dependencies, layer 1 = depend only on layer 0, etc.
 * Nodes in the same layer can run in parallel.
 */
export function getTopologicalLayers(dag: DAGDefinition): TopoLayer[] {
  const incoming = buildIncoming(dag);
  const nodeIds = new Set(dag.nodes.map((n) => n.id));
  const layers: TopoLayer[] = [];
  const completed = new Set<string>();

  let layerIndex = 0;
  while (completed.size < nodeIds.size) {
    const ready: string[] = [];
    for (const nid of nodeIds) {
      if (completed.has(nid)) continue;
      const deps = incoming.get(nid) ?? [];
      const allDone = deps.every((d) => completed.has(d));
      if (allDone) ready.push(nid);
    }
    if (ready.length === 0) {
      const remaining = [...nodeIds].filter((id) => !completed.has(id));
      if (remaining.length === 0) break;
      ready.push(...remaining);
    }
    for (const id of ready) completed.add(id);
    layers.push({ layer: layerIndex, nodeIds: [...ready] });
    layerIndex++;
  }

  return layers;
}

export function getNodeById(dag: DAGDefinition, nodeId: string): WorkflowNode | undefined {
  return dag.nodes.find((n) => n.id === nodeId);
}

export function getUpstreamOutputs(
  dag: DAGDefinition,
  nodeId: string
): Record<string, unknown>[] {
  const edgeMap = new Map<string, string[]>();
  for (const e of dag.edges) {
    if (e.target !== nodeId) continue;
    const list = edgeMap.get(e.source) ?? [];
    list.push(e.source);
    edgeMap.set(e.source, list);
  }
  return [...edgeMap.keys()].map((sourceId) => ({ _nodeId: sourceId }));
}
