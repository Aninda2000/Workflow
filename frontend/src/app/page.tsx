import Link from 'next/link';

export default function Home() {
  return (
    <main className="min-h-screen bg-gray-50 p-8">
      <h1 className="text-3xl font-bold text-gray-900">Workflow Orchestration Platform</h1>
      <p className="mt-2 text-gray-600">DAG-based workflow builder and executor</p>
      <nav className="mt-8 flex gap-4">
        <Link
          href="/workflows"
          className="rounded-lg bg-indigo-600 px-4 py-2 text-white hover:bg-indigo-700"
        >
          Workflows
        </Link>
      </nav>
    </main>
  );
}
