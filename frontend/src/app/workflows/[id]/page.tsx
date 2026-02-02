'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  getWorkflow,
  listVersions,
  listExecutions,
  getVersion,
  createVersion,
  startExecution,
  deleteWorkflow,
} from '@/lib/api';
import type { Workflow, WorkflowVersion, Execution } from '@/lib/api';
import { WorkflowBuilder } from '@/components/WorkflowBuilder';
import { useWorkflowStore } from '@/store/workflowStore';

export default function WorkflowDetailPage() {
  const params = useParams();
  const router = useRouter();
  const id = params.id as string;
  const [workflow, setWorkflow] = useState<Workflow | null>(null);
  const [versions, setVersions] = useState<WorkflowVersion[]>([]);
  const [executions, setExecutions] = useState<Execution[]>([]);
  const [currentVersion, setCurrentVersion] = useState<WorkflowVersion | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const store = useWorkflowStore();

  useEffect(() => {
    if (!id) return;
    getWorkflow(id)
      .then(setWorkflow)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [id]);

  useEffect(() => {
    if (!id) return;
    listVersions(id).then(setVersions).catch(() => {});
    listExecutions(id).then(setExecutions).catch(() => {});
  }, [id]);

  useEffect(() => {
    if (!id || versions.length === 0) return;
    const latest = versions[0];
    if (!currentVersion || !versions.find((v) => v._id === currentVersion._id)) {
      getVersion(id, latest._id).then(setCurrentVersion).catch(() => {});
    }
  }, [id, versions, currentVersion?._id]);

  const handleSaveVersion = async (dag: { nodes: unknown[]; edges: unknown[] }) => {
    if (!id) return;
    try {
      const v = await createVersion(id, dag);
      setVersions((prev) => [v, ...prev]);
      setCurrentVersion(v);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Save failed');
    }
  };

  const handleRun = async () => {
    if (!id || !currentVersion) return;
    try {
      const exec = await startExecution(id, currentVersion._id);
      setExecutions((prev) => [exec, ...prev]);
      router.push(`/workflows/${id}/executions/${exec._id}`);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Run failed');
    }
  };

  const handleDelete = async () => {
    if (!id || !confirm('Delete this workflow?')) return;
    try {
      await deleteWorkflow(id);
      router.push('/workflows');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Delete failed');
    }
  };

  if (loading) return <div className="p-8">Loading...</div>;
  if (error) return <div className="p-8 text-red-600">Error: {error}</div>;
  if (!workflow) return <div className="p-8">Workflow not found</div>;

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="mb-6 flex items-center justify-between">
        <div>
          <Link href="/workflows" className="text-sm text-indigo-600 hover:underline">
            ← Workflows
          </Link>
          <h1 className="mt-2 text-2xl font-bold text-gray-900">{workflow.name}</h1>
          {workflow.description && (
            <p className="mt-1 text-gray-600">{workflow.description}</p>
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={handleRun}
            disabled={!currentVersion}
            className="rounded-lg bg-green-600 px-4 py-2 text-white hover:bg-green-700 disabled:opacity-50"
          >
            Run
          </button>
          <button
            type="button"
            onClick={handleDelete}
            className="rounded-lg border border-red-300 px-4 py-2 text-red-700 hover:bg-red-50"
          >
            Delete
          </button>
        </div>
      </div>

      <div className="mb-4 rounded border border-gray-200 bg-white p-4 shadow">
        <h2 className="text-lg font-semibold text-gray-800">Workflow versioning</h2>
        <p className="mt-1 text-sm text-gray-500">
          Current: {currentVersion ? `v${currentVersion.version}` : 'None — add nodes and Save version.'}
        </p>
        {versions.length > 0 && (
          <ul className="mt-3 space-y-1">
            {versions.map((v) => (
              <li key={v._id} className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => getVersion(id, v._id).then(setCurrentVersion).catch(() => {})}
                  className={`rounded px-2 py-1 text-sm ${currentVersion?._id === v._id ? 'bg-indigo-100 font-medium text-indigo-800' : 'bg-gray-100 text-gray-700 hover:bg-gray-200'}`}
                >
                  v{v.version}
                </button>
                <span className="text-xs text-gray-500">
                  {new Date(v.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="relative">
        <WorkflowBuilder
          workflowId={id}
          version={currentVersion}
          onSave={handleSaveVersion}
          readOnly={false}
        />
      </div>

      <div className="mt-8">
        <h2 className="text-lg font-semibold text-gray-800">Recent executions</h2>
        <ul className="mt-2 space-y-2">
          {executions.slice(0, 10).map((e) => (
            <li key={e._id}>
              <Link
                href={`/workflows/${id}/executions/${e._id}`}
                className="block rounded border border-gray-200 bg-white px-4 py-2 text-sm hover:border-indigo-300"
              >
                <span className="font-medium">{e.status}</span>
                <span className="ml-2 text-gray-500">
                  {e.startedAt ? new Date(e.startedAt).toLocaleString() : new Date(e.createdAt).toLocaleString()}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {executions.length === 0 && (
          <p className="mt-2 text-sm text-gray-500">No executions yet. Click Run to execute the current version.</p>
        )}
      </div>
    </main>
  );
}
