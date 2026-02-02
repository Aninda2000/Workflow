import { create } from 'zustand';
import type { Workflow, WorkflowVersion, Execution, NodeLog, ExecutionStatus } from '@/lib/api';

type WorkflowState = {
  workflows: Workflow[];
  currentWorkflow: Workflow | null;
  versions: WorkflowVersion[];
  currentVersion: WorkflowVersion | null;
  executions: Execution[];
  currentExecution: Execution | null;
  nodeLogs: NodeLog[];
  setWorkflows: (w: Workflow[]) => void;
  setCurrentWorkflow: (w: Workflow | null) => void;
  setVersions: (v: WorkflowVersion[]) => void;
  setCurrentVersion: (v: WorkflowVersion | null) => void;
  setExecutions: (e: Execution[]) => void;
  setCurrentExecution: (e: Execution | null) => void;
  setNodeLogs: (l: NodeLog[]) => void;
  updateExecutionStatus: (executionId: string, status: string) => void;
  updateNodeLog: (executionId: string, nodeId: string, status: string, output?: unknown, error?: string) => void;
};

export const useWorkflowStore = create<WorkflowState>((set) => ({
  workflows: [],
  currentWorkflow: null,
  versions: [],
  currentVersion: null,
  executions: [],
  currentExecution: null,
  nodeLogs: [],
  setWorkflows: (workflows) => set({ workflows }),
  setCurrentWorkflow: (currentWorkflow) => set({ currentWorkflow }),
  setVersions: (versions) => set({ versions }),
  setCurrentVersion: (currentVersion) => set({ currentVersion }),
  setExecutions: (executions) => set({ executions }),
  setCurrentExecution: (currentExecution) => set({ currentExecution }),
  setNodeLogs: (nodeLogs) => set({ nodeLogs }),
  updateExecutionStatus: (executionId, status) =>
    set((state) => ({
      currentExecution:
        state.currentExecution?._id === executionId
          ? { ...state.currentExecution, status: status as ExecutionStatus }
          : state.currentExecution,
      executions: state.executions.map((e) =>
        e._id === executionId ? { ...e, status: status as ExecutionStatus } : e
      ),
    })),
  updateNodeLog: (executionId, nodeId, status, output, error) =>
    set((state) => {
      if (state.currentExecution?._id !== executionId) return state;
      const existing = state.nodeLogs.find((l) => l.nodeId === nodeId);
      const updated: NodeLog = existing
        ? { ...existing, status: status as ExecutionStatus, ...(output !== undefined && output !== null && { output: output as Record<string, unknown> }), ...(error !== undefined && { error }) }
        : {
            _id: '',
            executionId,
            nodeId,
            status: status as ExecutionStatus,
            ...(output != null && { output: output as Record<string, unknown> }),
            ...(error != null && { error }),
            retryCount: 0,
            createdAt: '',
            updatedAt: '',
          };
      const logs = existing
        ? state.nodeLogs.map((l) => (l.nodeId === nodeId ? updated : l))
        : [...state.nodeLogs, updated];
      return { nodeLogs: logs };
    }),
}));
