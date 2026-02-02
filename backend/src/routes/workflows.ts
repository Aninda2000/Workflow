import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { Workflow } from '../models/Workflow';
import { WorkflowVersion } from '../models/WorkflowVersion';
import { Execution } from '../models/Execution';
import { NodeLog } from '../models/NodeLog';
import { enqueueExecution } from '../queue/executionQueue';
import { logger } from '../utils/logger';

const router = Router();

// RBAC: Admin can view all workflows; User CRUD only own workflows
const getOwnerId = (req: Request) =>
  (req.headers['x-user-id'] as string) || (req.headers['x-owner-id'] as string) || 'default-user';
const getRole = (req: Request): 'admin' | 'user' =>
  ((req.headers['x-user-role'] as string)?.toLowerCase() === 'admin' ? 'admin' : 'user') as 'admin' | 'user';
const canAccessWorkflow = (req: Request, ownerId: string) =>
  getRole(req) === 'admin' || getOwnerId(req) === ownerId;

const createWorkflowSchema = z.object({
  name: z.string().min(1).max(200),
  description: z.string().max(2000).optional(),
});

router.post('/workflows', async (req: Request, res: Response) => {
  try {
    const parsed = createWorkflowSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
    }
    const ownerId = getOwnerId(req);
    const workflow = await Workflow.create({ ...parsed.data, ownerId });
    return res.status(201).json(workflow);
  } catch (e) {
    logger.error(e, 'Create workflow failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/workflows', async (req: Request, res: Response) => {
  try {
    const filter = getRole(req) === 'admin' ? {} : { ownerId: getOwnerId(req) };
    const list = await Workflow.find(filter).sort({ updatedAt: -1 }).lean();
    return res.json(list);
  } catch (e) {
    logger.error(e, 'List workflows failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/workflows/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const workflow = await Workflow.findById(id).lean();
    if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Workflow not found' });
    return res.json(workflow);
  } catch (e) {
    logger.error(e, 'Get workflow failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/workflows/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const workflow = await Workflow.findById(id);
    if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Workflow not found' });
    if (getRole(req) === 'user' && workflow.ownerId !== getOwnerId(req)) return res.status(403).json({ error: 'Forbidden' });
    const body = z.object({ name: z.string().min(1).max(200).optional(), description: z.string().max(2000).optional() }).safeParse(req.body);
    if (!body.success) return res.status(400).json({ error: 'Validation failed', details: body.error.flatten() });
    const updated = await Workflow.findByIdAndUpdate(id, { $set: body.data }, { new: true }).lean();
    return res.json(updated);
  } catch (e) {
    logger.error(e, 'Update workflow failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Admin: list plugin types (RBAC: admin only for "Manage plugins")
router.get('/admin/plugins', async (req: Request, res: Response) => {
  try {
    if (getRole(req) !== 'admin') return res.status(403).json({ error: 'Forbidden: admin only' });
    const pluginTypes = [
      { type: 'TEXT_TRANSFORM', description: 'Caesar cipher, reverse, SHA-256 checksum' },
      { type: 'API_PROXY', description: 'Proxy external API URLs, headers, cache toggle' },
      { type: 'DATA_AGGREGATOR', description: 'Aggregate upstream outputs into summary map' },
      { type: 'DELAY', description: 'Blocking or non-blocking delay' },
      { type: 'CONDITIONAL', description: 'IF-else branching' },
    ];
    return res.json(pluginTypes);
  } catch (e) {
    logger.error(e, 'List plugins failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.delete('/workflows/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const workflow = await Workflow.findById(id);
    if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Workflow not found' });
    if (getRole(req) === 'user' && workflow.ownerId !== getOwnerId(req)) return res.status(403).json({ error: 'Forbidden' });
    await Workflow.findByIdAndDelete(id);
    return res.status(204).send();
  } catch (e) {
    logger.error(e, 'Delete workflow failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Versions
const createVersionSchema = z.object({
  dag: z.object({
    nodes: z.array(z.any()),
    edges: z.array(z.any()),
  }),
});

router.post('/workflows/:workflowId/versions', async (req: Request, res: Response) => {
  try {
    const { workflowId } = req.params;
    const ownerId = getOwnerId(req);
    const workflow = await Workflow.findOne({ _id: workflowId, ownerId });
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });
    const parsed = createVersionSchema.safeParse(req.body);
    if (!parsed.success) return res.status(400).json({ error: 'Validation failed', details: parsed.error.flatten() });
    const nextVersion = await WorkflowVersion.countDocuments({ workflowId }) + 1;
    const version = await WorkflowVersion.create({
      workflowId,
      version: nextVersion,
      dag: parsed.data.dag,
    });
    return res.status(201).json(version);
  } catch (e) {
    logger.error(e, 'Create version failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/workflows/:workflowId/versions', async (req: Request, res: Response) => {
  try {
    const { workflowId } = req.params;
    const ownerId = getOwnerId(req);
    const workflow = await Workflow.findOne({ _id: workflowId, ownerId });
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });
    const list = await WorkflowVersion.find({ workflowId }).sort({ version: -1 }).lean();
    return res.json(list);
  } catch (e) {
    logger.error(e, 'List versions failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/workflows/:workflowId/versions/:versionId', async (req: Request, res: Response) => {
  try {
    const { workflowId, versionId } = req.params;
    const ownerId = getOwnerId(req);
    const workflow = await Workflow.findOne({ _id: workflowId, ownerId });
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });
    const version = await WorkflowVersion.findOne({ _id: versionId, workflowId }).lean();
    if (!version) return res.status(404).json({ error: 'Version not found' });
    return res.json(version);
  } catch (e) {
    logger.error(e, 'Get version failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

// Executions
router.post('/workflows/:workflowId/versions/:versionId/execute', async (req: Request, res: Response) => {
  try {
    const { workflowId, versionId } = req.params;
    const ownerId = getOwnerId(req);
    const workflow = await Workflow.findOne({ _id: workflowId, ownerId });
    if (!workflow) return res.status(404).json({ error: 'Workflow not found' });
    const version = await WorkflowVersion.findOne({ _id: versionId, workflowId });
    if (!version) return res.status(404).json({ error: 'Version not found' });
    const execution = await Execution.create({
      workflowId,
      versionId,
      version: version.version,
      status: 'PENDING',
      triggeredBy: ownerId,
    });
    await enqueueExecution({
      executionId: execution._id.toString(),
      versionId: version._id.toString(),
      workflowId: workflow._id.toString(),
    });
    return res.status(202).json(execution);
  } catch (e) {
    logger.error(e, 'Start execution failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/workflows/:workflowId/executions', async (req: Request, res: Response) => {
  try {
    const { workflowId } = req.params;
    const workflow = await Workflow.findById(workflowId).lean();
    if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Workflow not found' });
    const list = await Execution.find({ workflowId }).sort({ createdAt: -1 }).limit(100).lean();
    return res.json(list);
  } catch (e) {
    logger.error(e, 'List executions failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/executions/:id', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const execution = await Execution.findById(id).lean();
    if (!execution) return res.status(404).json({ error: 'Execution not found' });
    const workflow = await Workflow.findById(execution.workflowId);
    if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Execution not found' });
    return res.json(execution);
  } catch (e) {
    logger.error(e, 'Get execution failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.get('/executions/:id/logs', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const execution = await Execution.findById(id);
    if (!execution) return res.status(404).json({ error: 'Execution not found' });
    const workflow = await Workflow.findById(execution.workflowId);
    if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Execution not found' });
    const logs = await NodeLog.find({ executionId: id }).sort({ createdAt: 1 }).lean();
    return res.json(logs);
  } catch (e) {
    logger.error(e, 'Get execution logs failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

async function streamExecutionLogs(req: Request, res: Response, id: string) {
  const execution = await Execution.findById(id);
  if (!execution) return res.status(404).json({ error: 'Execution not found' });
  const workflow = await Workflow.findById(execution.workflowId);
  if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Execution not found' });
  res.setHeader('Content-Type', 'application/x-ndjson');
  res.setHeader('Cache-Control', 'no-cache');
  res.flushHeaders?.();
  const resWithFlush = res as Response & { flush?: () => void };
  const cursor = NodeLog.find({ executionId: id }).sort({ createdAt: 1 }).cursor();
  for await (const doc of cursor) {
    res.write(JSON.stringify(doc) + '\n');
    if (typeof resWithFlush.flush === 'function') resWithFlush.flush();
  }
  res.end();
}

router.get('/executions/:id/logs/stream', async (req: Request, res: Response) => {
  try {
    await streamExecutionLogs(req, res, req.params.id);
  } catch (e) {
    logger.error(e, 'Stream execution logs failed');
    if (!res.headersSent) res.status(500).json({ error: 'Internal server error' });
  }
});

// Alias for NDJSON streaming endpoint per requirement: /runs/:id/logs/stream
router.get('/runs/:id/logs/stream', async (req: Request, res: Response) => {
  try {
    await streamExecutionLogs(req, res, req.params.id);
  } catch (e) {
    logger.error(e, 'Stream run logs failed');
    if (!res.headersSent) res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/executions/:id/pause', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const execution = await Execution.findById(id);
    if (!execution) return res.status(404).json({ error: 'Execution not found' });
    const workflow = await Workflow.findById(execution.workflowId);
    if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Execution not found' });
    if (execution.status !== 'PENDING' && execution.status !== 'RUNNING') {
      return res.status(400).json({ error: 'Execution cannot be paused' });
    }
    await Execution.updateOne({ _id: id }, { status: 'PAUSED' });
    const updated = await Execution.findById(id).lean();
    return res.json(updated);
  } catch (e) {
    logger.error(e, 'Pause execution failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/executions/:id/resume', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const execution = await Execution.findById(id);
    if (!execution) return res.status(404).json({ error: 'Execution not found' });
    const workflow = await Workflow.findById(execution.workflowId);
    if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Execution not found' });
    if (execution.status !== 'PAUSED') {
      return res.status(400).json({ error: 'Execution can only be resumed when paused' });
    }
    await Execution.updateOne({ _id: id }, { status: 'RUNNING' });
    await enqueueExecution({
      executionId: execution._id.toString(),
      versionId: execution.versionId.toString(),
      workflowId: execution.workflowId.toString(),
      resume: true,
    });
    const updated = await Execution.findById(id).lean();
    return res.json(updated);
  } catch (e) {
    logger.error(e, 'Resume execution failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

router.patch('/executions/:id/cancel', async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const execution = await Execution.findById(id);
    if (!execution) return res.status(404).json({ error: 'Execution not found' });
    const workflow = await Workflow.findById(execution.workflowId);
    if (!workflow || !canAccessWorkflow(req, workflow.ownerId)) return res.status(404).json({ error: 'Execution not found' });
    if (execution.status !== 'PENDING' && execution.status !== 'RUNNING') {
      return res.status(400).json({ error: 'Execution cannot be cancelled' });
    }
    await Execution.updateOne({ _id: id }, { status: 'CANCELLED', finishedAt: new Date() });
    const updated = await Execution.findById(id).lean();
    return res.json(updated);
  } catch (e) {
    logger.error(e, 'Cancel execution failed');
    return res.status(500).json({ error: 'Internal server error' });
  }
});

export default router;
