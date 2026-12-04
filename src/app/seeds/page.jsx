'use client';

import { Fragment, useEffect, useState } from 'react';
import Link from 'next/link';
import { PackageCheck, Send, AlertTriangle, ListOrdered, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SpeciesBadge from '@/components/SpeciesBadge';
import { useAuth } from '@/components/AuthContext';
import { cacheReferenceData, getCachedReferenceData } from '@/lib/offlineQueue';

export default function SeedStockLedgerPage() {
  const { user, thresholds } = useAuth();
  const [lots, setLots] = useState([]);
  const [issues, setIssues] = useState([]);
  const [expandedLotId, setExpandedLotId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [germInput, setGermInput] = useState({});
  const [msg, setMsg] = useState('');

  const load = async () => {
    if (lots.length === 0) {
      const cached = await getCachedReferenceData('seeds_lots_cache').catch(() => null);
      if (cached) {
        setLots(cached.lots || []);
        setIssues(cached.issues || []);
        setLoading(false);
      }
    }
    try {
      const [lRes, iRes] = await Promise.all([
        fetch('/api/seeds/lots'),
        fetch('/api/seeds/issues'),
      ]);
      const nextLots = lRes.ok ? (await lRes.json()).lots || [] : lots;
      const nextIssues = iRes.ok ? (await iRes.json()).issues || [] : issues;
      if (lRes.ok) setLots(nextLots);
      if (iRes.ok) setIssues(nextIssues);
      if (lRes.ok || iRes.ok) {
        cacheReferenceData('seeds_lots_cache', { lots: nextLots, issues: nextIssues }).catch(() => {});
      }
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const updateGermination = async (lotId) => {
    const val = germInput[lotId];
    if (val === undefined || val === '') return;
    const res = await fetch(`/api/seeds/lots/${lotId}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ germinationPct: Number(val), germinationDate: new Date() }),
    });
    if (res.ok) {
      setMsg('Germination test updated.');
      load();
    }
  };

  const shortDaysLimit = thresholds?.shortViabilityMaxDays ?? 30;
  const germDueDays = thresholds?.germinationDueDays ?? 15;
  const now = new Date();

  const getLotLedgerRows = (lot) => {
    let running = Number(lot.cleanWeightKg || 0);
    const entries = [
      {
        date: lot.collectionDate,
        event: 'Seed Collection',
        ref: lot.lotCode,
        delta: `+${lot.cleanWeightKg} kg`,
        balance: `${running} kg`,
      },
    ];
    const lotIssues = issues
      .filter((iss) => String(iss.seedLotId?._id || iss.seedLotId) === String(lot._id))
      .sort((a, b) => new Date(a.issueDate) - new Date(b.issueDate));

    for (const iss of lotIssues) {
      running = Math.round((running - Number(iss.quantityKg || 0)) * 100) / 100;
      entries.push({
        date: iss.issueDate,
        event: `Issued to ${iss.nurseryId?.name || 'Nursery'}`,
        ref: `${iss.issueCode} (${iss.indentRefNo})`,
        delta: `-${iss.quantityKg} kg`,
        balance: `${running} kg`,
      });
    }
    return entries;
  };

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Seed Stock & Lot Ledger</h1>
          <p className="text-sm text-slate-500">
            Track collected, issued, and running stock balance per lot with viability and germination alerts.
          </p>
        </div>
        <div className="flex gap-2">
          {user?.status === 'APPROVED' && ['BEAT_GUARD', 'FORESTER', 'RFO'].includes(user?.role) && (
            <Link href="/seeds/collect" className="btn-primary">
              <PackageCheck className="h-4 w-4" /> Record Seed Lot
            </Link>
          )}
          {user?.status === 'APPROVED' && ['RFO', 'DCF'].includes(user?.role) && (
            <Link href="/seeds/issue" className="btn-secondary">
              <Send className="h-4 w-4" /> Issue to Nursery
            </Link>
          )}
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {msg}
        </div>
      )}

      <div className="card overflow-x-auto">
        {loading ? (
          <p className="py-6 text-center text-sm text-slate-500">Loading seed lots...</p>
        ) : lots.length === 0 ? (
          <p className="py-6 text-center text-sm text-slate-500">No seed lots found.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2.5 pr-3">Lot & Mother Tree</th>
                <th className="py-2.5 px-3">Species</th>
                <th className="py-2.5 px-3">Collected / Issued / Rem.</th>
                <th className="py-2.5 px-3">Seeds & Viability</th>
                <th className="py-2.5 pl-3">Germination, Alerts & Ledger</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {lots.map((l) => {
                const ageDays = Math.floor((now - new Date(l.collectionDate)) / 86400000);
                const shortExpiryAlert =
                  l.speciesId?.isShortViability && l.remainingWeightKg > 0 && ageDays > shortDaysLimit;
                const germOverdue = l.germinationPct == null && ageDays > germDueDays;
                const isExpanded = expandedLotId === l._id;

                return (
                  <Fragment key={l._id}>
                    <tr>
                      <td className="py-3 pr-3">
                        <div className="font-bold text-slate-900">{l.lotCode}</div>
                        <div className="text-xs text-slate-500">
                          Tree: {l.treeId?.treeCode} • {new Date(l.collectionDate).toLocaleDateString()}
                        </div>
                        <div className="text-xs text-slate-500">Store: {l.storeLocation}</div>
                      </td>
                      <td className="py-3 px-3">
                        <SpeciesBadge species={l.speciesId} compact />
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div>Collected: <b>{l.cleanWeightKg} kg</b></div>
                        <div>Issued: <b>{l.issuedWeightKg} kg</b></div>
                        <div className="text-sm font-bold text-forest-700">
                          Remaining: {l.remainingWeightKg} kg
                        </div>
                      </td>
                      <td className="py-3 px-3 text-xs">
                        <div>Est: {l.estimatedSeeds?.toLocaleString()}</div>
                        <div>
                          Viable: <b>{l.viableSeeds != null ? l.viableSeeds.toLocaleString() : 'Pending'}</b>
                        </div>
                      </td>
                      <td className="py-3 pl-3 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {l.germinationPct != null ? (
                            <span className="inline-block rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-semibold text-emerald-800">
                              Germination: {l.germinationPct}%
                            </span>
                          ) : (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min="0"
                                max="100"
                                placeholder="Germ %"
                                value={germInput[l._id] ?? ''}
                                onChange={(e) =>
                                  setGermInput({ ...germInput, [l._id]: e.target.value })
                                }
                                className="input-field w-24 py-1 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => updateGermination(l._id)}
                                className="btn-secondary px-2.5 py-1 text-xs"
                              >
                                Save
                              </button>
                            </div>
                          )}
                          <button
                            type="button"
                            onClick={() => setExpandedLotId(isExpanded ? null : l._id)}
                            className="btn-secondary px-2.5 py-1 text-xs"
                          >
                            <ListOrdered className="h-3.5 w-3.5 text-forest-700" />
                            {isExpanded ? 'Hide Ledger' : 'Ledger'}
                          </button>
                          {user?.role === 'ADMIN' && user?.status === 'APPROVED' && (
                            <button
                              type="button"
                              onClick={async () => {
                                if (!window.confirm(`Delete seed lot ${l.lotCode}?`)) return;
                                const res = await fetch(`/api/seeds/lots/${l._id}`, { method: 'DELETE' });
                                if (res.ok) {
                                  setMsg(`Removed seed lot ${l.lotCode}.`);
                                  load();
                                }
                              }}
                              className="btn-secondary px-2.5 py-1 text-xs text-red-700"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> Remove
                            </button>
                          )}
                        </div>
                        {shortExpiryAlert && (
                          <div className="flex items-center gap-1 text-xs font-semibold text-red-700">
                            <AlertTriangle className="h-3.5 w-3.5" /> Short-viability held {ageDays}d
                          </div>
                        )}
                        {germOverdue && (
                          <div className="text-xs font-semibold text-amber-700">
                            Germination test overdue ({ageDays}d)
                          </div>
                        )}
                        {l.outOfSeasonFlag && (
                          <div className="text-xs text-slate-500">Flag: Collected out of season</div>
                        )}
                      </td>
                    </tr>
                    {isExpanded && (
                      <tr className="bg-slate-50/70">
                        <td colSpan={5} className="p-3">
                          <div className="rounded-xl border border-slate-200 bg-white p-3">
                            <div className="mb-2 text-xs font-bold uppercase text-slate-600">
                              Running Balance Ledger — {l.lotCode}
                            </div>
                            <table className="w-full text-left text-xs">
                              <thead className="border-b border-slate-200 text-slate-500">
                                <tr>
                                  <th className="py-1.5 pr-2">Date</th>
                                  <th className="py-1.5 px-2">Movement</th>
                                  <th className="py-1.5 px-2">Reference</th>
                                  <th className="py-1.5 px-2">Qty</th>
                                  <th className="py-1.5 pl-2">Running Balance</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100">
                                {getLotLedgerRows(l).map((row, idx) => (
                                  <tr key={idx}>
                                    <td className="py-1.5 pr-2">{new Date(row.date).toLocaleDateString()}</td>
                                    <td className="py-1.5 px-2 font-medium">{row.event}</td>
                                    <td className="py-1.5 px-2 text-slate-500">{row.ref}</td>
                                    <td className="py-1.5 px-2 font-semibold">{row.delta}</td>
                                    <td className="py-1.5 pl-2 font-bold text-forest-700">{row.balance}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </AppShell>
  );
}
