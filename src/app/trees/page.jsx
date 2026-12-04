'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Search, Camera, ArrowRight } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SpeciesBadge from '@/components/SpeciesBadge';
import StatusPill from '@/components/StatusPill';
import { useAuth } from '@/components/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import { cacheReferenceData, getCachedReferenceData } from '@/lib/offlineQueue';

export default function TreesRegisterPage() {
  const { user } = useAuth();
  const { t } = useLang();

  const [trees, setTrees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState('');

  const load = async () => {
    if (!q && !status && trees.length === 0) {
      const cached = await getCachedReferenceData('trees_list_cache').catch(() => null);
      if (cached) {
        setTrees(cached);
        setLoading(false);
      }
    }
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (status) params.set('status', status);
      const res = await fetch(`/api/trees?${params.toString()}`);
      const data = await res.json();
      if (res.ok && data.trees) {
        setTrees(data.trees);
        if (!q && !status) {
          cacheReferenceData('trees_list_cache', data.trees).catch(() => {});
        }
      }
    } catch {
      // keep cached/empty state offline
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [status]);

  return (
    <AppShell>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.nav.trees}</h1>
          <p className="text-sm text-slate-500">
            Mother trees and candidates within your jurisdiction scope.
          </p>
        </div>
        {user?.status === 'APPROVED' && ['BEAT_GUARD', 'FORESTER', 'RFO'].includes(user?.role) && (
          <Link href="/trees/capture" className="btn-primary">
            <Camera className="h-4 w-4" />
            {t.nav.captureTree}
          </Link>
        )}
      </div>

      {/* Filters */}
      <div className="card flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search by tree code, tag number, compartment, locality..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="input-field sm:w-52"
        >
          <option value="">All Statuses</option>
          <option value="APPROVED">Approved Plus Trees</option>
          <option value="VERIFIED">RFO Verified</option>
          <option value="TAGGED">Tagged (Awaiting RFO)</option>
          <option value="RETURNED">Returned</option>
          <option value="REJECTED">Rejected</option>
          <option value="WITHDRAWN">Withdrawn</option>
        </select>
        <button type="button" onClick={load} className="btn-secondary">
          {t.common.search}
        </button>
      </div>

      {/* Table / Cards */}
      <div className="card overflow-x-auto">
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">{t.common.loading}</p>
        ) : trees.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No trees found.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5 pr-3">Tree ID / Tag</th>
                <th className="py-2.5 px-3">Species</th>
                <th className="py-2.5 px-3">Jurisdiction</th>
                <th className="py-2.5 px-3">Score</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 pl-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {trees.map((tree) => (
                <tr key={tree._id} className="hover:bg-slate-50/80">
                  <td className="py-3 pr-3">
                    <div className="font-bold text-slate-900">{tree.treeCode}</div>
                    <div className="text-xs text-slate-500">
                      Tag: {tree.physicalTagNo || '-'} • Comp: {tree.compartment || '-'}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <SpeciesBadge species={tree.speciesId} compact />
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600">
                    <div>
                      <b>{tree.assignedDistrict}</b>
                    </div>
                    <div>
                      {tree.assignedRange || tree.declaredRange || '-'} /{' '}
                      {tree.assignedBeat || tree.declaredBeat || '-'}
                    </div>
                  </td>
                  <td className="py-3 px-3">
                    <div className="font-bold text-slate-900">
                      {tree.originalScore?.total ?? '-'}
                    </div>
                    <StatusPill value={tree.originalScore?.verdict} type="verdict" />
                  </td>
                  <td className="py-3 px-3">
                    <StatusPill value={tree.status} />
                  </td>
                  <td className="py-3 pl-3 text-right">
                    <Link
                      href={`/trees/${tree._id}`}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-forest-700 hover:bg-forest-50"
                    >
                      Details <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AppShell>
  );
}
