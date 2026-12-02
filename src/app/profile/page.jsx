'use client';

import { useState } from 'react';
import { UserCheck, ArrowRightLeft } from 'lucide-react';
import AppShell from '@/components/AppShell';
import StatusPill from '@/components/StatusPill';
import { useAuth } from '@/components/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import { MAHARASHTRA_DISTRICTS_36 } from '@/data/maharashtraBoundaries';

const DISTRICTS = [...MAHARASHTRA_DISTRICTS_36].sort((a, b) => a.name.localeCompare(b.name));

export default function ProfilePage() {
  const { user, refreshUser } = useAuth();
  const { t } = useLang();

  const [form, setForm] = useState({
    district: user?.jurisdiction?.district || 'Gadchiroli',
    range: user?.jurisdiction?.range || '',
    beat: user?.jurisdiction?.beat || '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleTransfer = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/users/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || 'Transfer request failed');
        return;
      }
      setMsg('Transfer request submitted for approval.');
      await refreshUser();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Profile & Jurisdiction</h1>
        <p className="text-sm text-slate-500">
          View your account status, current posting, or request a range/district transfer.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <UserCheck className="h-4 w-4 text-forest-700" /> Account Details
            </h2>
            <StatusPill value={user?.status} />
          </div>
          <div className="space-y-2 text-sm">
            <div><span className="text-slate-500">Name:</span> <b>{user?.name}</b></div>
            <div><span className="text-slate-500">Email:</span> <b>{user?.email}</b></div>
            <div><span className="text-slate-500">Mobile:</span> <b>{user?.mobile || '-'}</b></div>
            <div><span className="text-slate-500">Role:</span> <b>{t.roles?.[user?.role] || user?.role}</b></div>
            <div><span className="text-slate-500">District:</span> <b>{user?.jurisdiction?.district || 'All Maharashtra'}</b></div>
            <div><span className="text-slate-500">Range:</span> <b>{user?.jurisdiction?.range || '-'}</b></div>
            <div><span className="text-slate-500">Beat:</span> <b>{user?.jurisdiction?.beat || '-'}</b></div>
          </div>
          {user?.transferRequest?.status === 'PENDING' && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Pending transfer request to: <b>{user.transferRequest.requestedDistrict}</b> /{' '}
              {user.transferRequest.requestedRange || '-'} /{' '}
              {user.transferRequest.requestedBeat || '-'}
            </div>
          )}
        </div>

        {user?.status === 'APPROVED' && user?.role !== 'ADMIN' && (
          <form onSubmit={handleTransfer} className="card space-y-4">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <ArrowRightLeft className="h-4 w-4 text-forest-700" /> Request Jurisdiction Transfer
            </h2>
            {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}
            {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}
            <div>
              <label className="label-text">New District</label>
              <select
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="input-field"
                required
              >
                {DISTRICTS.map((d) => (
                  <option key={d.code} value={d.name}>
                    {d.name} ({d.nameMr})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="label-text">New Range</label>
              <input
                type="text"
                value={form.range}
                onChange={(e) => setForm({ ...form, range: e.target.value })}
                className="input-field"
                placeholder="e.g. Moharli"
              />
            </div>
            <div>
              <label className="label-text">New Beat</label>
              <input
                type="text"
                value={form.beat}
                onChange={(e) => setForm({ ...form, beat: e.target.value })}
                className="input-field"
                placeholder="e.g. Moharli East"
              />
            </div>
            <button type="submit" disabled={submitting} className="btn-primary w-full">
              Submit Transfer Request
            </button>
          </form>
        )}
      </div>
    </AppShell>
  );
}
