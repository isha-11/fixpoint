export default function Alert() {
  return (
    <main className="p-8">
      <div className="rounded-lg border border-gray-200 bg-blue-50 p-4">
        <h1 className="font-semibold text-blue-900">Heads up</h1>
        <p className="mt-1 text-sm text-slate-600">Your trial ends in 3 days.</p>
        <button type="button" className="mt-3 rounded-md bg-blue-600 px-3 py-2 text-white hover:bg-blue-700">
          Upgrade
        </button>
      </div>
    </main>
  );
}
