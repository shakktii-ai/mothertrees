'use client';

import { useEffect, useState } from 'react';
import { Check, XCircle, UserX, RefreshCw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import StatusPill from '@/components/StatusPill';
import { useLang } from '@/i18n/LanguageContext';

export default function UserApprovalsPage() {
  const { t } = useLang();
  const [users, setUsers] = useState([]);
  const [acfFallback, setAcfFallback] = useState(false);
  const [loading, setLoading] = useState(true);
  const [reasons, setReasons] = useState({});
  const [feedback, setFeedback] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/users/approvals');
      const data = await res.json();
      if (res.ok) {
        setUsers(data.users || []);
        setAcfFallback(Boolean(data.acfFallbackApprover));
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

  const handleAction = async (targetUserId, action) => {
    setFeedback('');
    const reason = reasons[targetUserId] || '';
    if ((action === 'REJECT' || action === 'DEACTIVATE') && !reason.trim()) {
      setFeedback('Please enter a reason before rejecting or deactivating.');
      return;
    }

    const res = await fetch('/api/users/approvals', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUserId, action, reason }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error || 'Action failed');
      return;
    }
    setFeedback(`Updated user status to ${data.user.status}.`);
    load();
  };

  return (
    <AppShell>
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{t.nav.approvals}</h1>
          <p className="text-sm text-slate-500">
            Review eligible staff registrations and manage active team members in your authority.
          </p>
        </div>
        <button type="button" onClick={load} className="btn-secondary">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>

      {feedback && (
        <div className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm font-medium text-forest-900">
          {feedback}
        </div>
      )}

      <div className="space-y-3">
        {loading ? (
        <div className="card text-sm text-slate-500">{t.common.loading}</div>
      ) : users.length === 0 ? (
        <div className="card text-sm text-slate-500">
          {!acfFallback
            ? 'No eligible user requests found in your jurisdiction (Note: ACF fallback approval can be enabled in Rules & Thresholds).'
            : 'No eligible user requests found in your jurisdiction.'}
        </div>
      ) : (
          users.map((u) => (
            <div key={u._id} className="card flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-bold text-slate-900">{u.name}</span>
                  <StatusPill value={u.status} />
                  <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                    {t.roles?.[u.role] || u.role}
                  </span>
                </div>
                <div className="text-sm text-slate-600">
                  {u.email} {u.mobile ? `• ${u.mobile}` : ''}
                </div>
                <div className="text-xs text-slate-500">
                  District: <b>{u.jurisdiction?.district || '-'}</b> • Range:{' '}
                  <b>{u.jurisdiction?.range || '-'}</b> • Beat: <b>{u.jurisdiction?.beat || '-'}</b>
                </div>
                {u.transferRequest?.status === 'PENDING' && (
                  <div className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
                    Transfer Requested → {u.transferRequest.requestedDistrict} /{' '}
                    {u.transferRequest.requestedRange || '-'} / {u.transferRequest.requestedBeat || '-'}
                  </div>
                )}
              </div>

              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  placeholder="Reason (required to reject/deactivate)"
                  value={reasons[u._id] || ''}
                  onChange={(e) => setReasons({ ...reasons, [u._id]: e.target.value })}
                  className="input-field sm:w-56"
                />
                {u.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAction(u._id, 'APPROVE')}
                      className="btn-primary"
                    >
                      <Check className="h-4 w-4" /> Approve
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(u._id, 'REJECT')}
                      className="btn-danger"
                    >
                      <XCircle className="h-4 w-4" /> Reject
                    </button>
                  </>
                )}
                {u.status === 'APPROVED' && u.transferRequest?.status === 'PENDING' && (
                  <>
                    <button
                      type="button"
                      onClick={() => handleAction(u._id, 'APPROVE_TRANSFER')}
                      className="btn-primary"
                    >
                      Approve Transfer
                    </button>
                    <button
                      type="button"
                      onClick={() => handleAction(u._id, 'REJECT_TRANSFER')}
                      className="btn-secondary text-red-700"
                    >
                      Reject Transfer
                    </button>
                  </>
                )}
                {u.status === 'APPROVED' && (
                  <button
                    type="button"
                    onClick={() => handleAction(u._id, 'DEACTIVATE')}
                    className="btn-secondary text-red-700"
                  >
                    <UserX className="h-4 w-4" /> Deactivate
                  </button>
                )}
                {(u.status === 'INACTIVE' || u.status === 'REJECTED') && (
                  <button
                    type="button"
                    onClick={() => handleAction(u._id, 'REACTIVATE')}
                    className="btn-secondary text-forest-700"
                  >
                    <Check className="h-4 w-4" /> Activate
                  </button>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </AppShell>
  );
}
