import axios from 'axios';

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000/api/v1';

export const api = axios.create({
  baseURL: API_BASE,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

api.interceptors.request.use((config) => {
  config.headers['x-owner-id'] = 'default-user';
  return config;
});

/** Extract a user-friendly error message from axios error */
export function getApiErrorMessage(err: unknown): string {
  if (axios.isAxiosError(err)) {
    if (err.code === 'ECONNREFUSED' || err.message === 'Network Error') {
      return `Cannot reach API at ${API_BASE}. Is the backend running? Start it with: cd backend && npm run dev`;
    }
    const msg = err.response?.data?.error ?? err.response?.data?.message ?? err.message;
    const status = err.response?.status;
    return status ? `${msg} (${status})` : String(msg);
  }
  return err instanceof Error ? err.message : String(err);
}

export type Workflow = {
  _id: string;
  name: string;
  description?: string;
  ownerId: string;
  createdAt: string;
  updatedAt: string;
};

export type WorkflowVersion = {
  _id: string;
  workflowId: string;
  version: number;
  dag: { nodes: unknown[]; edges: unknown[] };
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ExecutionStatus = 'PENDING' | 'RUNNING' | 'SUCCESS' | 'FAILED' | 'PAUSED' | 'CANCELLED';

export type Execution = {
  _id: string;
  workflowId: string;
  versionId: string;
  version: number;
  status: ExecutionStatus;
  triggeredBy?: string;
  startedAt?: string;
  finishedAt?: string;
  createdAt: string;
  updatedAt: string;
};

export type NodeLog = {
  _id: string;
  executionId: string;
  nodeId: string;
  status: ExecutionStatus;
  input?: Record<string, unknown>;
  output?: Record<string, unknown>;
  error?: string;
  startedAt?: string;
  finishedAt?: string;
  durationMs?: number;
  retryCount: number;
  createdAt: string;
  updatedAt: string;
};

export async function listWorkflows(): Promise<Workflow[]> {
  const { data } = await api.get<Workflow[]>('/workflows');
  return data;
}

export async function getWorkflow(id: string): Promise<Workflow> {
  const { data } = await api.get<Workflow>(`/workflows/${id}`);
  return data;
}

export async function createWorkflow(body: { name: string; description?: string }): Promise<Workflow> {
  const { data } = await api.post<Workflow>('/workflows', body);
  return data;
}

export async function updateWorkflow(id: string, body: { name?: string; description?: string }): Promise<Workflow> {
  const { data } = await api.patch<Workflow>(`/workflows/${id}`, body);
  return data;
}

export async function deleteWorkflow(id: string): Promise<void> {
  await api.delete(`/workflows/${id}`);
}

export async function listVersions(workflowId: string): Promise<WorkflowVersion[]> {
  const { data } = await api.get<WorkflowVersion[]>(`/workflows/${workflowId}/versions`);
  return data;
}

export async function getVersion(workflowId: string, versionId: string): Promise<WorkflowVersion> {
  const { data } = await api.get<WorkflowVersion>(`/workflows/${workflowId}/versions/${versionId}`);
  return data;
}

export async function createVersion(workflowId: string, dag: { nodes: unknown[]; edges: unknown[] }): Promise<WorkflowVersion> {
  const { data } = await api.post<WorkflowVersion>(`/workflows/${workflowId}/versions`, { dag });
  return data;
}

export async function startExecution(workflowId: string, versionId: string): Promise<Execution> {
  const { data } = await api.post<Execution>(`/workflows/${workflowId}/versions/${versionId}/execute`);
  return data;
}

export async function listExecutions(workflowId: string): Promise<Execution[]> {
  const { data } = await api.get<Execution[]>(`/workflows/${workflowId}/executions`);
  return data;
}

export async function getExecution(id: string): Promise<Execution> {
  const { data } = await api.get<Execution>(`/executions/${id}`);
  return data;
}

export async function getExecutionLogs(id: string): Promise<NodeLog[]> {
  const { data } = await api.get<NodeLog[]>(`/executions/${id}/logs`);
  return data;
}

export async function cancelExecution(id: string): Promise<Execution> {
  const { data } = await api.patch<Execution>(`/executions/${id}/cancel`);
  return data;
}

export async function pauseExecution(id: string): Promise<Execution> {
  const { data } = await api.patch<Execution>(`/executions/${id}/pause`);
  return data;
}

export async function resumeExecution(id: string): Promise<Execution> {
  const { data } = await api.patch<Execution>(`/executions/${id}/resume`);
  return data;
}

export function logsStreamUrl(executionId: string): string {
  return `${API_BASE.replace('/api/v1', '')}/api/v1/executions/${executionId}/logs/stream`;
}

export function runsStreamUrl(runId: string): string {
  return `${API_BASE.replace('/api/v1', '')}/api/v1/runs/${runId}/logs/stream`;
}
