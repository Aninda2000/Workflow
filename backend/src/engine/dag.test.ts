import { getTopologicalLayers, getNodeById } from './dag';
import type { DAGDefinition } from '../models/types';

describe('DAG engine', () => {
  const dag: DAGDefinition = {
    nodes: [
      { id: 'a', type: 'node', position: { x: 0, y: 0 }, data: { label: 'A', type: 'TEXT_TRANSFORM' } },
      { id: 'b', type: 'node', position: { x: 0, y: 0 }, data: { label: 'B', type: 'TEXT_TRANSFORM' } },
      { id: 'c', type: 'node', position: { x: 0, y: 0 }, data: { label: 'C', type: 'TEXT_TRANSFORM' } },
    ],
    edges: [
      { id: 'e1', source: 'a', target: 'c' },
      { id: 'e2', source: 'b', target: 'c' },
    ],
  };

  it('returns topological layers with parallel roots', () => {
    const layers = getTopologicalLayers(dag);
    expect(layers).toHaveLength(2);
    expect(layers[0].nodeIds.sort()).toEqual(['a', 'b']);
    expect(layers[1].nodeIds).toEqual(['c']);
  });

  it('getNodeById returns node', () => {
    expect(getNodeById(dag, 'a')?.id).toBe('a');
    expect(getNodeById(dag, 'x')).toBeUndefined();
  });
});
