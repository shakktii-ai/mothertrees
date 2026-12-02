'use client';

export default function SpeciesBadge({ species, compact = false }) {
  if (!species) return <span className="text-slate-400">Unknown Species</span>;

  if (compact) {
    return (
      <span className="inline-flex flex-wrap items-center gap-1 text-sm font-medium text-slate-900">
        <span>{species.englishName}</span>
        <span className="text-slate-400">/</span>
        <span className="text-forest-800">{species.marathiName}</span>
        <span className="text-xs italic text-slate-500">({species.botanicalName})</span>
      </span>
    );
  }

  return (
    <div className="flex flex-col">
      <div className="flex flex-wrap items-center gap-1.5 font-semibold text-slate-900">
        <span>{species.englishName}</span>
        <span className="text-slate-300">•</span>
        <span className="text-forest-700">{species.marathiName}</span>
      </div>
      <div className="text-xs italic text-slate-500">
        {species.botanicalName} {species.code ? `(${species.code})` : ''}
      </div>
    </div>
  );
}
