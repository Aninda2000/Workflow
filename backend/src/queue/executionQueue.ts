import { Queue } from 'bullmq';
import { getRedisConnection } from './connection';
import { logger } from '../utils/logger';

const QUEUE_NAME = 'workflow-execution';

export interface ExecutionJobPayload {
  executionId: string;
  versionId: string;
  workflowId: string;
  /** When true, worker resumes from completed nodes (after pause) */
  resume?: boolean;
}

const redis = getRedisConnection();

export const executionQueue = new Queue<ExecutionJobPayload>(QUEUE_NAME, {
  connection: redis,
  defaultJobOptions: {
    attempts: 3,
    backoff: { type: 'exponential', delay: 1000 },
    removeOnComplete: { count: 500 },
    removeOnFail: { count: 500 },
  },
});

export async function enqueueExecution(payload: ExecutionJobPayload): Promise<string> {
  const jobId = payload.resume ? `${payload.executionId}-resume-${Date.now()}` : payload.executionId;
  const job = await executionQueue.add('execute', payload, { jobId });
  logger.info({ executionId: payload.executionId, jobId: job.id, resume: payload.resume }, 'Execution enqueued');
  return job.id!;
}
