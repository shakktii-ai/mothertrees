'use client';

import { useEffect, useState } from 'react';
import { Search, Plus, Check, Ban, Edit3, X, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import SpeciesBadge from '@/components/SpeciesBadge';
import { useAuth } from '@/components/AuthContext';

const EMPTY_FORM = {
  code: '',
  botanicalName: '',
  englishName: '',
  marathiName: '',
  family: '',
  monthsCsv: '1,2,3',
  isShortViability: false,
};

export default function SpeciesMasterPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN' && user?.status === 'APPROVED';

  const [species, setSpecies] = useState([]);
  const [q, setQ] = useState('');
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async (query = q) => {
    setLoading(true);
    try {
      const res = await fetch(
        `/api/species?includeInactive=true&q=${encodeURIComponent(query)}`
      );
      if (res.ok) setSpecies((await res.json()).species || []);
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load('');
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const collectionMonths = form.monthsCsv
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((m) => m >= 1 && m <= 12);

    const method = editingId ? 'PATCH' : 'POST';
    const payload = editingId
      ? { id: editingId, ...form, collectionMonths }
      : { ...form, collectionMonths };

    const res = await fetch('/api/species', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Failed to save species');
      return;
    }
    setMsg(editingId ? `Updated ${data.species.englishName}.` : `Added ${data.species.englishName}.`);
    setEditingId(null);
    setForm(EMPTY_FORM);
    load();
  };

  const startEdit = (sp) => {
    setEditingId(sp._id);
    setForm({
      code: sp.code,
      botanicalName: sp.botanicalName,
      englishName: sp.englishName,
      marathiName: sp.marathiName,
      family: sp.family,
      monthsCsv: (sp.collectionMonths || []).join(','),
      isShortViability: Boolean(sp.isShortViability),
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleActive = async (sp) => {
    await fetch('/api/species', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: sp._id, isActive: !sp.isActive }),
    });
    load();
  };

  const handleDelete = async (sp) => {
    if (!window.confirm(`Delete species ${sp.englishName} (${sp.code})?`)) return;
    const res = await fetch(`/api/species?id=${sp._id}`, { method: 'DELETE' });
    if (res.ok) {
      setMsg(`Deleted species ${sp.englishName}.`);
      load();
    }
  };

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">
          Maharashtra Species Master ({species.length})
        </h1>
        <p className="text-sm text-slate-500">
          Fuzzy trilingual search across Botanical, English, and Marathi names.
        </p>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      <div className="card flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load(q)}
            placeholder="Fuzzy search e.g. Teak, साग, Tectona (typo-tolerant)..."
            className="input-field pl-10"
          />
        </div>
        <button type="button" onClick={() => load(q)} className="btn-primary">
          Search
        </button>
      </div>

      {isAdmin && (
        <form onSubmit={handleSubmit} className="card grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3 flex items-center justify-between">
            <span className="text-sm font-bold text-slate-900">
              {editingId ? `Edit Species (${form.code})` : 'Add New Species'}
            </span>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setForm(EMPTY_FORM);
                }}
                className="btn-secondary px-3 py-1 text-xs"
              >
                <X className="h-3.5 w-3.5" /> Cancel Edit
              </button>
            )}
          </div>
          <input
            type="text"
            required
            disabled={Boolean(editingId)}
            placeholder="Code (e.g. MH-SP101)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            required
            placeholder="Botanical Name"
            value={form.botanicalName}
            onChange={(e) => setForm({ ...form, botanicalName: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            required
            placeholder="English Name"
            value={form.englishName}
            onChange={(e) => setForm({ ...form, englishName: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            required
            placeholder="Marathi Name (मराठी)"
            value={form.marathiName}
            onChange={(e) => setForm({ ...form, marathiName: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            required
            placeholder="Family"
            value={form.family}
            onChange={(e) => setForm({ ...form, family: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            placeholder="Season Months (e.g. 11,12,1)"
            value={form.monthsCsv}
            onChange={(e) => setForm({ ...form, monthsCsv: e.target.value })}
            className="input-field"
          />
          <label className="flex items-center gap-2 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={form.isShortViability}
              onChange={(e) => setForm({ ...form, isShortViability: e.target.checked })}
              className="h-4 w-4 accent-forest-700"
            />
            Short Viability Seed
          </label>
          <button type="submit" className="btn-primary sm:col-span-2">
            <Plus className="h-4 w-4" /> {editingId ? 'Save Species Changes' : 'Add Species'}
          </button>
        </form>
      )}

      <div className="card overflow-x-auto">
        {loading ? (
          <p className="py-4 text-sm text-slate-500">Loading species...</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Code</th>
                <th className="py-2 px-3">Trilingual Name</th>
                <th className="py-2 px-3">Family</th>
                <th className="py-2 px-3">Collection Months</th>
                <th className="py-2 px-3">Viability</th>
                {isAdmin && <th className="py-2 pl-3 text-right">Actions</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {species.map((sp) => (
                <tr key={sp._id} className={!sp.isActive ? 'opacity-50' : ''}>
                  <td className="py-2.5 pr-3 font-mono text-xs font-bold">{sp.code}</td>
                  <td className="py-2.5 px-3">
                    <SpeciesBadge species={sp} />
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600">{sp.family}</td>
                  <td className="py-2.5 px-3 text-xs">
                    {sp.collectionMonths?.length ? sp.collectionMonths.join(', ') : 'No fixed season'}
                  </td>
                  <td className="py-2.5 px-3">
                    {sp.isShortViability ? (
                      <span className="rounded-full bg-rose-100 px-2 py-0.5 text-xs font-semibold text-rose-800">
                        Short Viability
                      </span>
                    ) : (
                      <span className="text-xs text-slate-500">Standard</span>
                    )}
                  </td>
                  {isAdmin && (
                    <td className="py-2.5 pl-3 text-right">
                      <div className="inline-flex gap-1.5">
                        <button
                          type="button"
                          onClick={() => startEdit(sp)}
                          className="btn-secondary px-2.5 py-1 text-xs"
                        >
                          <Edit3 className="h-3.5 w-3.5 text-forest-700" /> Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleActive(sp)}
                          className="btn-secondary px-2.5 py-1 text-xs"
                        >
                          {sp.isActive ? (
                            <>
                              <Ban className="h-3.5 w-3.5 text-amber-600" /> Deactivate
                            </>
                          ) : (
                            <>
                              <Check className="h-3.5 w-3.5 text-emerald-700" /> Activate
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(sp)}
                          className="btn-secondary px-2.5 py-1 text-xs text-red-700"
                        >
                          <Trash2 className="h-3.5 w-3.5" /> Remove
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AppShell>
  );
}
