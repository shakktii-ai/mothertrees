'use client';

import Link from 'next/link';
import { WifiOff, Camera, CloudUpload, Home } from 'lucide-react';

export default function OfflineFallbackPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7faf7] px-4 py-10">
      <div className="card max-w-md space-y-5 text-center">
        <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-amber-100 text-amber-700">
          <WifiOff className="h-7 w-7" />
        </div>
        <div className="space-y-1.5">
          <h1 className="text-xl font-bold text-slate-900">You are currently offline</h1>
          <p className="text-sm text-slate-600">
            This page has not been cached yet. You can still capture Mother Tree field drafts or inspect your queued records offline.
          </p>
        </div>
        <div className="flex flex-col gap-2.5">
          <Link href="/trees/capture" className="btn-primary w-full">
            <Camera className="h-4 w-4" /> Tag Mother Tree (Offline Draft)
          </Link>
          <Link href="/sync" className="btn-secondary w-full">
            <CloudUpload className="h-4 w-4" /> Open Offline Sync Queue
          </Link>
          <Link href="/" className="btn-secondary w-full">
            <Home className="h-4 w-4" /> Try Dashboard Again
          </Link>
        </div>
      </div>
    </div>
  );
}
