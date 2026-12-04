'use client';

import { useEffect, useState } from 'react';
import { UserPlus, Trash2, Edit3, Search, X } from 'lucide-react';
import AppShell from '@/components/AppShell';
import StatusPill from '@/components/StatusPill';
import { useLang } from '@/i18n/LanguageContext';
import { MAHARASHTRA_DISTRICTS_36 } from '@/data/maharashtraBoundaries';

const DISTRICTS = [...MAHARASHTRA_DISTRICTS_36].sort((a, b) => a.name.localeCompare(b.name));

const EMPTY_FORM = {
  name: '',
  email: '',
  mobile: '',
  password: '',
  role: 'BEAT_GUARD',
  status: 'APPROVED',
  district: 'Gadchiroli',
  range: '',
  beat: '',
};

export default function AdminUsersPage() {
  const { t } = useLang();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      if (roleFilter) params.set('role', roleFilter);
      const res = await fetch(`/api/admin/users?${params.toString()}`);
      if (res.ok) setUsers((await res.json()).users || []);
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, [roleFilter]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMsg('');
    setErr('');

    const method = editingId ? 'PATCH' : 'POST';
    const payload = editingId
      ? {
          id: editingId,
          name: form.name,
          mobile: form.mobile,
          role: form.role,
          status: form.status,
          district: form.district,
          range: form.range,
          beat: form.beat,
          newPassword: form.password || undefined,
        }
      : form;

    const res = await fetch('/api/admin/users', {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Failed to save user');
      return;
    }

    setMsg(
      editingId
        ? `Updated ${data.user.name} (${data.user.role}).`
        : `Created ${data.user.name} (${data.user.role}) — ready to sign in!`
    );
    setEditingId(null);
    setForm(EMPTY_FORM);
    load();
  };

  const startEdit = (u) => {
    setEditingId(u._id);
    setForm({
      name: u.name,
      email: u.email,
      mobile: u.mobile || '',
      password: '',
      role: u.role,
      status: u.status,
      district: u.jurisdiction?.district || '',
      range: u.jurisdiction?.range || '',
      beat: u.jurisdiction?.beat || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDelete = async (u) => {
    if (!window.confirm(`Remove user ${u.name} (${u.email}) permanently?`)) return;
    setMsg('');
    setErr('');
    const res = await fetch(`/api/admin/users?id=${u._id}`, { method: 'DELETE' });
    const data = await res.json();
    if (!res.ok) {
      setErr(data.error || 'Delete failed');
      return;
    }
    setMsg(`Removed user ${u.email}.`);
    load();
  };

  return (
    <AppShell>
      <div>
        <h1 className="text-2xl font-bold text-slate-900">User & Role Management (Admin)</h1>
        <p className="text-sm text-slate-500">
          Directly create officers and field staff with assigned roles and jurisdictions, edit permissions, or remove accounts.
        </p>
      </div>

      {err && <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{err}</div>}
      {msg && <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-800">{msg}</div>}

      {/* Create / Edit User Form */}
      <form onSubmit={handleSubmit} className="card grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4 flex items-center justify-between">
          <span className="text-base font-bold text-slate-900">
            {editingId ? `Edit User (${form.email})` : 'Create New Officer / Staff Account'}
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

        <div>
          <label className="label-text">Full Name</label>
          <input
            type="text"
            required
            value={form.name}
            onChange={(e) => setForm({ ...form, name: e.target.value })}
            placeholder="e.g. Vikram Patil"
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">Email (Login ID)</label>
          <input
            type="email"
            required
            disabled={Boolean(editingId)}
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="officer@mahaforest.gov.in"
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">
            {editingId ? 'New Password (optional)' : 'Password (min 6 chars)'}
          </label>
          <input
            type="password"
            required={!editingId}
            minLength={editingId ? undefined : 6}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="••••••"
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">Mobile</label>
          <input
            type="tel"
            value={form.mobile}
            onChange={(e) => setForm({ ...form, mobile: e.target.value })}
            placeholder="98XXXXXXXX"
            className="input-field"
          />
        </div>

        <div>
          <label className="label-text">Role</label>
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="input-field"
          >
            <option value="BEAT_GUARD">Beat Guard (वनरक्षक)</option>
            <option value="FORESTER">Forester (वनपाल)</option>
            <option value="RFO">RFO (वनक्षेत्रपाल)</option>
            <option value="ACF">ACF (सहाय्यक वनसंरक्षक)</option>
            <option value="DCF">DCF (उपवनसंरक्षक)</option>
            <option value="ADMIN">Administrator (राज्य प्रशासक)</option>
          </select>
        </div>

        <div>
          <label className="label-text">Account Status</label>
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
            className="input-field"
          >
            <option value="APPROVED">Approved (Active)</option>
            <option value="PENDING">Pending</option>
            <option value="INACTIVE">Inactive</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>

        <div>
          <label className="label-text">District</label>
          <select
            value={form.role === 'ADMIN' ? '' : form.district}
            disabled={form.role === 'ADMIN'}
            required={form.role !== 'ADMIN'}
            onChange={(e) => setForm({ ...form, district: e.target.value })}
            className="input-field"
          >
            <option value="">{form.role === 'ADMIN' ? 'All Maharashtra' : 'Select District'}</option>
            {DISTRICTS.map((d) => (
              <option key={d.code} value={d.name}>
                {d.name} ({d.nameMr})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="label-text">Range / Beat</label>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              disabled={form.role === 'ADMIN'}
              value={form.range}
              onChange={(e) => setForm({ ...form, range: e.target.value })}
              placeholder="Range"
              className="input-field"
            />
            <input
              type="text"
              disabled={form.role === 'ADMIN'}
              value={form.beat}
              onChange={(e) => setForm({ ...form, beat: e.target.value })}
              placeholder="Beat"
              className="input-field"
            />
          </div>
        </div>

        <div className="sm:col-span-2 lg:col-span-4 flex justify-end">
          <button type="submit" className="btn-primary">
            <UserPlus className="h-4 w-4" />
            {editingId ? 'Save User Changes' : 'Create Approved User'}
          </button>
        </div>
      </form>

      {/* Filters & User Directory */}
      <div className="card flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && load()}
            placeholder="Search by name, email, district, range..."
            className="input-field pl-10"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="input-field sm:w-48"
        >
          <option value="">All Roles</option>
          <option value="BEAT_GUARD">Beat Guard</option>
          <option value="FORESTER">Forester</option>
          <option value="RFO">RFO</option>
          <option value="ACF">ACF</option>
          <option value="DCF">DCF</option>
          <option value="ADMIN">Admin</option>
        </select>
        <button type="button" onClick={load} className="btn-secondary">
          Search
        </button>
      </div>

      <div className="card overflow-x-auto">
        {loading ? (
          <p className="py-4 text-sm text-slate-500">Loading users...</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="py-2 pr-3">Name & Email</th>
                <th className="py-2 px-3">Role</th>
                <th className="py-2 px-3">Jurisdiction</th>
                <th className="py-2 px-3">Status</th>
                <th className="py-2 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((u) => (
                <tr key={u._id}>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-slate-900">{u.name}</div>
                    <div className="text-xs text-slate-500">
                      {u.email} {u.mobile ? `• ${u.mobile}` : ''}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-xs font-semibold text-slate-700">
                    {t.roles?.[u.role] || u.role}
                  </td>
                  <td className="py-2.5 px-3 text-xs text-slate-600">
                    {u.role === 'ADMIN'
                      ? 'All Maharashtra'
                      : `${u.jurisdiction?.district || '-'} / ${u.jurisdiction?.range || '-'} / ${u.jurisdiction?.beat || '-'}`}
                  </td>
                  <td className="py-2.5 px-3">
                    <StatusPill value={u.status} />
                  </td>
                  <td className="py-2.5 pl-3 text-right">
                    <div className="inline-flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => startEdit(u)}
                        className="btn-secondary px-2.5 py-1 text-xs"
                      >
                        <Edit3 className="h-3.5 w-3.5 text-forest-700" /> Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(u)}
                        className="btn-secondary px-2.5 py-1 text-xs text-red-700"
                      >
                        <Trash2 className="h-3.5 w-3.5" /> Remove
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </AppShell>
  );
}
