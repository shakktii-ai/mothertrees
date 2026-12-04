'use client';

export default function GlobalError({ error, reset }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-[#f7faf7] px-4 text-slate-900">
        <div className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Connection / App Error</h2>
          <p className="text-xs text-slate-600">
            {error?.message || 'Please reload the app or open Offline Sync.'}
          </p>
          <div className="flex gap-2 justify-center">
            <button
              type="button"
              onClick={() => reset()}
              className="rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white"
            >
              Retry
            </button>
            <a
              href="/sync"
              className="rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800"
            >
              Offline Queue
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
