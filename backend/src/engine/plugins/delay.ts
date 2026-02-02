import type { PluginContext, PluginResult } from './index';

export async function delay(ctx: PluginContext): Promise<PluginResult> {
  const ms = Number(ctx.config?.ms) || 1000;
  const blocking = ctx.config?.blocking !== false;
  if (blocking) {
    await new Promise((r) => setTimeout(r, ms));
  }
  return { success: true, output: { delayedMs: ms, blocking } };
}
