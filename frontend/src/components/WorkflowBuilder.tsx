'use client';

import { useCallback, useEffect, useState } from 'react';
import ReactFlow, {
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  addEdge,
  Connection,
  Edge,
  Node,
  NodeTypes,
  BackgroundVariant,
} from 'reactflow';
import 'reactflow/dist/style.css';
import type { WorkflowVersion } from '@/lib/api';
import { DagNode, nodeTypesList } from './DagNode';

const nodeTypes: NodeTypes = { dagNode: DagNode };

const PLUGIN_LABELS: Record<string, string> = {
  TEXT_TRANSFORM: 'Text Transform',
  API_PROXY: 'API Proxy',
  DATA_AGGREGATOR: 'Data Aggregator',
  DELAY: 'Delay',
  CONDITIONAL: 'Conditional',
};

const defaultNodeType = 'dagNode';

type Props = {
  workflowId: string;
  version: WorkflowVersion | null;
  onSave: (dag: { nodes: Node[]; edges: Edge[] }) => void;
  readOnly?: boolean;
};

export function WorkflowBuilder({ workflowId, version, onSave, readOnly }: Props) {
  const [nodes, setNodes, onNodesChange] = useNodesState([]);
  const [edges, setEdges, onEdgesChange] = useEdgesState([]);
  const [selectedPluginType, setSelectedPluginType] = useState<string>(nodeTypesList[0]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  useEffect(() => {
    if (version?.dag) {
      const dag = version.dag as { nodes: Node[]; edges: Edge[] };
      setNodes(dag.nodes.length ? dag.nodes : [{ id: '1', type: defaultNodeType, position: { x: 100, y: 100 }, data: { label: 'Start', type: 'TEXT_TRANSFORM' } }]);
      setEdges(dag.edges || []);
    }
  }, [version?._id, version?.dag, setNodes, setEdges]);

  const onConnect = useCallback(
    (params: Connection) => setEdges((eds) => addEdge(params, eds)),
    [setEdges]
  );

  const onAddNode = useCallback(() => {
    const id = `n-${Date.now()}`;
    const type = selectedPluginType as string;
    const label = PLUGIN_LABELS[type] ?? type;
    setNodes((nds) => [
      ...nds,
      {
        id,
        type: defaultNodeType,
        position: { x: 250 + Math.random() * 100, y: 150 + Math.random() * 100 },
        data: { label, type },
      },
    ]);
  }, [setNodes, selectedPluginType]);

  const onNodeClick = useCallback((_e: React.MouseEvent, node: Node) => {
    setSelectedNodeId(node.id);
  }, []);

  const onPaneClick = useCallback(() => {
    setSelectedNodeId(null);
  }, []);

  const selectedNode = selectedNodeId ? nodes.find((n) => n.id === selectedNodeId) : null;

  const updateNodeData = useCallback(
    (nodeId: string, updates: { label?: string; type?: string }) => {
      setNodes((nds) =>
        nds.map((n) => (n.id === nodeId ? { ...n, data: { ...n.data, ...updates } } : n))
      );
    },
    [setNodes]
  );

  return (
    <div className="h-[600px] w-full rounded border border-gray-200 bg-white">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={readOnly ? undefined : onNodesChange}
        onEdgesChange={readOnly ? undefined : onEdgesChange}
        onConnect={readOnly ? undefined : onConnect}
        onNodeClick={readOnly ? undefined : onNodeClick}
        onPaneClick={readOnly ? undefined : onPaneClick}
        nodeTypes={nodeTypes}
        fitView
        className="bg-gray-50"
      >
        <Background variant={BackgroundVariant.Dots} gap={12} size={1} />
        <Controls />
      </ReactFlow>
      {!readOnly && (
        <div className="absolute right-4 top-4 flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2 rounded border border-gray-200 bg-white/95 p-2 shadow">
            <label className="text-xs font-medium text-gray-600">Plugin type</label>
            <select
              value={selectedPluginType}
              onChange={(e) => setSelectedPluginType(e.target.value)}
              className="rounded border border-gray-300 px-2 py-1 text-sm"
            >
              {nodeTypesList.map((t) => (
                <option key={t} value={t}>
                  {PLUGIN_LABELS[t] ?? t}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={onAddNode}
              className="rounded bg-indigo-600 px-3 py-1 text-sm text-white hover:bg-indigo-700"
            >
              Add node
            </button>
          </div>
          {selectedNode && (
            <div className="w-52 rounded border border-gray-200 bg-white/95 p-2 shadow">
              <p className="mb-2 text-xs font-semibold text-gray-700">Node settings</p>
              <div className="space-y-2">
                <div>
                  <label className="block text-xs text-gray-500">Label</label>
                  <input
                    type="text"
                    value={(selectedNode.data?.label as string) ?? ''}
                    onChange={(e) => updateNodeData(selectedNode.id, { label: e.target.value })}
                    className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs text-gray-500">Plugin type</label>
                  <select
                    value={(selectedNode.data?.type as string) ?? 'TEXT_TRANSFORM'}
                    onChange={(e) => updateNodeData(selectedNode.id, { type: e.target.value })}
                    className="mt-0.5 w-full rounded border border-gray-300 px-2 py-1 text-sm"
                  >
                    {nodeTypesList.map((t) => (
                      <option key={t} value={t}>
                        {PLUGIN_LABELS[t] ?? t}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}
          <button
            type="button"
            onClick={() => onSave({ nodes, edges })}
            className="rounded bg-green-600 px-3 py-1 text-sm text-white hover:bg-green-700"
          >
            Save version
          </button>
        </div>
      )}
    </div>
  );
}
