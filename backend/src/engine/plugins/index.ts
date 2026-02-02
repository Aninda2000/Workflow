import type { NodeType } from '../../models/types';
import { textTransform } from './textTransform';
import { apiProxy } from './apiProxy';
import { dataAggregator } from './dataAggregator';
import { delay } from './delay';
import { conditional } from './conditional';

/** Plugin versioning: each plugin type has a semantic version for audit and logs */
export const PLUGIN_VERSIONS: Record<NodeType, string> = {
  TEXT_TRANSFORM: '1.0.0',
  API_PROXY: '1.0.0',
  DATA_AGGREGATOR: '1.0.0',
  DELAY: '1.0.0',
  CONDITIONAL: '1.0.0',
};

export type PluginContext = {
  nodeId: string;
  config: Record<string, unknown>;
  upstreamOutputs: Record<string, unknown>[];
};

export type PluginResult = { success: true; output: Record<string, unknown> } | { success: false; error: string };

const runners: Record<NodeType, (_ctx: PluginContext) => Promise<PluginResult>> = {
  TEXT_TRANSFORM: textTransform,
  API_PROXY: apiProxy,
  DATA_AGGREGATOR: dataAggregator,
  DELAY: delay,
  CONDITIONAL: conditional,
};

export async function runPlugin(
  type: NodeType,
  ctx: PluginContext
): Promise<PluginResult> {
  const run = runners[type];
  if (!run) return { success: false, error: `Unknown plugin type: ${type}` };
  return run(ctx);
}

export function getPluginVersion(type: NodeType): string {
  return PLUGIN_VERSIONS[type] ?? '0.0.0';
}
