'use client';

import { useLang } from '@/i18n/LanguageContext';

const STYLES = {
  APPROVED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  VERIFIED: 'bg-sky-100 text-sky-800 border-sky-200',
  TAGGED: 'bg-amber-100 text-amber-800 border-amber-200',
  RETURNED: 'bg-orange-100 text-orange-800 border-orange-200',
  REJECTED: 'bg-red-100 text-red-800 border-red-200',
  WITHDRAWN: 'bg-rose-100 text-rose-800 border-rose-200',
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  INACTIVE: 'bg-slate-200 text-slate-700 border-slate-300',

  PLUS_RECOMMENDED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  CANDIDATE: 'bg-amber-100 text-amber-800 border-amber-200',
  NOT_RECOMMENDED: 'bg-red-100 text-red-800 border-red-200',

  DUE_NOW: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  STARTING_SOON: 'bg-amber-100 text-amber-800 border-amber-200',
  DONE: 'bg-teal-100 text-teal-800 border-teal-200',
  MISSED: 'bg-red-100 text-red-800 border-red-200',
  NO_FIXED_SEASON: 'bg-slate-100 text-slate-700 border-slate-200',
  UPCOMING: 'bg-slate-100 text-slate-700 border-slate-200',

  HIGH: 'bg-red-100 text-red-800 border-red-200',
  MEDIUM: 'bg-amber-100 text-amber-800 border-amber-200',
  LOW: 'bg-sky-100 text-sky-800 border-sky-200',
};

export default function StatusPill({ value, type = 'status' }) {
  const { t } = useLang();
  let label = value;
  if (type === 'status' && t.statuses?.[value]) label = t.statuses[value];
  if (type === 'verdict' && t.verdicts?.[value]) label = t.verdicts[value];
  if (type === 'reminder' && t.reminders?.[value]) label = t.reminders[value];

  const cls = STYLES[value] || 'bg-slate-100 text-slate-700 border-slate-200';
  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cls}`}
    >
      {label}
    </span>
  );
}
