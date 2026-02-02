'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { listWorkflows, getApiErrorMessage } from '@/lib/api';
import type { Workflow } from '@/lib/api';

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<Workflow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    listWorkflows()
      .then(setWorkflows)
      .catch((e) => setError(getApiErrorMessage(e)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <div className="p-8">Loading...</div>;
  if (error) {
    return (
      <div className="p-8">
        <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-800">
          <p className="font-medium">Request failed</p>
          <p className="mt-2 text-sm">{error}</p>
          <p className="mt-3 text-xs text-red-600">
            Make sure the backend is running: <code className="rounded bg-red-100 px-1">cd backend && npm run dev</code>.
            If using Docker, run <code className="rounded bg-red-100 px-1">docker-compose up -d mongodb redis</code> first.
          </p>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setLoading(true);
              listWorkflows()
                .then(setWorkflows)
                .catch((e) => setError(getApiErrorMessage(e)))
                .finally(() => setLoading(false));
            }}
            className="mt-4 rounded bg-red-600 px-3 py-1.5 text-sm text-white hover:bg-red-700"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">Workflows</h1>
        <Link
          href="/workflows/new"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
        >
          New Workflow
        </Link>
      </div>
      <ul className="mt-6 space-y-2">
        {workflows.map((w) => (
          <li key={w._id}>
            <Link
              href={`/workflows/${w._id}`}
              className="block rounded-lg border border-gray-200 bg-white p-4 shadow-sm hover:border-indigo-300"
            >
              <span className="font-medium text-gray-900">{w.name}</span>
              {w.description && (
                <p className="mt-1 text-sm text-gray-500">{w.description}</p>
              )}
            </Link>
          </li>
        ))}
      </ul>
      {workflows.length === 0 && (
        <p className="mt-6 text-gray-500">No workflows yet. Create one to get started.</p>
      )}
    </main>
  );
}
