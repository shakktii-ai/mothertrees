'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { TreePine, Mail, Lock, Languages, AlertCircle } from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import PwaInstallButton from '@/components/PwaInstallButton';

export default function LoginPage() {
  const { refreshUser } = useAuth();
  const { lang, toggleLang, t } = useLang();
  const router = useRouter();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Sign in failed');
        return;
      }
      await refreshUser();
      router.push('/');
    } catch {
      setError('Network error. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#f7faf7] px-4 py-8">
      <div className="w-full max-w-md space-y-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-forest-700 text-white shadow-sm">
              <TreePine className="h-6 w-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-slate-900">{t.appName}</h1>
              <p className="text-xs font-medium text-forest-700">{t.appSubtitle}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleLang}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-sm"
          >
            <Languages className="h-4 w-4 text-forest-700" />
            {lang === 'en' ? 'मराठी' : 'EN'}
          </button>
        </div>

        <div className="card space-y-5">
          <div>
            <h2 className="text-xl font-bold text-slate-900">
              {lang === 'mr' ? 'खात्यात प्रवेश करा' : 'Officer & Staff Sign In'}
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              {lang === 'mr'
                ? 'तुमचा नोंदणीकृत ईमेल आणि पासवर्ड वापरा.'
                : 'Use your registered department email and password.'}
            </p>
          </div>

          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="label-text">Email</label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@mahaforest.gov.in"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <div>
              <label className="label-text">Password</label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3.5 top-3.5 h-4 w-4 text-slate-400" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="input-field pl-10"
                />
              </div>
            </div>

            <button type="submit" disabled={submitting} className="btn-primary w-full">
              {submitting
                ? t.common.loading
                : lang === 'mr'
                ? 'लॉगिन करा'
                : 'Sign In'}
            </button>
          </form>

          <div className="border-t border-slate-100 pt-4 space-y-3 text-center text-xs text-slate-500">
            <PwaInstallButton fullWidth />
            <div>
              {lang === 'mr'
                ? 'नवीन खात्यासाठी किंवा रोलसाठी State Administrator शी संपर्क साधा.'
                : 'Accounts and roles are provisioned directly by the State Administrator.'}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
