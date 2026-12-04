'use client';

import { useEffect, useState } from 'react';
import { CloudUpload, RefreshCw, Trash2, CheckCircle2, AlertCircle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import {
  getOfflineQueue,
  removeOfflineQueueItem,
  syncOfflineQueue,
} from '@/lib/offlineQueue';

export default function OfflineSyncPage() {
  const [items, setItems] = useState([]);
  const [syncing, setSyncing] = useState(false);
  const [summary, setSummary] = useState('');

  const load = async () => {
    try {
      const q = await getOfflineQueue();
      setItems(q);
    } catch {
      setItems([]);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSyncAll = async () => {
    setSyncing(true);
    setSummary('');
    try {
      const res = await syncOfflineQueue();
      setSummary(`Synced ${res.syncedCount} items. Failed: ${res.errorCount}.`);
      await load();
    } finally {
      setSyncing(false);
    }
  };

  const handleRemove = async (localId) => {
    await removeOfflineQueueItem(localId);
    await load();
  };

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Offline Queue & Sync Diagnostics</h1>
          <p className="text-sm text-slate-500">
            Field drafts saved in IndexedDB while offline. Sync automatically or retry failed uploads.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={load} className="btn-secondary">
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
          <button type="button" onClick={handleSyncAll} disabled={syncing} className="btn-primary">
            <CloudUpload className="h-4 w-4" />
            {syncing ? 'Syncing...' : 'Sync All Pending'}
          </button>
        </div>
      </div>

      {summary && (
        <div className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm font-medium text-forest-900">
          {summary}
        </div>
      )}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="card text-sm text-slate-500">
            Offline queue is empty. All field records are synced.
          </div>
        ) : (
          items.map((item) => (
            <div
              key={item.localId}
              className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-bold text-slate-800">
                    {item.type}
                  </span>
                  <span className="font-mono text-xs text-slate-600">{item.localId}</span>
                  {item.status === 'SYNCED' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-semibold text-emerald-800">
                      <CheckCircle2 className="h-3 w-3" /> Synced {item.serverCode}
                    </span>
                  ) : item.status === 'ERROR' ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-100 px-2 py-0.5 text-xs font-semibold text-red-800">
                      <AlertCircle className="h-3 w-3" /> Error
                    </span>
                  ) : (
                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-800">
                      Pending Upload
                    </span>
                  )}
                </div>
                <div className="text-xs text-slate-500">
                  Created: {new Date(item.createdAt).toLocaleString()}
                </div>
                {item.errorMessage && (
                  <div className="text-xs font-medium text-red-700">{item.errorMessage}</div>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleRemove(item.localId)}
                className="btn-secondary text-red-600"
              >
                <Trash2 className="h-4 w-4" /> Remove
              </button>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
