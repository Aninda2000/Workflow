import type { PluginContext, PluginResult } from './index';

export async function apiProxy(ctx: PluginContext): Promise<PluginResult> {
  try {
    const url = (ctx.config?.url as string) ?? '';
    if (!url) return { success: false, error: 'Missing url in config' };
    const headers = (ctx.config?.headers as Record<string, string>) ?? {};
    const useCache = ctx.config?.useCache !== false;

    const res = await fetch(url, {
      method: (ctx.config?.method as string) || 'GET',
      headers: { 'Content-Type': 'application/json', ...headers },
      cache: useCache ? 'default' : 'no-store',
    } as RequestInit);
    const body = await res.text();
    const data = (() => {
      try {
        return JSON.parse(body);
      } catch {
        return body;
      }
    })();
    return {
      success: true,
      output: { status: res.status, data, fromCache: useCache },
    };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  }
}
