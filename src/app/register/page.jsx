'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TreePine, AlertCircle, Languages } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import { MAHARASHTRA_DISTRICTS_36 } from '@/data/maharashtraBoundaries';

const INITIAL_DISTRICTS = MAHARASHTRA_DISTRICTS_36.map((d) => ({
  code: d.code,
  name: d.name,
  nameMr: d.nameMr,
})).sort((a, b) => a.name.localeCompare(b.name));

export default function RegisterPage() {
  const { refreshUser } = useAuth();
  const { lang, toggleLang, t } = useLang();
  const router = useRouter();

  const [districts, setDistricts] = useState(INITIAL_DISTRICTS);
  const [form, setForm] = useState({
    name: '',
    email: '',
    mobile: '',
    password: '',
    role: 'BEAT_GUARD',
    district: 'Gadchiroli',
    range: '',
    beat: '',
  });
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    fetch('/api/boundaries?level=DISTRICT&geometry=false')
      .then((r) => r.json())
      .then((d) => {
        if (Array.isArray(d.boundaries) && d.boundaries.length > 0) {
          setDistricts(d.boundaries);
        }
      })
      .catch(() => {});
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Registration failed');
        return;
      }
      await refreshUser();
      router.push('/');
    } catch {
      setError('Network error during registration.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7faf7] px-4 py-8">
      <div className="w-full max-w-lg space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-forest-700 text-white">
              <TreePine className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-base font-bold text-slate-900">{t.appName}</h1>
              <p className="text-xs text-forest-700">{t.appSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold"
          >
            <Languages className="h-4 w-4 text-forest-700" />
            {lang === 'en' ? 'मराठी' : 'EN'}
          </button>
        </div>

        <div className="card space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {lang === 'mr' ? 'नवीन अधिकारी / कर्मचारी नोंदणी' : 'Staff Registration & Jurisdiction'}
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              {lang === 'mr'
                ? 'नोंदणीनंतर तुमचे खाते वरिष्ठ अधिकाऱ्यांच्या मंजुरीसाठी प्रलंबित राहील.'
                : 'New accounts start in Pending status until approved by your RFO, DCF, or Admin.'}
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <label className="label-text">Full Name</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="input-field"
                placeholder="e.g. Mahesh Madavi"
              />
            </div>

            <div>
              <label className="label-text">Email</label>
              <input
                type="email"
                required
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                className="input-field"
                placeholder="name@mahaforest.gov.in"
              />
            </div>

            <div>
              <label className="label-text">Mobile Number</label>
              <input
                type="tel"
                value={form.mobile}
                onChange={(e) => setForm({ ...form, mobile: e.target.value })}
                className="input-field"
                placeholder="98XXXXXXXX"
              />
            </div>

            <div>
              <label className="label-text">Password (min 6 chars)</label>
              <input
                type="password"
                required
                minLength={6}
                value={form.password}
                onChange={(e) => setForm({ ...form, password: e.target.value })}
                className="input-field"
              />
            </div>

            <div>
              <label className="label-text">Requested Role</label>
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
              </select>
            </div>

            <div>
              <label className="label-text">{t.common.district}</label>
              <select
                value={form.district}
                onChange={(e) => setForm({ ...form, district: e.target.value })}
                className="input-field"
                required
              >
                <option value="">Select District</option>
                {districts.map((d) => (
                  <option key={d.code} value={d.name}>
                    {d.name} ({d.nameMr})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="label-text">{t.common.range}</label>
              <input
                type="text"
                value={form.range}
                onChange={(e) => setForm({ ...form, range: e.target.value })}
                className="input-field"
                placeholder="e.g. Allapalli"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="label-text">{t.common.beat}</label>
              <input
                type="text"
                value={form.beat}
                onChange={(e) => setForm({ ...form, beat: e.target.value })}
                className="input-field"
                placeholder="e.g. Allapalli North"
              />
            </div>

            <div className="sm:col-span-2 pt-1">
              <button type="submit" disabled={submitting} className="btn-primary w-full">
                {submitting ? t.common.loading : 'Submit Registration'}
              </button>
            </div>
          </form>

          <div className="border-t border-slate-100 pt-3 text-center text-sm text-slate-600">
            Already registered?{' '}
            <Link href="/login" className="font-semibold text-forest-700 hover:underline">
              Sign In
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
