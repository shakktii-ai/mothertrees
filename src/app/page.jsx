'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import {
  TreePine,
  Camera,
  CheckSquare,
  ShieldCheck,
  PackageCheck,
  Send,
  Sprout,
  AlertTriangle,
  CalendarClock,
  ArrowRight,
} from 'lucide-react';
import AppShell from '@/components/AppShell';
import StatusPill from '@/components/StatusPill';
import SpeciesBadge from '@/components/SpeciesBadge';
import { useAuth } from '@/components/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import { cacheReferenceData, getCachedReferenceData } from '@/lib/offlineQueue';

const LeafletMap = dynamic(
  () =>
    import('@/components/LeafletMap').catch(() => {
      return function OfflineMapFallback() {
        return (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs text-slate-500">
            Map layer unavailable offline.
          </div>
        );
      };
    }),
  { ssr: false }
);

export default function DashboardPage() {
  const { user } = useAuth();
  const { lang, t } = useLang();

  const [data, setData] = useState(null);
  const [mapTrees, setMapTrees] = useState([]);
  const [boundaries, setBoundaries] = useState([]);
  const [speciesList, setSpeciesList] = useState([]);
  const [nurseries, setNurseries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [districtFilter, setDistrictFilter] = useState('');
  const [rangeFilter, setRangeFilter] = useState('');
  const [speciesFilter, setSpeciesFilter] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const loadDashboard = async () => {
    const cacheKey = `dashboard_cache_${user?._id || 'anon'}`;
    const hasFilters = Boolean(
      districtFilter || rangeFilter || speciesFilter || startDate || endDate
    );

    if (!hasFilters) {
      try {
        const [cachedDash, cachedBounds, cachedSpecies] = await Promise.all([
          getCachedReferenceData(cacheKey),
          boundaries.length ? Promise.resolve(null) : getCachedReferenceData('district_boundaries'),
          speciesList.length ? Promise.resolve(null) : getCachedReferenceData('species_master'),
        ]);
        if (cachedDash && !data) {
          setData(cachedDash);
          setMapTrees(cachedDash.mapTrees || []);
          setNurseries(cachedDash.nurseries || []);
          setLoading(false);
        }
        if (cachedBounds && !boundaries.length) setBoundaries(cachedBounds);
        if (cachedSpecies && !speciesList.length) setSpeciesList(cachedSpecies);
      } catch {
        // ignore cache read error
      }
    }

    try {
      const params = new URLSearchParams();
      if (districtFilter) params.set('district', districtFilter);
      if (rangeFilter) params.set('range', rangeFilter);
      if (speciesFilter) params.set('speciesId', speciesFilter);
      if (startDate) params.set('startDate', startDate);
      if (endDate) params.set('endDate', endDate);
      const qs = params.toString() ? `?${params.toString()}` : '';

      const [dashRes, boundRes, spRes] = await Promise.all([
        fetch(`/api/dashboard${qs}`),
        boundaries.length ? Promise.resolve(null) : fetch('/api/boundaries?level=DISTRICT'),
        speciesList.length ? Promise.resolve(null) : fetch('/api/species'),
      ]);

      if (dashRes.ok) {
        const d = await dashRes.json();
        if (!d.offline) {
          setData(d);
          setMapTrees(d.mapTrees || []);
          setNurseries(d.nurseries || []);
          if (!hasFilters) {
            cacheReferenceData(cacheKey, d).catch(() => {});
          }
        }
      }
      if (boundRes && boundRes.ok) {
        const bd = await boundRes.json();
        if (bd.boundaries) {
          setBoundaries(bd.boundaries);
          cacheReferenceData('district_boundaries', bd.boundaries).catch(() => {});
        }
      }
      if (spRes && spRes.ok) {
        const sd = await spRes.json();
        if (sd.species) {
          setSpeciesList(sd.species);
          cacheReferenceData('species_master', sd.species).catch(() => {});
        }
      }
    } catch {
      // Offline fallback: keep cached/existing state without crashing
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user) {
      loadDashboard();
    }
  }, [user, districtFilter, rangeFilter, speciesFilter, startDate, endDate]);

  const role = user?.role;
  const approved = user?.status === 'APPROVED';

  const kpis = data?.kpis || {};
  const maxMonthlyKg = Math.max(1, ...(data?.monthlySeries || []).map((m) => m.kg));
  const maxFunnel = Math.max(1, ...(data?.funnel || []).map((f) => f.count));

  return (
    <AppShell>
      {/* Header & Quick Shortcuts */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {lang === 'mr' ? 'कार्यक्षेत्र डॅशबोर्ड' : 'Jurisdiction & Impact Dashboard'}
          </h1>
          <p className="text-sm text-slate-500">
            {t.roles?.[role]} • {user?.jurisdiction?.district || 'All Maharashtra'}
            {user?.jurisdiction?.range ? ` / ${user.jurisdiction.range}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {approved && ['BEAT_GUARD', 'FORESTER', 'RFO', 'ADMIN'].includes(role) && (
            <Link href="/trees/capture" className="btn-primary">
              <Camera className="h-4 w-4" />
              {t.nav.captureTree}
            </Link>
          )}
          {approved && ['RFO', 'ADMIN'].includes(role) && (
            <Link href="/queues/verify" className="btn-secondary">
              <CheckSquare className="h-4 w-4 text-sky-700" />
              Verify ({kpis.taggedPendingRfo || 0})
            </Link>
          )}
          {approved && ['DCF', 'ADMIN'].includes(role) && (
            <Link href="/queues/approve" className="btn-secondary">
              <ShieldCheck className="h-4 w-4 text-forest-700" />
              Approve ({kpis.verifiedPendingDcf || 0})
            </Link>
          )}
          {approved && ['BEAT_GUARD', 'FORESTER', 'RFO', 'ADMIN'].includes(role) && (
            <Link href="/seeds/collect" className="btn-secondary">
              <PackageCheck className="h-4 w-4 text-forest-700" />
              {t.nav.collectSeed}
            </Link>
          )}
          {approved && ['RFO', 'DCF', 'ADMIN'].includes(role) && (
            <Link href="/seeds/issue" className="btn-secondary">
              <Send className="h-4 w-4 text-amber-700" />
              {t.nav.issueSeed}
            </Link>
          )}
          {approved && role === 'ADMIN' && (
            <Link href="/admin/users" className="btn-secondary">
              Manage Users & Roles
            </Link>
          )}
        </div>
      </div>

      {/* Dashboard Filters (District, Range, Species, Date Range) */}
      <div className="card grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-6">
        {user?.role === 'ADMIN' && (
          <select
            value={districtFilter}
            onChange={(e) => setDistrictFilter(e.target.value)}
            className="input-field"
          >
            <option value="">All 36 Districts</option>
            {boundaries.map((b) => (
              <option key={b.code} value={b.name}>
                {b.name}
              </option>
            ))}
          </select>
        )}
        <input
          type="text"
          value={rangeFilter}
          onChange={(e) => setRangeFilter(e.target.value)}
          placeholder="Filter Range (e.g. Allapalli)"
          className="input-field"
        />
        <select
          value={speciesFilter}
          onChange={(e) => setSpeciesFilter(e.target.value)}
          className="input-field"
        >
          <option value="">All Species</option>
          {speciesList.map((sp) => (
            <option key={sp._id} value={sp._id}>
              {sp.englishName} ({sp.marathiName})
            </option>
          ))}
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          title="From Date"
          className="input-field"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          title="To Date"
          className="input-field"
        />
        <button
          type="button"
          onClick={() => {
            setDistrictFilter('');
            setRangeFilter('');
            setSpeciesFilter('');
            setStartDate('');
            setEndDate('');
          }}
          className="btn-secondary"
        >
          Reset Filters
        </button>
      </div>

      {/* Headline Impact & Operational KPIs */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        <div className="card">
          <div className="text-xs font-semibold text-slate-500">Approved Plus Trees</div>
          <div className="mt-1 text-2xl font-bold text-forest-700">
            {kpis.approvedTrees ?? 0}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            of {kpis.totalTrees ?? 0} tagged
          </div>
        </div>

        <div className="card">
          <div className="text-xs font-semibold text-slate-500">Pending Verification / DCF</div>
          <div className="mt-1 text-2xl font-bold text-sky-700">
            {(kpis.taggedPendingRfo ?? 0) + (kpis.verifiedPendingDcf ?? 0)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {kpis.taggedPendingRfo ?? 0} RFO • {kpis.verifiedPendingDcf ?? 0} DCF
          </div>
        </div>

        <div className="card">
          <div className="text-xs font-semibold text-slate-500">Collection Due / Soon</div>
          <div className="mt-1 text-2xl font-bold text-amber-700">
            {kpis.collectionDueCount ?? 0}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {kpis.pctCollected12m ?? 0}% collected (12m)
          </div>
        </div>

        <div className="card">
          <div className="text-xs font-semibold text-slate-500">Seed Stock (kg)</div>
          <div className="mt-1 text-2xl font-bold text-emerald-700">
            {kpis.totalAvailableKg ?? 0}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {kpis.totalCollectedKg ?? 0} coll • {kpis.totalIssuedKg ?? 0} iss
          </div>
        </div>

        <div className="card">
          <div className="text-xs font-semibold text-slate-500">Saplings Raised</div>
          <div className="mt-1 text-2xl font-bold text-teal-700">
            {(kpis.totalSaplings ?? 0).toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            across {kpis.nurseriesCount ?? 0} nurseries
          </div>
        </div>

        <div className="card">
          <div className="text-xs font-semibold text-slate-500">Native Species Covered</div>
          <div className="mt-1 text-2xl font-bold text-slate-800">
            {kpis.nativeSpeciesCovered ?? 0}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {kpis.pendingUsersCount > 0 ? `${kpis.pendingUsersCount} staff pending` : 'Active network'}
          </div>
        </div>
      </div>

      {/* Charts Row: 12-Month Seed Collected & Pipeline Funnel */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Seed Collected — Last 12 Months (kg)
            </h2>
            <Link href="/seeds" className="text-xs font-semibold text-forest-700 hover:underline">
              View Ledger →
            </Link>
          </div>
          <div className="flex h-44 items-end gap-1.5 border-b border-slate-100 pb-2">
            {(data?.monthlySeries || []).map((m) => (
              <div key={m.label} className="flex flex-1 flex-col items-center justify-end gap-1">
                <span className="text-[10px] font-semibold text-slate-600">
                  {m.kg > 0 ? m.kg : ''}
                </span>
                <div
                  className="w-full max-w-[26px] rounded-t-md bg-forest-600 transition-all"
                  style={{ height: `${Math.max(4, Math.round((m.kg / maxMonthlyKg) * 120))}px` }}
                  title={`${m.label}: ${m.kg} kg`}
                />
                <span className="text-[9px] text-slate-500">{m.label.split(' ')[0]}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Traceability Pipeline Funnel</h2>
            <Link href="/trees" className="text-xs font-semibold text-forest-700 hover:underline">
              Tree Register →
            </Link>
          </div>
          <div className="space-y-3">
            {(data?.funnel || []).map((f) => (
              <div key={f.stage} className="space-y-1">
                <div className="flex justify-between text-xs font-semibold text-slate-700">
                  <span>{lang === 'mr' ? f.stageMr : f.stage}</span>
                  <span>{f.count}</span>
                </div>
                <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                  <div
                    className="h-full rounded-full bg-forest-600"
                    style={{ width: `${Math.max(5, Math.round((f.count / maxFunnel) * 100))}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Needs-Attention Flags + Quick Map */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-base font-bold text-slate-900">
              <AlertTriangle className="h-4 w-4 text-amber-600" />
              Needs Attention ({data?.flags?.length ?? 0})
            </h2>
            <span className="text-xs text-slate-500">Sorted High → Low</span>
          </div>
          {loading ? (
            <p className="text-sm text-slate-500">{t.common.loading}</p>
          ) : (data?.flags || []).length === 0 ? (
            <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
              No active attention flags in your jurisdiction.
            </div>
          ) : (
            <div className="max-h-80 space-y-2.5 overflow-y-auto pr-1">
              {data.flags.map((flag) => (
                <div
                  key={flag.id}
                  className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/60 p-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <StatusPill value={flag.severity} type="severity" />
                      <span className="text-xs font-bold text-slate-700">{flag.entityCode}</span>
                    </div>
                    <p className="text-sm font-medium text-slate-800">
                      {lang === 'mr' ? flag.titleMr : flag.title}
                    </p>
                    <p className="text-xs text-slate-500">
                      {flag.district} {flag.range ? `• ${flag.range}` : ''}
                    </p>
                  </div>
                  <Link
                    href={flag.entityType === 'TREE' ? `/trees/${flag.entityId}` : '/seeds'}
                    className="inline-flex h-9 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-forest-700 hover:bg-forest-50"
                  >
                    Open <ArrowRight className="h-3 w-3" />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="card space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">Jurisdiction Map Overview</h2>
            <Link href="/map" className="text-xs font-semibold text-forest-700 hover:underline">
              Full Layer Map →
            </Link>
          </div>
          <LeafletMap
            boundaries={boundaries}
            trees={mapTrees}
            nurseries={nurseries}
            heightClass="h-[320px]"
          />
        </div>
      </div>

      {/* Tables: Seed Availability by Species & Location Summary */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <div className="card overflow-x-auto">
          <h2 className="mb-3 text-base font-bold text-slate-900">Seed Availability by Species</h2>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Species</th>
                <th className="py-2 px-2">Collected</th>
                <th className="py-2 px-2">Issued</th>
                <th className="py-2 pl-2">Available</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.speciesSummary || []).map((row) => (
                <tr key={row.speciesId}>
                  <td className="py-2.5 pr-3">
                    <SpeciesBadge species={row} compact />
                  </td>
                  <td className="py-2.5 px-2 font-medium">{row.collectedKg} kg</td>
                  <td className="py-2.5 px-2 text-slate-600">{row.issuedKg} kg</td>
                  <td className="py-2.5 pl-2 font-bold text-forest-700">{row.availableKg} kg</td>
                </tr>
              ))}
              {(data?.speciesSummary || []).length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-slate-400">
                    No seed stock recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        <div className="card overflow-x-auto">
          <h2 className="mb-3 text-base font-bold text-slate-900">District & Range Summary</h2>
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">District / Range</th>
                <th className="py-2 px-2">Plus / Total</th>
                <th className="py-2 px-2">Seed Avail.</th>
                <th className="py-2 pl-2">Saplings</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.locationSummary || []).map((row) => (
                <tr key={`${row.district}-${row.range}`}>
                  <td className="py-2.5 pr-3">
                    <div className="font-semibold text-slate-800">{row.district}</div>
                    <div className="text-xs text-slate-500">{row.range}</div>
                  </td>
                  <td className="py-2.5 px-2">
                    <span className="font-bold text-forest-700">{row.approvedTrees}</span> /{' '}
                    {row.totalTrees}
                  </td>
                  <td className="py-2.5 px-2">{row.availableKg} kg</td>
                  <td className="py-2.5 pl-2 font-semibold text-teal-700">
                    {row.saplings.toLocaleString()}
                  </td>
                </tr>
              ))}
              {(data?.locationSummary || []).length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-slate-400">
                    No district activity yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </AppShell>
  );
}
