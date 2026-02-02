/**
 * Standalone plugin runner for subprocess sandbox.
 * Reads one JSON line from stdin: { type, config, upstreamOutputs }
 * Writes one JSON line to stdout: PluginResult
 * Used when USE_PLUGIN_SANDBOX=subprocess to isolate plugin execution.
 */
import { runPlugin } from './plugins';
import type { NodeType } from '../models/types';

async function main() {
  const chunks: Buffer[] = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  const line = Buffer.concat(chunks).toString('utf8').trim();
  if (!line) {
    process.stdout.write(JSON.stringify({ success: false, error: 'No input' }) + '\n');
    process.exit(1);
  }
  try {
    const payload = JSON.parse(line) as {
      type: string;
      config: Record<string, unknown>;
      upstreamOutputs: Record<string, unknown>[];
    };
    const result = await runPlugin(payload.type as NodeType, {
      nodeId: 'sandbox',
      config: payload.config ?? {},
      upstreamOutputs: payload.upstreamOutputs ?? [],
    });
    process.stdout.write(JSON.stringify(result) + '\n');
    process.exit(result.success ? 0 : 1);
  } catch (e) {
    const err = e instanceof Error ? e : new Error(String(e));
    process.stdout.write(
      JSON.stringify({ success: false, error: err.message }) + '\n'
    );
    process.exit(1);
  }
}

main();
