'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import AppShell from '@/components/AppShell';
import { useLang } from '@/i18n/LanguageContext';

const LeafletMap = dynamic(
  () =>
    import('@/components/LeafletMap').catch(() => {
      return function OfflineMapFallback() {
        return (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 text-center text-sm text-slate-500">
            Map view unavailable offline.
          </div>
        );
      };
    }),
  { ssr: false }
);

export default function GeographyMapPage() {
  const { t } = useLang();
  const [boundaries, setBoundaries] = useState([]);
  const [trees, setTrees] = useState([]);
  const [dueTreeIds, setDueTreeIds] = useState(new Set());
  const [recentCollectedTreeIds, setRecentCollectedTreeIds] = useState(new Set());
  const [nurseries, setNurseries] = useState([]);
  const [layers, setLayers] = useState({
    boundaries: true,
    approved: true,
    awaiting: true,
    returnedRejected: true,
    dueForCollection: false,
    recentCollections: false,
    nurseries: true,
  });

  useEffect(() => {
    Promise.all([
      fetch('/api/boundaries').then((r) => r.json()).catch(() => ({})),
      fetch('/api/trees').then((r) => r.json()).catch(() => ({})),
      fetch('/api/nurseries').then((r) => r.json()).catch(() => ({})),
      fetch('/api/reminders').then((r) => r.json()).catch(() => ({})),
      fetch('/api/seeds/lots').then((r) => r.json()).catch(() => ({})),
    ])
      .then(([b, tr, n, rem, lots]) => {
        setBoundaries(b.boundaries || []);
        setTrees(tr.trees || []);
        setNurseries(n.nurseries || []);

        const dueSet = new Set(
          (rem.reminders || [])
            .filter((r) => r.state === 'DUE_NOW' || r.state === 'STARTING_SOON')
            .map((r) => String(r.treeId))
        );
        setDueTreeIds(dueSet);

        const cutoff60 = Date.now() - 60 * 86400000;
        const recentSet = new Set(
          (lots.lots || [])
            .filter((l) => new Date(l.collectionDate).getTime() >= cutoff60)
            .map((l) => String(l.treeId?._id || l.treeId))
        );
        setRecentCollectedTreeIds(recentSet);
      })
      .catch(() => {});
  }, []);

  const visibleTrees = trees.filter((tr) => {
    const idStr = String(tr._id);
    if (layers.dueForCollection && dueTreeIds.has(idStr)) return true;
    if (layers.recentCollections && recentCollectedTreeIds.has(idStr)) return true;
    if (tr.status === 'APPROVED') return layers.approved;
    if (tr.status === 'TAGGED' || tr.status === 'VERIFIED') return layers.awaiting;
    return layers.returnedRejected;
  });

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">{t.nav.map}</h1>
        <p className="text-sm text-slate-500">
          Maharashtra administrative boundaries, mother trees by status, due collections, recent lots, and nurseries.
        </p>
      </div>

      <div className="card flex flex-wrap gap-2.5">
        {[
          { key: 'boundaries', label: 'Administrative Boundaries', color: 'bg-forest-600' },
          { key: 'approved', label: 'Approved Plus Trees', color: 'bg-emerald-700' },
          { key: 'awaiting', label: 'Awaiting RFO / DCF', color: 'bg-sky-600' },
          { key: 'returnedRejected', label: 'Returned / Rejected', color: 'bg-red-600' },
          { key: 'dueForCollection', label: 'Due / Starting Soon', color: 'bg-amber-600' },
          { key: 'recentCollections', label: 'Recent Collections (60d)', color: 'bg-teal-600' },
          { key: 'nurseries', label: 'Nurseries', color: 'bg-amber-500' },
        ].map((l) => (
          <label
            key={l.key}
            className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-800"
          >
            <input
              type="checkbox"
              checked={layers[l.key]}
              onChange={(e) => setLayers({ ...layers, [l.key]: e.target.checked })}
              className="h-4 w-4 accent-forest-700"
            />
            <span className={`h-2.5 w-2.5 rounded-full ${l.color}`} />
            {l.label}
          </label>
        ))}
      </div>

      <div className="card p-2">
        <LeafletMap
          boundaries={layers.boundaries ? boundaries : []}
          trees={visibleTrees}
          nurseries={layers.nurseries ? nurseries : []}
          heightClass="h-[560px]"
        />
      </div>
    </AppShell>
  );
}
