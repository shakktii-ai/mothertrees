'use client';

import { Suspense, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { PackageCheck, Save, AlertTriangle } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SpeciesBadge from '@/components/SpeciesBadge';
import {
  cacheReferenceData,
  enqueueOfflineRecord,
  getCachedReferenceData,
} from '@/lib/offlineQueue';

function SeedCollectInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const preselectedTreeId = searchParams.get('treeId') || '';

  const [approvedTrees, setApprovedTrees] = useState([]);
  const [form, setForm] = useState({
    treeId: preselectedTreeId,
    collectionDate: new Date().toISOString().slice(0, 10),
    cleanWeightKg: '',
    sample100gSeedCount: '',
    purityPct: '90',
    germinationPct: '',
    germinationDate: '',
    storeLocation: '',
    notes: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/trees?status=APPROVED')
      .then((r) => r.json())
      .then((d) => {
        const list = d.trees || [];
        setApprovedTrees(list);
        cacheReferenceData('approved_trees', list).catch(() => {});
      })
      .catch(async () => {
        const cached = await getCachedReferenceData('approved_trees');
        if (cached) setApprovedTrees(cached);
      });
  }, []);

  useEffect(() => {
    if (preselectedTreeId) {
      setForm((f) => ({ ...f, treeId: preselectedTreeId }));
    }
  }, [preselectedTreeId]);

  const selectedTree = approvedTrees.find((t) => t._id === form.treeId);
  const weight = Number(form.cleanWeightKg || 0);
  const sampleCount = Number(form.sample100gSeedCount || 0);
  const estimatedSeeds = weight > 0 && sampleCount > 0 ? Math.round(weight * sampleCount * 10) : 0;
  const viableSeeds =
    form.germinationPct !== '' && estimatedSeeds > 0
      ? Math.round(estimatedSeeds * (Number(form.germinationPct) / 100))
      : null;

  const currentMonth = form.collectionDate
    ? new Date(form.collectionDate).getMonth() + 1
    : new Date().getMonth() + 1;
  const outOfSeason =
    selectedTree?.speciesId?.collectionMonths?.length > 0 &&
    !selectedTree.speciesId.collectionMonths.includes(currentMonth);

  const handleSaveOffline = async () => {
    setErr('');
    if (!form.treeId || !form.cleanWeightKg || !form.sample100gSeedCount || !form.storeLocation) {
      return setErr('Fill required fields before saving offline.');
    }
    const item = await enqueueOfflineRecord('SEED_LOT', form);
    setMsg(`Seed lot saved to offline queue (${item.localId}).`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!navigator.onLine) {
      await handleSaveOffline();
      return;
    }
    setSubmitting(true);
    try {
      const res = await fetch('/api/seeds/lots', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Failed to record seed lot');
        return;
      }
      router.push('/seeds');
    } catch {
      await handleSaveOffline();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Record Seed Collection / Seed Lot</h1>
          <p className="text-sm text-slate-500">
            Seed lots can only be recorded against DCF-approved Plus Trees.
          </p>
        </div>
        <button type="button" onClick={handleSaveOffline} className="btn-secondary">
          <Save className="h-4 w-4" /> Save Offline Draft
        </button>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="card space-y-4 lg:col-span-2">
          <div>
            <label className="label-text">Approved Mother Tree</label>
            <select
              required
              value={form.treeId}
              onChange={(e) => setForm({ ...form, treeId: e.target.value })}
              className="input-field"
            >
              <option value="">Select Approved Mother Tree</option>
              {approvedTrees.map((t) => (
                <option key={t._id} value={t._id}>
                  {t.treeCode} — {t.speciesId?.englishName} ({t.speciesId?.marathiName}) • {t.assignedRange}
                </option>
              ))}
            </select>
            {selectedTree && (
              <div className="mt-2 rounded-xl bg-forest-50 p-2.5">
                <SpeciesBadge species={selectedTree.speciesId} />
              </div>
            )}
          </div>

          {outOfSeason && (
            <div className="flex items-center gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Collection date falls outside this species&apos; standard season. Submission is allowed and will be flagged.
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="label-text">Collection Date</label>
              <input
                type="date"
                required
                value={form.collectionDate}
                onChange={(e) => setForm({ ...form, collectionDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Store / Seed Bank Location</label>
              <input
                type="text"
                required
                value={form.storeLocation}
                onChange={(e) => setForm({ ...form, storeLocation: e.target.value })}
                placeholder="e.g. Allapalli Seed Bank A1"
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Clean Seed Weight (kg)</label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                required
                value={form.cleanWeightKg}
                onChange={(e) => setForm({ ...form, cleanWeightKg: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Seeds in 100g Sample</label>
              <input
                type="number"
                min="1"
                required
                value={form.sample100gSeedCount}
                onChange={(e) => setForm({ ...form, sample100gSeedCount: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Purity (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                required
                value={form.purityPct}
                onChange={(e) => setForm({ ...form, purityPct: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Germination % (optional now)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.germinationPct}
                onChange={(e) => setForm({ ...form, germinationPct: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Germination Test Date</label>
              <input
                type="date"
                value={form.germinationDate}
                onChange={(e) => setForm({ ...form, germinationDate: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="label-text">Notes</label>
              <input
                type="text"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
        </div>

        <div className="card h-fit space-y-4">
          <h2 className="text-base font-bold text-slate-900">Calculated Seed Estimate</h2>
          <div className="rounded-xl bg-forest-50 p-4">
            <div className="text-xs font-semibold text-forest-700">Estimated Total Seeds</div>
            <div className="text-2xl font-extrabold text-forest-900">
              {estimatedSeeds.toLocaleString()}
            </div>
            <div className="text-[11px] text-slate-600">
              weight (kg) × 100g count × 10
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <div className="text-xs font-semibold text-slate-600">Viable Seeds</div>
            <div className="text-xl font-bold text-slate-900">
              {viableSeeds !== null ? viableSeeds.toLocaleString() : 'Pending germination test'}
            </div>
          </div>
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <PackageCheck className="h-4 w-4" />
            {submitting ? 'Saving...' : 'Create Seed Lot'}
          </button>
        </div>
      </form>
    </AppShell>
  );
}

export default function SeedCollectPage() {
  return (
    <Suspense fallback={<AppShell><div className="card">Loading...</div></AppShell>}>
      <SeedCollectInner />
    </Suspense>
  );
}
