'use client';

import { AlertTriangle, RefreshCw, CloudUpload, Home } from 'lucide-react';

export default function AppError({ error, reset }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f7faf7] px-4 py-10">
      <div className="card max-w-md space-y-4 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
          <AlertTriangle className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-bold text-slate-900">
          Page could not load (Offline / Connection Issue)
        </h2>
        <p className="text-xs text-slate-600">
          {error?.message || 'Check your internet connection or use offline field capture.'}
        </p>
        <div className="flex flex-col gap-2">
          <button
            type="button"
            onClick={() => {
              if (typeof window !== 'undefined') window.location.reload();
              else reset();
            }}
            className="btn-primary w-full"
          >
            <RefreshCw className="h-4 w-4" /> Retry Page
          </button>
          <a href="/trees/capture" className="btn-secondary w-full">
            Tag Mother Tree (Offline)
          </a>
          <a href="/sync" className="btn-secondary w-full">
            <CloudUpload className="h-4 w-4" /> Open Offline Queue
          </a>
          <a href="/" className="btn-secondary w-full">
            <Home className="h-4 w-4" /> Go to Dashboard
          </a>
        </div>
      </div>
    </div>
  );
}
