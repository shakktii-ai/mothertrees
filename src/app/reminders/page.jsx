'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { PackageCheck, Calendar } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SpeciesBadge from '@/components/SpeciesBadge';
import StatusPill from '@/components/StatusPill';
import { useAuth } from '@/components/AuthContext';
import { cacheReferenceData, getCachedReferenceData } from '@/lib/offlineQueue';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function RemindersCalendarPage() {
  const { user } = useAuth();
  const [data, setData] = useState({ reminders: [], calendar: [], currentMonth: 1 });
  const [tab, setTab] = useState('REMINDERS');
  const [stateFilter, setStateFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getCachedReferenceData('reminders_cache')
      .then((cached) => {
        if (cached) {
          setData(cached);
          setLoading(false);
        }
      })
      .catch(() => {});

    fetch('/api/reminders')
      .then((r) => r.json())
      .then((d) => {
        if (d && !d.offline) {
          setData(d);
          cacheReferenceData('reminders_cache', d).catch(() => {});
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const canCollect =
    user?.status === 'APPROVED' && ['BEAT_GUARD', 'FORESTER', 'RFO'].includes(user?.role);

  const filteredReminders = (data.reminders || []).filter((r) =>
    stateFilter === 'ALL' ? true : r.state === stateFilter
  );

  return (
    <AppShell>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Collection Reminders & Calendar</h1>
          <p className="text-sm text-slate-500">
            Seasonal collection readiness for approved Mother Trees and 12-month species window.
          </p>
        </div>
        <div className="flex rounded-xl border border-slate-200 bg-white p-1">
          <button
            type="button"
            onClick={() => setTab('REMINDERS')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              tab === 'REMINDERS' ? 'bg-forest-700 text-white' : 'text-slate-600'
            }`}
          >
            Tree Reminders ({data.reminders?.length || 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('CALENDAR')}
            className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
              tab === 'CALENDAR' ? 'bg-forest-700 text-white' : 'text-slate-600'
            }`}
          >
            <Calendar className="mr-1 inline h-3.5 w-3.5" /> 12-Month Calendar
          </button>
        </div>
      </div>

      {tab === 'REMINDERS' ? (
        <>
          <div className="flex flex-wrap gap-2">
            {['ALL', 'DUE_NOW', 'STARTING_SOON', 'MISSED', 'DONE', 'NO_FIXED_SEASON'].map((st) => (
              <button
                key={st}
                type="button"
                onClick={() => setStateFilter(st)}
                className={`min-h-[38px] rounded-xl border px-3 text-xs font-semibold ${
                  stateFilter === st
                    ? 'border-forest-700 bg-forest-700 text-white'
                    : 'border-slate-200 bg-white text-slate-700'
                }`}
              >
                {st.replace(/_/g, ' ')}
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {loading ? (
              <div className="card text-sm text-slate-500">Loading reminders...</div>
            ) : filteredReminders.length === 0 ? (
              <div className="card text-sm text-slate-500">No approved trees match this filter.</div>
            ) : (
              filteredReminders.map((r) => (
                <div
                  key={r.treeId}
                  className="card flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link
                        href={`/trees/${r.treeId}`}
                        className="text-base font-bold text-forest-800 hover:underline"
                      >
                        {r.treeCode}
                      </Link>
                      <StatusPill value={r.state} type="reminder" />
                      {r.species?.isShortViability && (
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-800">
                          Short Viability
                        </span>
                      )}
                    </div>
                    <SpeciesBadge species={r.species} compact />
                    <div className="text-xs text-slate-500">
                      {r.district} / {r.range || '-'} / {r.beat || '-'} • Tag: {r.physicalTagNo || '-'}
                    </div>
                  </div>

                  {canCollect && (
                    <Link
                      href={`/seeds/collect?treeId=${r.treeId}`}
                      className="btn-primary shrink-0"
                    >
                      <PackageCheck className="h-4 w-4" /> Record Collection
                    </Link>
                  )}
                </div>
              ))
            )}
          </div>
        </>
      ) : (
        <div className="card overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 text-slate-500">
              <tr>
                <th className="py-2 pr-3">Species</th>
                {MONTHS.map((m, idx) => (
                  <th
                    key={m}
                    className={`px-1.5 py-2 text-center ${
                      idx + 1 === data.currentMonth ? 'rounded-t bg-forest-100 font-bold text-forest-900' : ''
                    }`}
                  >
                    {m}
                  </th>
                ))}
                <th className="pl-3 text-center">Collected (12m)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data.calendar || []).map((sp) => (
                <tr key={sp._id} className="hover:bg-slate-50">
                  <td className="py-2 pr-3">
                    <div className="font-semibold text-slate-900">
                      {sp.englishName} ({sp.marathiName})
                    </div>
                    <div className="text-[11px] italic text-slate-500">{sp.botanicalName}</div>
                  </td>
                  {MONTHS.map((_, idx) => {
                    const mNum = idx + 1;
                    const inSeason = sp.collectionMonths?.includes(mNum);
                    const isCurrent = mNum === data.currentMonth;
                    return (
                      <td
                        key={mNum}
                        className={`px-1 py-2 text-center ${isCurrent ? 'bg-forest-50' : ''}`}
                      >
                        {inSeason ? (
                          <span className="inline-block h-4 w-4 rounded bg-forest-600" title="In Season" />
                        ) : (
                          <span className="inline-block h-2 w-2 rounded-full bg-slate-200" />
                        )}
                      </td>
                    );
                  })}
                  <td className="pl-3 text-center font-semibold">
                    {sp.collectedLast12m ? (
                      <span className="text-emerald-700">Yes</span>
                    ) : (
                      <span className="text-slate-400">No</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </AppShell>
  );
}
