'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ShieldCheck, XCircle, Ban } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SpeciesBadge from '@/components/SpeciesBadge';
import StatusPill from '@/components/StatusPill';
import { useAuth } from '@/components/AuthContext';

export default function DcfApproveQueuePage() {
  const { thresholds } = useAuth();
  const [verifiedTrees, setVerifiedTrees] = useState([]);
  const [approvedTrees, setApprovedTrees] = useState([]);
  const [tab, setTab] = useState('VERIFIED');
  const [reasons, setReasons] = useState({});
  const [justifications, setJustifications] = useState({});
  const [msg, setMsg] = useState('');
  const [loading, setLoading] = useState(true);

  const plusCutoff = thresholds?.plusTreeMinScore ?? 70;

  const load = async () => {
    setLoading(true);
    try {
      const [vRes, aRes] = await Promise.all([
        fetch('/api/trees?status=VERIFIED'),
        fetch('/api/trees?status=APPROVED'),
      ]);
      if (vRes.ok) setVerifiedTrees((await vRes.json()).trees || []);
      if (aRes.ok) setApprovedTrees((await aRes.json()).trees || []);
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleAction = async (treeId, action) => {
    setMsg('');
    const res = await fetch(`/api/trees/${treeId}/approve`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        reason: reasons[treeId] || '',
        belowThresholdJustification: justifications[treeId] || '',
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Action failed');
      return;
    }
    setMsg(`Updated ${data.tree.treeCode} → ${data.tree.status}`);
    load();
  };

  const list = tab === 'VERIFIED' ? verifiedTrees : approvedTrees;

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">DCF Plus Tree Approval Queue</h1>
          <p className="text-sm text-slate-500">
            Approve RFO-verified trees as Plus Trees (Plus cut-off: {plusCutoff}), reject, or withdraw approval.
          </p>
        </div>
        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('VERIFIED')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              tab === 'VERIFIED' ? 'bg-forest-700 text-white' : 'text-slate-600'
            }`}
          >
            Awaiting Approval ({verifiedTrees.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('APPROVED')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              tab === 'APPROVED' ? 'bg-forest-700 text-white' : 'text-slate-600'
            }`}
          >
            Approved Plus Trees ({approvedTrees.length})
          </button>
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm font-medium text-forest-900">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="card text-sm text-slate-500">Loading...</div>
      ) : list.length === 0 ? (
        <div className="card text-sm text-slate-500">No trees in this queue.</div>
      ) : (
        <div className="space-y-4">
          {list.map((tr) => {
            const belowCutoff = Number(tr.originalScore?.total || 0) < plusCutoff;
            return (
              <div key={tr._id} className="card space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/trees/${tr._id}`} className="text-lg font-bold text-forest-800 hover:underline">
                        {tr.treeCode}
                      </Link>
                      <StatusPill value={tr.status} />
                      <StatusPill value={tr.originalScore?.verdict} type="verdict" />
                      <span className="text-sm font-bold">Score: {tr.originalScore?.total}/100</span>
                    </div>
                    <SpeciesBadge species={tr.speciesId} compact />
                    <div className="text-xs text-slate-500">
                      Range: {tr.assignedRange} • Verified note: {tr.verification?.note || '-'}
                    </div>
                  </div>
                </div>

                {tab === 'VERIFIED' ? (
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-3">
                    <input
                      type="text"
                      placeholder="Approval note or mandatory rejection reason"
                      value={reasons[tr._id] || ''}
                      onChange={(e) => setReasons({ ...reasons, [tr._id]: e.target.value })}
                      className="input-field"
                    />
                    {belowCutoff ? (
                      <input
                        type="text"
                        placeholder={`Mandatory justification (score < ${plusCutoff})`}
                        value={justifications[tr._id] || ''}
                        onChange={(e) =>
                          setJustifications({ ...justifications, [tr._id]: e.target.value })
                        }
                        className="input-field border-amber-400 bg-amber-50"
                      />
                    ) : (
                      <div className="flex items-center text-xs font-medium text-emerald-700">
                        Meets Plus Tree cut-off ({plusCutoff}+)
                      </div>
                    )}
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleAction(tr._id, 'APPROVE')}
                        className="btn-primary flex-1"
                      >
                        <ShieldCheck className="h-4 w-4" /> Approve Plus
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(tr._id, 'REJECT')}
                        className="btn-danger flex-1"
                      >
                        <XCircle className="h-4 w-4" /> Reject
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 border-t border-slate-100 pt-3 sm:flex-row">
                    <input
                      type="text"
                      placeholder="Mandatory reason to withdraw Plus Tree approval"
                      value={reasons[tr._id] || ''}
                      onChange={(e) => setReasons({ ...reasons, [tr._id]: e.target.value })}
                      className="input-field flex-1"
                    />
                    <button
                      type="button"
                      onClick={() => handleAction(tr._id, 'WITHDRAW')}
                      className="btn-danger"
                    >
                      <Ban className="h-4 w-4" /> Withdraw Approval
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
