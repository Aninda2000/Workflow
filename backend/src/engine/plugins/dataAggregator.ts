import type { PluginContext, PluginResult } from './index';

export async function dataAggregator(ctx: PluginContext): Promise<PluginResult> {
  try {
    const summary: Record<string, unknown> = {};
    ctx.upstreamOutputs.forEach((out, i) => {
      summary[`step_${i}`] = out;
    });
    return { success: true, output: { summary, count: ctx.upstreamOutputs.length } };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  }
}
