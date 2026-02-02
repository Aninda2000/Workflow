import { createHash } from 'crypto';
import type { PluginContext, PluginResult } from './index';

function caesarCipher(text: string, shift: number): string {
  return text
    .split('')
    .map((c) => {
      const code = c.charCodeAt(0);
      if (code >= 65 && code <= 90) {
        return String.fromCharCode(((code - 65 + shift) % 26) + 65);
      }
      if (code >= 97 && code <= 122) {
        return String.fromCharCode(((code - 97 + shift) % 26) + 97);
      }
      return c;
    })
    .join('');
}

export async function textTransform(ctx: PluginContext): Promise<PluginResult> {
  try {
    const input = (ctx.config?.input as string) ?? (ctx.upstreamOutputs?.[0] as Record<string, unknown>)?.text ?? '';
    const shift = Number(ctx.config?.shift) || 3;
    const transformed = caesarCipher(String(input), shift);
    const reversed = transformed.split('').reverse().join('');
    const checksum = createHash('sha256').update(reversed).digest('hex');
    return {
      success: true,
      output: { text: reversed, transformed, checksum, shift },
    };
  } catch (e) {
    return { success: false, error: e instanceof Error ? e.message : String(e) };
  }
}
