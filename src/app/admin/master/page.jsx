'use client';

import { useState } from 'react';
import { Database, Trash2, Upload } from 'lucide-react';
import AppShell from '@/components/AppShell';

export default function AdminMasterDataPage() {
  const [geojsonText, setGeojsonText] = useState('');
  const [defaultLevel, setDefaultLevel] = useState('RANGE');
  const [districtName, setDistrictName] = useState('');
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const handleSeedDemo = async () => {
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/seed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'SEED_DEMO' }),
    });
    const data = await res.json();
    if (!res.ok) return setErr(data.error || 'Failed');
    setMsg(data.message);
  };

  const handleClearSample = async () => {
    if (!confirmClear) {
      setErr('Check the confirmation box before clearing all sample records.');
      return;
    }
    setMsg('');
    setErr('');
    const res = await fetch('/api/admin/seed', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'CLEAR_SAMPLE', confirm: true }),
    });
    const data = await res.json();
    if (!res.ok) return setErr(data.error || 'Failed');
    setMsg(data.message);
    setConfirmClear(false);
  };

  const handleImportGeoJson = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');
    try {
      const parsed = JSON.parse(geojsonText);
      const res = await fetch('/api/boundaries', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...parsed, defaultLevel, districtName }),
      });
      const data = await res.json();
      if (!res.ok) return setErr(data.error || 'Import failed');
      setMsg(`Imported ${data.imported} boundary polygons.`);
      setGeojsonText('');
    } catch (parseErr) {
      setErr(`Invalid GeoJSON: ${parseErr.message}`);
    }
  };

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Admin Master Data & Boundaries</h1>
        <p className="text-sm text-slate-500">
          Import official division/range/beat GeoJSON boundaries and manage sample demonstration data.
        </p>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <form onSubmit={handleImportGeoJson} className="card space-y-3">
          <h2 className="text-base font-bold text-slate-900">Import GeoJSON Boundaries</h2>
          <div className="grid grid-cols-2 gap-3">
            <select
              value={defaultLevel}
              onChange={(e) => setDefaultLevel(e.target.value)}
              className="input-field"
            >
              <option value="DISTRICT">District</option>
              <option value="DIVISION">Division</option>
              <option value="RANGE">Range</option>
              <option value="BEAT">Beat</option>
            </select>
            <input
              type="text"
              placeholder="Parent District Name"
              value={districtName}
              onChange={(e) => setDistrictName(e.target.value)}
              className="input-field"
            />
          </div>
          <textarea
            rows={6}
            required
            placeholder='Paste GeoJSON FeatureCollection {"type":"FeatureCollection","features":[...]}'
            value={geojsonText}
            onChange={(e) => setGeojsonText(e.target.value)}
            className="input-field font-mono text-xs"
          />
          <button type="submit" className="btn-primary">
            <Upload className="h-4 w-4" /> Import Boundaries
          </button>
        </form>

        <div className="card space-y-5">
          <div>
            <h2 className="text-base font-bold text-slate-900">Sample / Demo Dataset Controls</h2>
            <p className="mt-1 text-xs text-slate-500">
              Load realistic sample trees, seed lots, nurseries, and officers for training, or wipe all sample records before production launch.
            </p>
          </div>

          <button type="button" onClick={handleSeedDemo} className="btn-secondary w-full">
            <Database className="h-4 w-4 text-forest-700" /> Load / Restore Demo Sample Data
          </button>

          <div className="space-y-3 rounded-xl border border-red-200 bg-red-50/60 p-4">
            <label className="flex items-center gap-2 text-xs font-semibold text-red-900">
              <input
                type="checkbox"
                checked={confirmClear}
                onChange={(e) => setConfirmClear(e.target.checked)}
                className="h-4 w-4 accent-red-600"
              />
              Confirm: Remove all records marked as sample/demo (preserves species, 36 districts & admin)
            </label>
            <button type="button" onClick={handleClearSample} className="btn-danger w-full">
              <Trash2 className="h-4 w-4" /> Remove All Sample Data
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
