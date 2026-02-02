import type { PluginContext, PluginResult } from './index';

/**
 * IF-else branching: evaluates condition from config or upstream and outputs { branch: true | false }.
 * Downstream edges with sourceHandle 'true' or 'false' determine which branch runs.
 */
export async function conditional(ctx: PluginContext): Promise<PluginResult> {
  try {
    const branchFromConfig = ctx.config?.branch;
    if (typeof branchFromConfig === 'boolean') {
      return { success: true, output: { branch: branchFromConfig } };
    }
    if (typeof branchFromConfig === 'string') {
      const b = branchFromConfig.toLowerCase() === 'true';
      return { success: true, output: { branch: b } };
    }
    const firstUpstream = ctx.upstreamOutputs?.[0] as Record<string, unknown> | undefined;
    const branchFromUpstream = firstUpstream?.branch;
    if (typeof branchFromUpstream === 'boolean') {
      return { success: true, output: { branch: branchFromUpstream } };
    }
    const truthy = ctx.config?.truthy !== false;
    const value = firstUpstream?.value ?? firstUpstream ?? ctx.config?.value;
    const branch = truthy ? Boolean(value) : !value;
    return { success: true, output: { branch } };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  }
}
