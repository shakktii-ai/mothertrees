'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { MapPin, CheckCircle, RotateCcw } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SpeciesBadge from '@/components/SpeciesBadge';
import StatusPill from '@/components/StatusPill';
import { useAuth } from '@/components/AuthContext';

export default function RfoVerifyQueuePage() {
  const { user } = useAuth();
  const [trees, setTrees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState({});
  const [gpsMap, setGpsMap] = useState({});
  const [msg, setMsg] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/trees?status=TAGGED');
      const data = await res.json();
      if (res.ok) setTrees(data.trees || []);
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const captureGps = (treeId) => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      setGpsMap((prev) => ({
        ...prev,
        [treeId]: {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          accuracyM: Math.round(pos.coords.accuracy),
        },
      }));
    });
  };

  const handleAction = async (treeId, action) => {
    setMsg('');
    const note = notes[treeId] || '';
    const gps = gpsMap[treeId];

    const res = await fetch(`/api/trees/${treeId}/verify`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        note: action === 'VERIFY' ? note : '',
        returnReason: action === 'RETURN' ? note : '',
        verifierGps: gps || null,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setMsg(data.error || 'Failed');
      return;
    }
    setMsg(`Tree ${data.tree.treeCode} marked as ${data.tree.status}.`);
    load();
  };

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">RFO Field Verification Queue</h1>
        <p className="text-sm text-slate-500">
          Inspect tagged trees in your range, capture your field GPS, and verify or return.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm font-medium text-forest-900">
          {msg}
        </div>
      )}

      {loading ? (
        <div className="card text-sm text-slate-500">Loading queue...</div>
      ) : trees.length === 0 ? (
        <div className="card text-sm text-slate-500">No tagged trees awaiting RFO verification.</div>
      ) : (
        <div className="space-y-4">
          {trees.map((tr) => {
            const isSelfTagged = String(tr.taggerId?._id || tr.taggerId) === String(user?._id);
            const curGps = gpsMap[tr._id] || { lat: '', lng: '' };
            return (
              <div key={tr._id} className="card space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <Link href={`/trees/${tr._id}`} className="text-lg font-bold text-forest-800 hover:underline">
                        {tr.treeCode}
                      </Link>
                      <StatusPill value={tr.originalScore?.verdict} type="verdict" />
                      <span className="text-sm font-bold text-slate-800">
                        Score: {tr.originalScore?.total}/100
                      </span>
                    </div>
                    <SpeciesBadge species={tr.speciesId} compact />
                    <div className="text-xs text-slate-500">
                      Tagged by: <b>{tr.taggerId?.name}</b> • GPS: {tr.deviceGps?.lat},{' '}
                      {tr.deviceGps?.lng} • Range: {tr.assignedRange || tr.declaredRange}
                    </div>
                  </div>
                  {tr.photos?.[0]?.url && (
                    <img
                      src={tr.photos[0].url}
                      alt={tr.treeCode}
                      className="h-20 w-24 rounded-xl border border-slate-200 object-cover"
                    />
                  )}
                </div>

                {isSelfTagged ? (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs font-semibold text-amber-900">
                    Self-verification blocked: You tagged this tree, so another RFO must verify it.
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-3 border-t border-slate-100 pt-3 sm:grid-cols-4">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => captureGps(tr._id)}
                        className="btn-secondary shrink-0"
                      >
                        <MapPin className="h-4 w-4 text-forest-700" /> GPS
                      </button>
                      <input
                        type="number"
                        step="any"
                        placeholder="Lat"
                        value={curGps.lat}
                        onChange={(e) =>
                          setGpsMap({
                            ...gpsMap,
                            [tr._id]: { ...curGps, lat: e.target.value },
                          })
                        }
                        className="input-field"
                      />
                    </div>
                    <input
                      type="number"
                      step="any"
                      placeholder="Lng"
                      value={curGps.lng}
                      onChange={(e) =>
                        setGpsMap({
                          ...gpsMap,
                          [tr._id]: { ...curGps, lng: e.target.value },
                        })
                      }
                      className="input-field"
                    />
                    <input
                      type="text"
                      placeholder="Field note or mandatory return reason"
                      value={notes[tr._id] || ''}
                      onChange={(e) => setNotes({ ...notes, [tr._id]: e.target.value })}
                      className="input-field"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleAction(tr._id, 'VERIFY')}
                        className="btn-primary flex-1"
                      >
                        <CheckCircle className="h-4 w-4" /> Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => handleAction(tr._id, 'RETURN')}
                        className="btn-danger flex-1"
                      >
                        <RotateCcw className="h-4 w-4" /> Return
                      </button>
                    </div>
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
