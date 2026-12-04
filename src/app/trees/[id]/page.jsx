'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { Printer, ArrowLeft, Sprout, History, Edit3, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SpeciesBadge from '@/components/SpeciesBadge';
import StatusPill from '@/components/StatusPill';
import TranslateButton from '@/components/TranslateButton';
import QrCodeCanvas from '@/components/QrCodeCanvas';
import { useAuth } from '@/components/AuthContext';

const LeafletMap = dynamic(
  () =>
    import('@/components/LeafletMap').catch(() => {
      return function OfflineMapFallback() {
        return (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
            Map unavailable offline.
          </div>
        );
      };
    }),
  { ssr: false }
);

export default function TreeDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [editOpen, setEditOpen] = useState(false);
  const [editForm, setEditForm] = useState(null);
  const [resubmitMsg, setResubmitMsg] = useState('');

  const loadTree = () => {
    if (!id) return;
    setLoading(true);
    fetch(`/api/trees/${id}`)
      .then(async (res) => {
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || 'Failed to load tree');
        setData(d);
        setEditForm({
          compartment: d.tree.compartment || '',
          physicalTagNo: d.tree.physicalTagNo || '',
          locality: d.tree.locality || '',
          heightM: d.tree.measurements?.heightM ?? '',
          gbhCm: d.tree.measurements?.gbhCm ?? '',
          clearBoleM: d.tree.measurements?.clearBoleM ?? '',
          resubmitNote: '',
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadTree();
  }, [id]);

  const handleResubmit = async (e) => {
    e.preventDefault();
    setResubmitMsg('');
    const res = await fetch(`/api/trees/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        compartment: editForm.compartment,
        physicalTagNo: editForm.physicalTagNo,
        locality: editForm.locality,
        measurements: {
          heightM: Number(editForm.heightM),
          gbhCm: Number(editForm.gbhCm),
          clearBoleM: Number(editForm.clearBoleM),
        },
        resubmitNote: editForm.resubmitNote,
      }),
    });
    const d = await res.json();
    if (!res.ok) {
      setResubmitMsg(d.error || 'Resubmit failed');
      return;
    }
    setEditOpen(false);
    setResubmitMsg('Tree corrected and resubmitted for RFO verification.');
    loadTree();
  };

  const treeUrl =
    typeof window !== 'undefined' ? `${window.location.origin}/trees/${id}` : `/trees/${id}`;

  if (loading) {
    return (
      <AppShell>
        <div className="card text-sm text-slate-500">Loading tree record...</div>
      </AppShell>
    );
  }

  if (error || !data?.tree) {
    return (
      <AppShell>
        <div className="card space-y-3">
          <p className="text-sm font-semibold text-red-700">{error || 'Tree not found'}</p>
          <Link href="/trees" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" /> Back to Tree Register
          </Link>
        </div>
      </AppShell>
    );
  }

  const { tree, recalculatedScore, auditHistory, seedLots } = data;
  const scoreChanged =
    recalculatedScore &&
    (recalculatedScore.total !== tree.originalScore?.total ||
      recalculatedScore.verdict !== tree.originalScore?.verdict);

  return (
    <AppShell>
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Link href="/trees" className="btn-secondary">
            <ArrowLeft className="h-4 w-4" /> Register
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{tree.treeCode}</h1>
            <SpeciesBadge species={tree.speciesId} compact />
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusPill value={tree.status} />
          {(tree.status === 'RETURNED' || user?.role === 'ADMIN') &&
            user?.status === 'APPROVED' &&
            ['BEAT_GUARD', 'FORESTER', 'RFO', 'ADMIN'].includes(user?.role) && (
              <button
                type="button"
                onClick={() => setEditOpen(!editOpen)}
                className="btn-primary"
              >
                <Edit3 className="h-4 w-4" /> {user?.role === 'ADMIN' ? 'Edit Tree' : 'Edit & Resubmit'}
              </button>
            )}
          {user?.role === 'ADMIN' && user?.status === 'APPROVED' && (
            <button
              type="button"
              onClick={async () => {
                if (!window.confirm(`Delete Mother Tree ${tree.treeCode} permanently?`)) return;
                const res = await fetch(`/api/trees/${id}`, { method: 'DELETE' });
                if (res.ok) router.push('/trees');
              }}
              className="btn-danger"
            >
              <Trash2 className="h-4 w-4" /> Remove
            </button>
          )}
          {tree.status === 'APPROVED' &&
            user?.status === 'APPROVED' &&
            ['BEAT_GUARD', 'FORESTER', 'RFO', 'ADMIN'].includes(user?.role) && (
              <Link href={`/seeds/collect?treeId=${tree._id}`} className="btn-primary">
                <Sprout className="h-4 w-4" /> Record Seed Lot
              </Link>
            )}
          <button type="button" onClick={() => window.print()} className="btn-secondary">
            <Printer className="h-4 w-4" /> Print QR Tag Card
          </button>
        </div>
      </div>

      {resubmitMsg && (
        <div className="no-print rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">
          {resubmitMsg}
        </div>
      )}

      {editOpen && editForm && (
        <form onSubmit={handleResubmit} className="no-print card grid grid-cols-1 gap-3 border-2 border-amber-300 bg-amber-50/40 sm:grid-cols-3">
          <div className="sm:col-span-3 text-sm font-bold text-amber-900">
            Correct Returned Record ({tree.verification?.returnReason})
          </div>
          <input
            type="text"
            placeholder="Compartment"
            value={editForm.compartment}
            onChange={(e) => setEditForm({ ...editForm, compartment: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            placeholder="Physical Tag No"
            value={editForm.physicalTagNo}
            onChange={(e) => setEditForm({ ...editForm, physicalTagNo: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            placeholder="Locality"
            value={editForm.locality}
            onChange={(e) => setEditForm({ ...editForm, locality: e.target.value })}
            className="input-field"
          />
          <input
            type="number"
            step="0.1"
            required
            placeholder="Height (m)"
            value={editForm.heightM}
            onChange={(e) => setEditForm({ ...editForm, heightM: e.target.value })}
            className="input-field"
          />
          <input
            type="number"
            required
            placeholder="GBH (cm)"
            value={editForm.gbhCm}
            onChange={(e) => setEditForm({ ...editForm, gbhCm: e.target.value })}
            className="input-field"
          />
          <input
            type="number"
            step="0.1"
            required
            placeholder="Clear Bole (m)"
            value={editForm.clearBoleM}
            onChange={(e) => setEditForm({ ...editForm, clearBoleM: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            placeholder="Correction note for RFO"
            value={editForm.resubmitNote}
            onChange={(e) => setEditForm({ ...editForm, resubmitNote: e.target.value })}
            className="input-field sm:col-span-2"
          />
          <button type="submit" className="btn-primary">
            Resubmit for Verification
          </button>
        </form>
      )}

      {/* Printable QR Tree Tag Card */}
      <div className="card flex flex-col items-center justify-between gap-4 border-2 border-forest-200 bg-forest-50/40 sm:flex-row">
        <div className="space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wider text-forest-700">
            Maharashtra Forest Department • Physical Tree Tag Card
          </div>
          <div className="text-2xl font-extrabold text-slate-900">{tree.treeCode}</div>
          <SpeciesBadge species={tree.speciesId} />
          <div className="text-xs text-slate-600">
            District: <b>{tree.assignedDistrict}</b> • Range:{' '}
            <b>{tree.assignedRange || tree.declaredRange}</b> • Beat:{' '}
            <b>{tree.assignedBeat || tree.declaredBeat}</b>
          </div>
          <div className="text-xs text-slate-600">
            Tag No: <b>{tree.physicalTagNo || '-'}</b> • GPS:{' '}
            <b>
              {tree.deviceGps?.lat}, {tree.deviceGps?.lng}
            </b>
          </div>
        </div>
        <div className="flex flex-col items-center gap-1">
          <QrCodeCanvas value={treeUrl} size={124} />
          <span className="text-[10px] font-semibold text-slate-500">Scan to open record</span>
        </div>
      </div>

      <div className="no-print grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Photos & Map */}
        <div className="space-y-5 lg:col-span-2">
          <div className="card space-y-3">
            <h2 className="text-base font-bold text-slate-900">Field Photos & Location</h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {(tree.photos || []).map((p, idx) => (
                <div key={idx} className="overflow-hidden rounded-xl border border-slate-200">
                  <img
                    src={p.url}
                    alt={`Tree photo ${idx + 1}`}
                    className="h-56 w-full object-cover"
                  />
                  <div className="bg-slate-50 px-3 py-1.5 text-xs text-slate-600">
                    {p.exifMeta?.lat
                      ? `EXIF GPS: ${p.exifMeta.lat}, ${p.exifMeta.lng}`
                      : 'Captured in-app'}
                  </div>
                </div>
              ))}
            </div>
            <LeafletMap trees={[tree]} heightClass="h-[260px]" zoom={13} />
          </div>

          {/* Comparison Evidence View */}
          <div className="card space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Candidate vs Comparison Trees Evidence
            </h2>
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3 text-sm sm:grid-cols-4">
              <div>
                <div className="text-xs text-slate-500">Height</div>
                <div className="font-bold">{tree.measurements?.heightM} m</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">GBH</div>
                <div className="font-bold">{tree.measurements?.gbhCm} cm</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Clear Bole</div>
                <div className="font-bold">{tree.measurements?.clearBoleM} m</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Approx. Age</div>
                <div className="font-bold">{tree.measurements?.approxAgeYrs || '-'} yrs</div>
              </div>
            </div>

            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <tr>
                  <th className="py-2">#</th>
                  <th className="py-2">Height (m)</th>
                  <th className="py-2">GBH (cm)</th>
                  <th className="py-2">Distance (m)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(tree.comparisonTrees || []).map((c, idx) => (
                  <tr key={idx}>
                    <td className="py-2 font-medium">Comparison {idx + 1}</td>
                    <td className="py-2">{c.heightM} m</td>
                    <td className="py-2">{c.gbhCm} cm</td>
                    <td className="py-2">{c.distanceM} m</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Linked Seed Lots */}
          <div className="card space-y-3">
            <h2 className="text-base font-bold text-slate-900">
              Seed Lots Collected from This Tree ({seedLots.length})
            </h2>
            {seedLots.length === 0 ? (
              <p className="text-sm text-slate-500">No seed lots recorded yet.</p>
            ) : (
              <div className="space-y-2">
                {seedLots.map((l) => (
                  <div
                    key={l._id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 p-3 text-sm"
                  >
                    <div>
                      <div className="font-bold text-slate-900">{l.lotCode}</div>
                      <div className="text-xs text-slate-500">
                        {new Date(l.collectionDate).toLocaleDateString()} • Store: {l.storeLocation}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-semibold text-forest-700">
                        {l.remainingWeightKg} / {l.cleanWeightKg} kg remaining
                      </div>
                      <div className="text-xs text-slate-500">
                        Est: {l.estimatedSeeds?.toLocaleString()} seeds
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Score, Approvals & Audit History */}
        <div className="space-y-5">
          <div className="card space-y-3">
            <h2 className="text-base font-bold text-slate-900">Selection Score Breakdown</h2>
            <div className="flex items-center justify-between rounded-xl bg-forest-50 p-3">
              <div>
                <div className="text-xs text-forest-700">Original Submission Score</div>
                <div className="text-2xl font-extrabold text-forest-900">
                  {tree.originalScore?.total} / 100
                </div>
              </div>
              <StatusPill value={tree.originalScore?.verdict} type="verdict" />
            </div>

            {scoreChanged && (
              <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs">
                <div className="font-bold text-amber-900">
                  Recalculated under current rules: {recalculatedScore.total} / 100
                </div>
                <StatusPill value={recalculatedScore.verdict} type="verdict" />
              </div>
            )}

            <div className="space-y-1.5 text-xs text-slate-700">
              <div className="flex justify-between">
                <span>Height Superiority</span>
                <b>{tree.originalScore?.breakdown?.heightSuperiority} / 20</b>
              </div>
              <div className="flex justify-between">
                <span>GBH Superiority</span>
                <b>{tree.originalScore?.breakdown?.gbhSuperiority} / 20</b>
              </div>
              <div className="flex justify-between">
                <span>Clear Bole Ratio</span>
                <b>{tree.originalScore?.breakdown?.clearBoleRatio} / 10</b>
              </div>
              <div className="flex justify-between">
                <span>Stem Straightness</span>
                <b>{tree.originalScore?.breakdown?.stemStraightness} / 15</b>
              </div>
              <div className="flex justify-between">
                <span>Branching & Crown</span>
                <b>{tree.originalScore?.breakdown?.branchingCrown} / 15</b>
              </div>
              <div className="flex justify-between">
                <span>Health</span>
                <b>{tree.originalScore?.breakdown?.health} / 10</b>
              </div>
              <div className="flex justify-between">
                <span>Seed Bearing</span>
                <b>{tree.originalScore?.breakdown?.seedBearing} / 10</b>
              </div>
            </div>
          </div>

          <div className="card space-y-3">
            <h2 className="text-base font-bold text-slate-900">Verification & Approval</h2>
            <div className="space-y-2 text-xs">
              <div>
                <span className="text-slate-500">Tagged by:</span>{' '}
                <b>{tree.taggerId?.name || '-'}</b>
              </div>
              {tree.locality && (
                <div>
                  <span className="text-slate-500">Locality:</span>
                  <TranslateButton text={tree.locality} />
                </div>
              )}
              {tree.verification?.verifierId && (
                <div className="rounded-xl bg-sky-50 p-2.5">
                  <div className="font-semibold text-sky-900">
                    RFO: {tree.verification.verifierId.name}
                  </div>
                  {tree.verification.note && <TranslateButton text={tree.verification.note} />}
                  {tree.verification.returnReason && (
                    <div className="text-red-700">Return: {tree.verification.returnReason}</div>
                  )}
                </div>
              )}
              {tree.approval?.approverId && (
                <div className="rounded-xl bg-emerald-50 p-2.5">
                  <div className="font-semibold text-emerald-900">
                    DCF ({tree.approval.decision}): {tree.approval.approverId.name}
                  </div>
                  {tree.approval.reason && <TranslateButton text={tree.approval.reason} />}
                  {tree.approval.belowThresholdJustification && (
                    <div className="mt-1 text-amber-800">
                      Justification: {tree.approval.belowThresholdJustification}
                    </div>
                  )}
                  {tree.approval.withdrawReason && (
                    <div className="mt-1 text-red-700">
                      Withdrawn: {tree.approval.withdrawReason}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="card space-y-3">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <History className="h-4 w-4 text-forest-700" /> Audit Trail
            </h2>
            <div className="space-y-2.5">
              {auditHistory.map((ev) => (
                <div key={ev._id} className="border-l-2 border-forest-300 pl-3 text-xs">
                  <div className="font-bold text-slate-800">{ev.action}</div>
                  <div className="text-slate-500">
                    {ev.actorName} ({ev.actorRole}) • {new Date(ev.timestamp).toLocaleString()}
                  </div>
                  {ev.note && <div className="mt-0.5 text-slate-700">{ev.note}</div>}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
