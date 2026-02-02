'use client';

import { useEffect, useState, useRef } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { createSocket } from '@/lib/socket';
import {
  getExecution,
  getExecutionLogs,
  cancelExecution,
  pauseExecution,
  resumeExecution,
  getWorkflow,
  getVersion,
  logsStreamUrl,
} from '@/lib/api';
import type { Execution, NodeLog, Workflow, WorkflowVersion } from '@/lib/api';
import { useWorkflowStore } from '@/store/workflowStore';
import { ExecutionDagViewer } from '@/components/ExecutionDagViewer';

export default function ExecutionDetailPage() {
  const params = useParams();
  const workflowId = params.id as string;
  const executionId = params.executionId as string;
  const [execution, setExecution] = useState<Execution | null>(null);
  const [logs, setLogs] = useState<NodeLog[]>([]);
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [version, setVersion] = useState<WorkflowVersion | null>(null);
  const [loading, setLoading] = useState(true);
  const [streamLogs, setStreamLogs] = useState<string[]>([]);
  const [streaming, setStreaming] = useState(false);
  const socketRef = useRef<ReturnType<typeof createSocket> | null>(null);
  const store = useWorkflowStore();

  useEffect(() => {
    getExecution(executionId)
      .then((e) => {
        setExecution(e);
        if (e.workflowId) getWorkflow(e.workflowId).then(setWorkflow).catch(() => {});
        if (e.versionId) getVersion(e.workflowId, e.versionId).then(setVersion).catch(() => {});
      })
      .catch(() => setExecution(null))
      .finally(() => setLoading(false));
  }, [executionId]);

  useEffect(() => {
    getExecutionLogs(executionId).then(setLogs).catch(() => {});
  }, [executionId]);

  // Subscribe to real-time updates only after socket is connected (avoids missing early events)
  useEffect(() => {
    const socket = createSocket();
    socketRef.current = socket;

    const subscribe = () => {
      socket.emit('subscribe:execution', executionId);
    };

    if (socket.connected) {
      subscribe();
    } else {
      socket.on('connect', subscribe);
    }

    socket.on('execution:status', (data: { executionId: string; status: string }) => {
      if (data.executionId !== executionId) return;
      store.updateExecutionStatus(data.executionId, data.status);
      setExecution((prev) => (prev ? { ...prev, status: data.status as Execution['status'] } : null));
      if (data.status === 'SUCCESS' || data.status === 'FAILED') {
        getExecutionLogs(executionId).then(setLogs);
      }
    });
    socket.on('node:status', (data: { executionId: string; nodeId: string; status: string; output?: unknown; error?: string }) => {
      if (data.executionId !== executionId) return;
      store.updateNodeLog(data.executionId, data.nodeId, data.status, data.output, data.error);
      setLogs((prev) => {
        const idx = prev.findIndex((l) => l.nodeId === data.nodeId);
        const entry: Partial<NodeLog> = { nodeId: data.nodeId, status: data.status as NodeLog['status'], output: data.output as NodeLog['output'], error: data.error };
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = { ...next[idx], ...entry };
          return next;
        }
        return [...prev, { _id: '', executionId, nodeId: data.nodeId, status: data.status as NodeLog['status'], retryCount: 0, createdAt: '', updatedAt: '', ...entry } as NodeLog];
      });
    });

    return () => {
      socket.off('connect', subscribe);
      socket.off('execution:status');
      socket.off('node:status');
      socket.disconnect();
      socketRef.current = null;
    };
  }, [executionId, store]);

  // Polling fallback when execution is PENDING or RUNNING (ensures updates even if WebSocket lags)
  useEffect(() => {
    if (!execution || (execution.status !== 'PENDING' && execution.status !== 'RUNNING')) return;
    const interval = setInterval(() => {
      getExecution(executionId)
        .then((e) => {
          setExecution(e);
          if (e.status === 'SUCCESS' || e.status === 'FAILED') {
            getExecutionLogs(executionId).then(setLogs);
          }
        })
        .catch(() => {});
      getExecutionLogs(executionId).then(setLogs).catch(() => {});
    }, 2000);
    return () => clearInterval(interval);
  }, [executionId, execution?.status]);

  const handleCancel = async () => {
    try {
      const e = await cancelExecution(executionId);
      setExecution(e);
    } catch (err) {
      console.error(err);
    }
  };

  const handlePause = async () => {
    try {
      const e = await pauseExecution(executionId);
      setExecution(e);
    } catch (err) {
      console.error(err);
    }
  };

  const handleResume = async () => {
    try {
      const e = await resumeExecution(executionId);
      setExecution(e);
    } catch (err) {
      console.error(err);
    }
  };

  const handleViewStream = async () => {
    setStreaming(true);
    setStreamLogs([]);
    try {
      const url = logsStreamUrl(executionId);
      const res = await fetch(url, { credentials: 'include' });
      if (!res.body) return;
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = '';
      const lines: string[] = [];
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n');
        buffer = parts.pop() ?? '';
        for (const line of parts) {
          if (line.trim()) {
            lines.push(line);
            setStreamLogs((prev) => [...prev, line]);
          }
        }
      }
      if (buffer.trim()) setStreamLogs((prev) => [...prev, buffer]);
    } finally {
      setStreaming(false);
    }
  };

  if (loading) return <div className="p-8">Loading...</div>;
  if (!execution) return <div className="p-8">Execution not found</div>;

  const status = String(execution.status ?? '').toUpperCase();
  const canPauseOrCancel = status === 'PENDING' || status === 'RUNNING';
  const canResume = status === 'PAUSED';

  const statusColor =
    status === 'SUCCESS'
      ? 'text-green-700 bg-green-100'
      : status === 'FAILED' || status === 'CANCELLED'
        ? 'text-red-700 bg-red-100'
        : status === 'RUNNING'
          ? 'text-blue-700 bg-blue-100'
          : status === 'PAUSED'
            ? 'text-amber-700 bg-amber-100'
            : 'text-gray-700 bg-gray-100';

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="mb-6">
        <Link href={`/workflows/${workflowId}`} className="text-sm text-indigo-600 hover:underline">
          ← Back to workflow
        </Link>
        <h1 className="mt-2 text-2xl font-bold text-gray-900">Execution</h1>
        <p className="mt-1 text-sm text-gray-500">
          {workflow?.name} · Version {version?.version ?? '-'}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2">
          <span className={`rounded px-2 py-1 text-sm font-medium ${statusColor}`}>
            {execution.status}
          </span>
          <button
            type="button"
            onClick={handlePause}
            disabled={!canPauseOrCancel}
            title={canPauseOrCancel ? 'Pause execution' : 'Only available when status is PENDING or RUNNING'}
            className="rounded border border-amber-300 px-3 py-1 text-sm text-amber-700 hover:bg-amber-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
          >
            Pause
          </button>
          <button
            type="button"
            onClick={handleCancel}
            disabled={!canPauseOrCancel}
            title={canPauseOrCancel ? 'Cancel execution' : 'Only available when status is PENDING or RUNNING'}
            className="rounded border border-red-300 px-3 py-1 text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleResume}
            disabled={!canResume}
            title={canResume ? 'Resume execution' : 'Only available when status is PAUSED'}
            className="rounded border border-green-300 px-3 py-1 text-sm text-green-700 hover:bg-green-50 disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-transparent"
          >
            Resume
          </button>
        </div>
      </div>

      {version && (
        <div className="mt-6 rounded border border-gray-200 bg-white p-4 shadow">
          <h2 className="text-lg font-semibold text-gray-800">Real-time DAG execution</h2>
          <p className="mt-1 text-sm text-gray-500">Node border: green = success, red = failed, blue = running, gray = pending</p>
          <div className="mt-2">
            <ExecutionDagViewer version={version} logs={logs} />
          </div>
        </div>
      )}

      <div className="mt-6 rounded border border-gray-200 bg-white p-4 shadow">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-gray-800">Node logs</h2>
          <button
            type="button"
            onClick={handleViewStream}
            disabled={streaming}
            className="rounded bg-indigo-600 px-3 py-1 text-sm text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {streaming ? 'Streaming…' : 'View NDJSON stream'}
          </button>
        </div>
        {streamLogs.length > 0 && (
          <div className="mt-2 rounded border border-gray-100 bg-gray-50 p-2 font-mono text-xs">
            <p className="mb-2 font-semibold text-gray-700">NDJSON stream (last {streamLogs.length} lines)</p>
            {streamLogs.slice(-50).map((line, i) => (
              <div key={i} className="break-all text-gray-600">
                {line}
              </div>
            ))}
          </div>
        )}
        <div className="mt-4 space-y-4">
          {logs.length === 0 && (
            <p className="text-sm text-gray-500">No logs yet. Execution may still be pending.</p>
          )}
          {logs.map((log) => (
            <div
              key={log.nodeId}
              className="rounded border border-gray-100 bg-gray-50 p-3 font-mono text-sm"
            >
              <div className="flex items-center justify-between">
                <span className="font-medium text-gray-900">{log.nodeId}</span>
                <span
                  className={`rounded px-2 py-0.5 text-xs ${
                    log.status === 'SUCCESS'
                      ? 'bg-green-100 text-green-800'
                      : log.status === 'FAILED'
                        ? 'bg-red-100 text-red-800'
                        : log.status === 'RUNNING'
                          ? 'bg-blue-100 text-blue-800'
                          : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {log.status}
                </span>
              </div>
              {log.durationMs != null && (
                <p className="mt-1 text-gray-500">Duration: {log.durationMs}ms</p>
              )}
              {log.error && <p className="mt-1 text-red-600">{log.error}</p>}
              {log.output && (
                <pre className="mt-2 overflow-auto rounded bg-white p-2 text-xs">
                  {JSON.stringify(log.output, null, 2)}
                </pre>
              )}
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
