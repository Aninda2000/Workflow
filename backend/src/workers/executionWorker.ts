import { Worker, Job } from 'bullmq';
import mongoose from 'mongoose';
import { getRedisConnection } from '../queue/connection';
import { Execution } from '../models/Execution';
import type { ExecutionStatus } from '../models/types';
import { WorkflowVersion } from '../models/WorkflowVersion';
import { NodeLog } from '../models/NodeLog';
import type { DAGDefinition, NodeType } from '../models/types';
import { getTopologicalLayers, getNodeById } from '../engine/dag';
import { runPlugin, getPluginVersion } from '../engine/plugins';
import { runPluginInSandbox } from '../engine/runPluginInSandbox';
import { config } from '../config';
import type { ExecutionJobPayload } from '../queue/executionQueue';
import { logger } from '../utils/logger';

const useSandbox = config.USE_PLUGIN_SANDBOX === 'subprocess';
function executePlugin(
  type: NodeType,
  ctx: { nodeId: string; config: Record<string, unknown>; upstreamOutputs: Record<string, unknown>[] }
) {
  return useSandbox ? runPluginInSandbox(type, ctx) : runPlugin(type, ctx);
}

const QUEUE_NAME = 'workflow-execution';
const redis = getRedisConnection();

export type ExecutionEmit = (_event: string, _data: unknown) => void;

function getUpstreamNodeIds(dag: DAGDefinition, nodeId: string): string[] {
  return dag.edges.filter((e) => e.target === nodeId).map((e) => e.source);
}

/** IF-else branching: filter nodes that are on the active branch of any CONDITIONAL upstream */
function filterNodesByBranch(
  dag: DAGDefinition,
  nodeIds: string[],
  nodeOutputs: Map<string, Record<string, unknown>>
): string[] {
  return nodeIds.filter((nodeId) => {
    const upstreamIds = getUpstreamNodeIds(dag, nodeId);
    for (const upId of upstreamIds) {
      const upNode = getNodeById(dag, upId);
      const upOutput = nodeOutputs.get(upId);
      if (upNode?.data?.type === 'CONDITIONAL' && upOutput && typeof (upOutput as { branch?: boolean }).branch === 'boolean') {
        const branch = (upOutput as { branch: boolean }).branch;
        const edge = dag.edges.find((e) => e.source === upId && e.target === nodeId);
        const handle = edge?.sourceHandle ?? null;
        if (handle !== undefined && handle !== null && String(handle) !== String(branch)) return false;
      }
    }
    return true;
  });
}

export function createExecutionWorker(emit?: ExecutionEmit) {
  const worker = new Worker<ExecutionJobPayload>(
    QUEUE_NAME,
    async (job: Job<ExecutionJobPayload>) => {
      const { executionId, versionId, resume } = job.data;
      const execId = new mongoose.Types.ObjectId(executionId);
      const verId = new mongoose.Types.ObjectId(versionId);

      let execution = await Execution.findById(execId);
      if (!execution) throw new Error('Execution not found');
      if (execution.status === 'CANCELLED') {
        return { skipped: true, status: execution.status };
      }
      if (execution.status === 'PAUSED' && !resume) {
        return { skipped: true, status: 'PAUSED' };
      }

      const version = await WorkflowVersion.findById(verId);
      if (!version) throw new Error('Workflow version not found');
      const dag = version.dag as DAGDefinition;

      await Execution.updateOne({ _id: execId }, { status: 'RUNNING', startedAt: execution.startedAt ?? new Date() });
      emit?.('execution:status', { executionId, status: 'RUNNING' });

      // Ensure NodeLog entries exist for all nodes (PENDING)
      for (const node of dag.nodes) {
        await NodeLog.findOneAndUpdate(
          { executionId: execId, nodeId: node.id },
          { $setOnInsert: { executionId: execId, nodeId: node.id, status: 'PENDING' as ExecutionStatus } },
          { upsert: true }
        );
      }

      const nodeOutputs = new Map<string, Record<string, unknown>>();
      if (resume) {
        const completedLogs = await NodeLog.find({ executionId: execId, status: 'SUCCESS' }).lean();
        for (const log of completedLogs) {
          if (log.output) nodeOutputs.set(log.nodeId, log.output as Record<string, unknown>);
        }
      }

      const layers = getTopologicalLayers(dag);

      for (const { nodeIds } of layers) {
        const execSnapshot = await Execution.findById(execId).lean();
        if (execSnapshot?.status === 'PAUSED' || execSnapshot?.status === 'CANCELLED') {
          return { pausedOrCancelled: true, status: execSnapshot.status };
        }

        const toRun = filterNodesByBranch(dag, nodeIds, nodeOutputs);

        await Promise.all(
          toRun.map(async (nodeId) => {
            if (nodeOutputs.has(nodeId)) return;
            const node = getNodeById(dag, nodeId);
            if (!node) return;

            const upstreamIds = getUpstreamNodeIds(dag, nodeId);
            const upstreamOutputs = upstreamIds.map((id) => nodeOutputs.get(id) ?? {});

            const pluginType = node.data.type as NodeType;
            const pluginVersion = getPluginVersion(pluginType);
            await NodeLog.updateOne(
              { executionId: execId, nodeId },
              {
                status: 'RUNNING',
                startedAt: new Date(),
                input: { upstream: upstreamOutputs },
                pluginType,
                pluginVersion,
              }
            );
            emit?.('node:status', { executionId, nodeId, status: 'RUNNING' });

            const start = Date.now();
            let result: { success: true; output: Record<string, unknown> } | { success: false; error: string };
            let caughtError: Error | undefined;
            try {
              result = await executePlugin(pluginType, {
                nodeId,
                config: (node.data.config ?? {}) as Record<string, unknown>,
                upstreamOutputs,
              });
            } catch (e) {
              caughtError = e instanceof Error ? e : new Error(String(e));
              result = { success: false, error: caughtError.message };
            }
            const durationMs = Date.now() - start;
            const errorStack = !result.success && caughtError?.stack;

            const status: ExecutionStatus = result.success ? 'SUCCESS' : 'FAILED';
            await NodeLog.updateOne(
              { executionId: execId, nodeId },
              {
                status,
                pluginType,
                pluginVersion,
                ...(result.success ? { output: result.output } : { error: result.error, errorStack }),
                finishedAt: new Date(),
                durationMs,
              }
            );
            emit?.('node:status', { executionId, nodeId, status, output: result.success ? result.output : undefined, error: result.success ? undefined : result.error });

            if (result.success) nodeOutputs.set(nodeId, result.output);
          })
        );
      }

      const anyFailed = await NodeLog.exists({ executionId: execId, status: 'FAILED' });
      const finalStatus: ExecutionStatus = anyFailed ? 'FAILED' : 'SUCCESS';
      await Execution.updateOne(
        { _id: execId },
        { status: finalStatus, finishedAt: new Date() }
      );
      emit?.('execution:status', { executionId, status: finalStatus });

      return { executionId, status: finalStatus };
    },
    { connection: redis, concurrency: 5 }
  );

  worker.on('failed', (job, err) => {
    logger.error({ jobId: job?.id, err }, 'Execution job failed');
    if (job?.data?.executionId) {
      Execution.updateOne(
        { _id: job.data.executionId },
        { status: 'FAILED', finishedAt: new Date() }
      ).catch(() => {});
      emit?.('execution:status', { executionId: job.data.executionId, status: 'FAILED', error: err.message });
    }
  });

  return worker;
}
