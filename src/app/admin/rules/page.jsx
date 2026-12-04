'use client';

import { useEffect, useState } from 'react';
import { Save, History } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthContext';

const FIELDS = [
  { key: 'plusTreeMinScore', label: 'Plus Tree Minimum Score (default 70)' },
  { key: 'candidateMinScore', label: 'Candidate Minimum Score (default 55)' },
  { key: 'heightSuperiorityPct', label: 'Height Superiority Full Marks % (default 20)' },
  { key: 'gbhSuperiorityPct', label: 'GBH Superiority Full Marks % (default 30)' },
  { key: 'minSameSpeciesSpacingM', label: 'Min Same-Species Spacing m (default 100)' },
  { key: 'comparisonRadiusM', label: 'Comparison Radius m (default 50)' },
  { key: 'minComparisonTrees', label: 'Min Comparison Trees (default 3)' },
  { key: 'remindBeforeSeasonDays', label: 'Remind Before Season Days (default 30)' },
  { key: 'missedSeasonVisibilityDays', label: 'Missed Season Visibility Days (default 60)' },
  { key: 'shortViabilityMaxDays', label: 'Short-Viability Max Storage Days (default 30)' },
  { key: 'germinationDueDays', label: 'Germination Test Due Days (default 15)' },
  { key: 'gpsAccuracyWarningM', label: 'GPS Accuracy Warning m (default 20)' },
];

export default function RulesThresholdAdminPage() {
  const { user, refreshUser } = useAuth();
  const [form, setForm] = useState({});
  const [auditLogs, setAuditLogs] = useState([]);
  const [note, setNote] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [saving, setSaving] = useState(false);

  const load = () => {
    fetch('/api/thresholds')
      .then((r) => r.json())
      .then((d) => {
        if (d.effective) setForm(d.effective);
        if (d.auditLogs) setAuditLogs(d.auditLogs);
      })
      .catch(() => {});
  };

  useEffect(() => {
    load();
  }, []);

  const handleSave = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSaving(true);
    try {
      const res = await fetch('/api/thresholds', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...form,
          scope: user?.role === 'ADMIN' ? 'STATE_DEFAULT' : 'DISTRICT',
          districtName: user?.jurisdiction?.district || '',
          note,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Failed to save thresholds');
        return;
      }
      setMsg('Thresholds updated and logged in audit trail. Historical tree scores remain preserved.');
      setNote('');
      refreshUser();
      load();
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Rules & Threshold Administration</h1>
        <p className="text-sm text-slate-500">
          {user?.role === 'ADMIN'
            ? 'Editing State-wide Default Rules'
            : `Editing District Rules for ${user?.jurisdiction?.district || ''}`}
        </p>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <form onSubmit={handleSave} className="card space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {FIELDS.map((f) => (
            <div key={f.key}>
              <label className="label-text">{f.label}</label>
              <input
                type="number"
                required
                value={form[f.key] ?? ''}
                onChange={(e) => setForm({ ...form, [f.key]: Number(e.target.value) })}
                className="input-field"
              />
            </div>
          ))}
        </div>

        <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-800">
          <input
            type="checkbox"
            checked={Boolean(form.acfFallbackApprover)}
            onChange={(e) => setForm({ ...form, acfFallbackApprover: e.target.checked })}
            className="h-4 w-4 accent-forest-700"
          />
          Allow ACF to act as fallback approver for Beat Guards & Foresters
        </label>

        {user?.role === 'ADMIN' && (
          <label className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm font-medium text-slate-800">
            <input
              type="checkbox"
              checked={Boolean(form.allowSelfRegistration)}
              onChange={(e) => setForm({ ...form, allowSelfRegistration: e.target.checked })}
              className="h-4 w-4 accent-forest-700"
            />
            Allow public self-registration on /register (Off by default — Admin creates users directly)
          </label>
        )}

        <div className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            placeholder="Reason / circular note for audit log"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="input-field flex-1"
          />
          <button type="submit" disabled={saving || user?.status !== 'APPROVED'} className="btn-primary">
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Rules'}
          </button>
        </div>
      </form>

      {/* Threshold Change History */}
      <div className="card space-y-3 overflow-x-auto">
        <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
          <History className="h-4 w-4 text-forest-700" /> Threshold Change Audit Log
        </h2>
        {auditLogs.length === 0 ? (
          <p className="text-sm text-slate-500">No threshold changes logged yet.</p>
        ) : (
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Timestamp</th>
                <th className="py-2 px-3">Scope</th>
                <th className="py-2 px-3">Changed By</th>
                <th className="py-2 px-3">Key Values (New)</th>
                <th className="py-2 pl-3">Note</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {auditLogs.map((ev) => (
                <tr key={ev._id}>
                  <td className="py-2 pr-3">{new Date(ev.timestamp).toLocaleString()}</td>
                  <td className="py-2 px-3 font-semibold">{ev.entityCode}</td>
                  <td className="py-2 px-3">
                    {ev.actorName} ({ev.actorRole})
                  </td>
                  <td className="py-2 px-3 text-slate-600">
                    Plus≥{ev.newValue?.plusTreeMinScore}, Cand≥{ev.newValue?.candidateMinScore}, Spacing={ev.newValue?.minSameSpeciesSpacingM}m
                  </td>
                  <td className="py-2 pl-3">{ev.note || '-'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AppShell>
  );
}
