'use client';

import { memo } from 'react';
import { Handle, Position, type NodeProps } from 'reactflow';

const types = ['TEXT_TRANSFORM', 'API_PROXY', 'DATA_AGGREGATOR', 'DELAY', 'CONDITIONAL'];

export const DagNode = memo(function DagNode({ data, id }: NodeProps) {
  const label = (data?.label as string) || 'Node';
  const type = (data?.type as string) || 'TEXT_TRANSFORM';

  return (
    <div className="rounded-lg border-2 border-gray-300 bg-white px-4 py-2 shadow">
      <Handle type="target" position={Position.Left} className="!bg-indigo-500" />
      <div className="text-sm font-medium text-gray-900">{label}</div>
      <div className="text-xs text-gray-500">{type}</div>
      <Handle type="source" position={Position.Right} className="!bg-indigo-500" />
    </div>
  );
});

export { types as nodeTypesList };
