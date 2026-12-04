'use client';

import { useEffect, useState } from 'react';
import { Sprout, Save } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthContext';
import {
  cacheReferenceData,
  enqueueOfflineRecord,
  getCachedReferenceData,
} from '@/lib/offlineQueue';

export default function SaplingReportingPage() {
  const { user } = useAuth();
  const [issues, setIssues] = useState([]);
  const [reports, setReports] = useState([]);
  const [form, setForm] = useState({
    seedIssueId: '',
    asOnDate: new Date().toISOString().slice(0, 10),
    saplingsRaised: '',
    notes: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const res = await fetch('/api/saplings');
      if (res.ok) {
        const d = await res.json();
        setIssues(d.issues || []);
        setReports(d.reports || []);
        cacheReferenceData('sapling_issues', d.issues || []).catch(() => {});
        cacheReferenceData('sapling_reports', d.reports || []).catch(() => {});
      }
    } catch {
      const [ci, cr] = await Promise.all([
        getCachedReferenceData('sapling_issues'),
        getCachedReferenceData('sapling_reports'),
      ]);
      if (ci) setIssues(ci);
      if (cr) setReports(cr);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const canReport =
    user?.status === 'APPROVED' &&
    ['BEAT_GUARD', 'FORESTER', 'RFO', 'DCF', 'ADMIN'].includes(user?.role);

  const handleSaveOffline = async () => {
    setErr('');
    if (!form.seedIssueId || form.saplingsRaised === '') {
      return setErr('Select seed issue and enter sapling count.');
    }
    const item = await enqueueOfflineRecord('SAPLING', form);
    setMsg(`Sapling report queued offline (${item.localId}).`);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    if (!navigator.onLine) {
      await handleSaveOffline();
      return;
    }
    const res = await fetch('/api/saplings', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Failed to record sapling report');
      return;
    }
    setMsg(`Saved revision #${data.report.revisionNumber} (${form.saplingsRaised} saplings).`);
    setForm({ ...form, saplingsRaised: '', notes: '' });
    load();
  };

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Sapling Reporting & Revisions</h1>
          <p className="text-sm text-slate-500">
            Report saplings raised against nursery seed issues. Latest report supersedes display count while preserving history.
          </p>
        </div>
        {canReport && (
          <button type="button" onClick={handleSaveOffline} className="btn-secondary">
            <Save className="h-4 w-4" /> Save Offline Draft
          </button>
        )}
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      {canReport && (
        <form onSubmit={handleSubmit} className="card grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="label-text">Seed Issue</label>
            <select
              required
              value={form.seedIssueId}
              onChange={(e) => setForm({ ...form, seedIssueId: e.target.value })}
              className="input-field"
            >
              <option value="">Select Seed Issue</option>
              {issues.map((iss) => (
                <option key={iss._id} value={iss._id}>
                  {iss.issueCode} — {iss.nurseryId?.name} ({iss.quantityKg} kg)
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="label-text">As-On Date</label>
            <input
              type="date"
              required
              value={form.asOnDate}
              onChange={(e) => setForm({ ...form, asOnDate: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="label-text">Saplings Raised Count</label>
            <input
              type="number"
              min="0"
              required
              value={form.saplingsRaised}
              onChange={(e) => setForm({ ...form, saplingsRaised: e.target.value })}
              className="input-field"
            />
          </div>
          <div className="flex items-end">
            <button type="submit" className="btn-primary w-full">
              <Sprout className="h-4 w-4" /> Submit Report
            </button>
          </div>
          <div className="sm:col-span-2 lg:col-span-4">
            <input
              type="text"
              placeholder="Bed survival / polybag notes (optional)"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              className="input-field"
            />
          </div>
        </form>
      )}

      <div className="card overflow-x-auto">
        <h2 className="mb-3 text-base font-bold text-slate-900">Full Sapling Revision History</h2>
        <table className="w-full text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
            <tr>
              <th className="py-2 pr-3">Issue & Nursery</th>
              <th className="py-2 px-3">Revision</th>
              <th className="py-2 px-3">As-On Date</th>
              <th className="py-2 px-3">Saplings Raised</th>
              <th className="py-2 px-3">Reported By</th>
              <th className="py-2 pl-3">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {reports.map((r) => (
              <tr key={r._id}>
                <td className="py-2.5 pr-3">
                  <div className="font-bold">{r.seedIssueId?.issueCode}</div>
                  <div className="text-xs text-slate-500">{r.seedIssueId?.nurseryId?.name}</div>
                </td>
                <td className="py-2.5 px-3 font-semibold">Rev #{r.revisionNumber}</td>
                <td className="py-2.5 px-3 text-xs">{new Date(r.asOnDate).toLocaleDateString()}</td>
                <td className="py-2.5 px-3 font-bold text-teal-700">
                  {r.saplingsRaised.toLocaleString()}
                </td>
                <td className="py-2.5 px-3 text-xs">{r.reportedBy?.name}</td>
                <td className="py-2.5 pl-3 text-xs text-slate-600">{r.notes || '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </AppShell>
  );
}
