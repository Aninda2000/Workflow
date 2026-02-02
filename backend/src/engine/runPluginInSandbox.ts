/**
 * Run a plugin in a subprocess sandbox (separate Node process).
 * Spawns runPluginStandalone with JSON payload on stdin, reads result from stdout.
 */
import { spawn } from 'child_process';
import path from 'path';
import { existsSync } from 'fs';
import type { NodeType } from '../models/types';
import type { PluginContext, PluginResult } from './plugins';

function getStandaloneScriptPath(): { cmd: string; args: string[] } {
  const cwd = process.cwd();
  const srcPath = path.join(cwd, 'src', 'engine', 'runPluginStandalone.ts');
  const distPath = path.join(cwd, 'dist', 'engine', 'runPluginStandalone.js');
  if (existsSync(srcPath)) {
    return { cmd: 'npx', args: ['tsx', srcPath] };
  }
  return { cmd: 'node', args: [distPath] };
}

export async function runPluginInSandbox(
  type: NodeType,
  ctx: PluginContext
): Promise<PluginResult> {
  return new Promise((resolve) => {
    const { cmd, args } = getStandaloneScriptPath();
    const child = spawn(cmd, args, {
      stdio: ['pipe', 'pipe', 'pipe'],
      cwd: process.cwd(),
    });
    const payload = JSON.stringify({
      type,
      config: ctx.config,
      upstreamOutputs: ctx.upstreamOutputs,
    }) + '\n';
    child.stdin.write(payload, (err) => {
      if (err) {
        resolve({ success: false, error: err.message });
        return;
      }
      child.stdin.end();
    });
    const chunks: Buffer[] = [];
    child.stdout.on('data', (chunk: Buffer) => chunks.push(chunk));
    child.stdout.on('end', () => {
      try {
        const line = Buffer.concat(chunks).toString('utf8').trim();
        const result = JSON.parse(line) as PluginResult;
        resolve(result);
      } catch (e) {
        resolve({
          success: false,
          error: e instanceof Error ? e.message : 'Invalid sandbox output',
        });
      }
    });
    child.on('error', (err) => {
      resolve({ success: false, error: err.message });
    });
    child.stderr?.on('data', (d: Buffer) => {
      // Log but don't fail; result comes from stdout
      if (process.env.NODE_ENV === 'development') {
        console.error('[plugin sandbox stderr]', d.toString());
      }
    });
  });
}
