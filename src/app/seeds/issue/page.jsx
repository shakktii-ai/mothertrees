'use client';

import { useEffect, useState } from 'react';
import { Send } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SpeciesBadge from '@/components/SpeciesBadge';

export default function SeedIssuePage() {
  const [lots, setLots] = useState([]);
  const [nurseries, setNurseries] = useState([]);
  const [issues, setIssues] = useState([]);
  const [form, setForm] = useState({
    seedLotId: '',
    nurseryId: '',
    issueDate: new Date().toISOString().slice(0, 10),
    quantityKg: '',
    indentRefNo: '',
    remarks: '',
  });
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    try {
      const [lRes, nRes, iRes] = await Promise.all([
        fetch('/api/seeds/lots'),
        fetch('/api/nurseries'),
        fetch('/api/seeds/issues'),
      ]);
      if (lRes.ok) setLots(((await lRes.json()).lots || []).filter((l) => l.remainingWeightKg > 0));
      if (nRes.ok) setNurseries((await nRes.json()).nurseries || []);
      if (iRes.ok) setIssues((await iRes.json()).issues || []);
    } catch {
      // offline fallback
    }
  };

  useEffect(() => {
    load();
  }, []);

  const selectedLot = lots.find((l) => l._id === form.seedLotId);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/seeds/issues', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Failed to issue seed');
        return;
      }
      setMsg(`Issued ${form.quantityKg} kg successfully (${data.issue.issueCode}).`);
      setForm({ ...form, quantityKg: '', indentRefNo: '', remarks: '' });
      load();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Issue Seed to Nursery</h1>
        <p className="text-sm text-slate-500">
          Transactional lot-to-nursery seed issue. Quantities exceeding available stock are rejected.
        </p>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <form onSubmit={handleSubmit} className="card grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div>
          <label className="label-text">Seed Lot (Available Stock)</label>
          <select
            required
            value={form.seedLotId}
            onChange={(e) => setForm({ ...form, seedLotId: e.target.value })}
            className="input-field"
          >
            <option value="">Select Seed Lot</option>
            {lots.map((l) => (
              <option key={l._id} value={l._id}>
                {l.lotCode} — {l.speciesId?.englishName} ({l.remainingWeightKg} kg avail.)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-text">Receiving Nursery</label>
          <select
            required
            value={form.nurseryId}
            onChange={(e) => setForm({ ...form, nurseryId: e.target.value })}
            className="input-field"
          >
            <option value="">Select Nursery</option>
            {nurseries.map((n) => (
              <option key={n._id} value={n._id}>
                {n.name} ({n.code}) • {n.district}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-text">
            Quantity (kg) {selectedLot ? `(Max ${selectedLot.remainingWeightKg} kg)` : ''}
          </label>
          <input
            type="number"
            step="0.01"
            min="0.01"
            required
            value={form.quantityKg}
            onChange={(e) => setForm({ ...form, quantityKg: e.target.value })}
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">Issue Date</label>
          <input
            type="date"
            required
            value={form.issueDate}
            onChange={(e) => setForm({ ...form, issueDate: e.target.value })}
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">Indent / Letter Reference No.</label>
          <input
            type="text"
            required
            value={form.indentRefNo}
            onChange={(e) => setForm({ ...form, indentRefNo: e.target.value })}
            placeholder="e.g. IND/ALP/2026/205"
            className="input-field"
          />
        </div>

        <div className="flex items-end">
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <Send className="h-4 w-4" />
            {submitting ? 'Issuing...' : 'Issue Seed'}
          </button>
        </div>
      </form>

      <div className="card overflow-x-auto">
        <h2 className="mb-3 text-base font-bold text-slate-900">Recent Nursery Issues</h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2 pr-3">Issue Code / Ref</th>
              <th className="py-2 px-3">Lot & Species</th>
              <th className="py-2 px-3">Nursery</th>
              <th className="py-2 px-3">Issued</th>
              <th className="py-2 pl-3">Latest Saplings</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {issues.map((iss) => (
              <tr key={iss._id}>
                <td className="py-2.5 pr-3">
                  <div className="font-bold">{iss.issueCode}</div>
                  <div className="text-xs text-slate-500">Ref: {iss.indentRefNo}</div>
                </td>
                <td className="py-2.5 px-3">
                  <div className="text-xs font-semibold text-slate-700">
                    {iss.seedLotId?.lotCode} ({iss.seedLotId?.treeId?.treeCode})
                  </div>
                  <SpeciesBadge species={iss.seedLotId?.speciesId} compact />
                </td>
                <td className="py-2.5 px-3 text-xs">
                  <b>{iss.nurseryId?.name}</b>
                  <div className="text-slate-500">{iss.nurseryId?.district}</div>
                </td>
                <td className="py-2.5 px-3 font-bold text-forest-700">{iss.quantityKg} kg</td>
                <td className="py-2.5 pl-3 font-semibold text-teal-700">
                  {(iss.latestSaplingCount || 0).toLocaleString()}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
