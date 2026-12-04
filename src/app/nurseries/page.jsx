'use client';

import { useEffect, useState } from 'react';
import { Plus, Sprout, Trash2 } from 'lucide-react';
import AppShell from '@/components/AppShell';
import { useAuth } from '@/components/AuthContext';

export default function NurseriesDirectoryPage() {
  const { user } = useAuth();
  const [nurseries, setNurseries] = useState([]);
  const [form, setForm] = useState({
    name: '',
    code: '',
    district: '',
    range: '',
    lat: '',
    lng: '',
    capacitySaplings: '50000',
    contactPerson: '',
    contactMobile: '',
  });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    try {
      const res = await fetch('/api/nurseries');
      if (res.ok) setNurseries((await res.json()).nurseries || []);
    } catch {
      // offline fallback
    }
  };

  useEffect(() => {
    load();
  }, []);

  useEffect(() => {
    if (user?.jurisdiction?.district && !form.district) {
      setForm((f) => ({ ...f, district: user.jurisdiction.district }));
    }
  }, [user]);

  const canManage = user?.status === 'APPROVED' && ['ADMIN', 'DCF'].includes(user?.role);

  const handleAdd = async (e) => {
    e.preventDefault();
    setErr('');
    setMsg('');
    const res = await fetch('/api/nurseries', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Failed to add nursery');
      return;
    }
    setMsg(`Added nursery ${data.nursery.name}.`);
    setForm({
      ...form,
      name: '',
      code: '',
      range: '',
      lat: '',
      lng: '',
      contactPerson: '',
      contactMobile: '',
    });
    load();
  };

  const handleDelete = async (n) => {
    if (!window.confirm(`Remove nursery ${n.name} (${n.code})?`)) return;
    const res = await fetch(`/api/nurseries?id=${n._id}`, { method: 'DELETE' });
    if (res.ok) {
      setMsg(`Removed nursery ${n.name}.`);
      load();
    }
  };

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Nursery Directory</h1>
        <p className="text-sm text-slate-500">
          Geotagged Forest Department nurseries receiving certified Mother Tree seed lots.
        </p>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      {canManage && (
        <form onSubmit={handleAdd} className="card grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="sm:col-span-3 text-sm font-bold text-slate-900">Add New Nursery</div>
          <input
            type="text"
            required
            placeholder="Nursery Name"
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            required
            placeholder="Code (e.g. NUR-GAD-02)"
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            required
            placeholder="District"
            value={form.district}
            disabled={user?.role === 'DCF'}
            onChange={(e) => setForm({ ...form, district: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            placeholder="Range"
            value={form.range}
            onChange={(e) => setForm({ ...form, range: e.target.value })}
            className="input-field"
          />
          <input
            type="number"
            step="any"
            required
            placeholder="Latitude"
            value={form.lat}
            onChange={(e) => setForm({ ...form, lat: e.target.value })}
            className="input-field"
          />
          <input
            type="number"
            step="any"
            required
            placeholder="Longitude"
            value={form.lng}
            onChange={(e) => setForm({ ...form, lng: e.target.value })}
            className="input-field"
          />
          <input
            type="number"
            placeholder="Capacity (Saplings)"
            value={form.capacitySaplings}
            onChange={(e) => setForm({ ...form, capacitySaplings: e.target.value })}
            className="input-field"
          />
          <input
            type="text"
            placeholder="In-charge Name"
            value={form.contactPerson}
            onChange={(e) => setForm({ ...form, contactPerson: e.target.value })}
            className="input-field"
          />
          <button type="submit" className="btn-primary">
            <Plus className="h-4 w-4" /> Add Nursery
          </button>
        </form>
      )}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
        {nurseries.map((n) => (
          <div key={n._id} className="card space-y-2">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-base font-bold text-slate-900">{n.name}</div>
                <div className="text-xs font-semibold text-forest-700">{n.code}</div>
              </div>
              <Sprout className="h-5 w-5 text-forest-600" />
            </div>
            <div className="text-xs text-slate-600">
              District: <b>{n.district}</b> {n.range ? `• Range: ${n.range}` : ''}
            </div>
            <div className="text-xs text-slate-600">
              Capacity: <b>{(n.capacitySaplings || 0).toLocaleString()}</b> saplings
            </div>
            {n.contactPerson && (
              <div className="text-xs text-slate-500">
                Contact: {n.contactPerson} {n.contactMobile ? `(${n.contactMobile})` : ''}
              </div>
            )}
            {user?.role === 'ADMIN' && user?.status === 'APPROVED' && (
              <div className="pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => handleDelete(n)}
                  className="btn-secondary px-3 py-1 text-xs text-red-700"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove Nursery
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </AppShell>
  );
}
