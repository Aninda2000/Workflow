'use client';

import { useMemo, useEffect } from 'react';
import ReactFlow, { Background, BackgroundVariant, useNodesState, useEdgesState } from 'reactflow';
import 'reactflow/dist/style.css';
import type { WorkflowVersion } from '@/lib/api';
import type { NodeLog } from '@/lib/api';
import { DagNode } from './DagNode';

const nodeTypes = { dagNode: DagNode };

type Props = {
  version: WorkflowVersion | null;
  logs: NodeLog[];
};

export function ExecutionDagViewer({ version, logs }: Props) {
  const logByNodeId = useMemo(() => {
    const m = new Map<string, NodeLog>();
    logs.forEach((l) => m.set(l.nodeId, l));
    return m;
  }, [logs]);

  const initialNodes = useMemo(() => {
    if (!version?.dag?.nodes?.length) return [];
    return (version.dag.nodes as { id: string; type: string; position: { x: number; y: number }; data: { label?: string; type?: string } }[]).map((n) => {
      const log = logByNodeId.get(n.id);
      const status = log?.status ?? 'PENDING';
      const borderColor =
        status === 'SUCCESS' ? '#22c55e' : status === 'FAILED' ? '#ef4444' : status === 'RUNNING' ? '#3b82f6' : '#e5e7eb';
      return {
        ...n,
        type: 'dagNode',
        data: { ...n.data, label: n.data?.label ?? n.id },
        style: { borderWidth: 2, borderColor },
      };
    });
  }, [version?.dag?.nodes, logByNodeId]);

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(
    (version?.dag?.edges as { id: string; source: string; target: string }[]) ?? []
  );

  useEffect(() => {
    setNodes(initialNodes);
  }, [initialNodes, setNodes]);

  if (!version?.dag?.nodes?.length) return null;

  return (
    <div className="h-[320px] w-full rounded border border-gray-200 bg-white">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        nodeTypes={nodeTypes}
        fitView
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
      >
        <Background variant={BackgroundVariant.Dots} gap={12} size={1} />
      </ReactFlow>
    </div>
  );
}
