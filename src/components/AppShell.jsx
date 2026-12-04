'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  TreePine,
  Camera,
  Map as MapIcon,
  CheckSquare,
  ShieldCheck,
  CalendarClock,
  Sprout,
  PackageCheck,
  Warehouse,
  Send,
  FileSpreadsheet,
  BookOpen,
  Sliders,
  Database,
  Users,
  CloudUpload,
  UserCheck,
  LogOut,
  Menu,
  X,
  Wifi,
  WifiOff,
  Languages,
} from 'lucide-react';
import { useAuth } from '@/components/AuthContext';
import { useLang } from '@/i18n/LanguageContext';
import PwaInstallButton from '@/components/PwaInstallButton';
import { getOfflineQueue, syncOfflineQueue } from '@/lib/offlineQueue';

export default function AppShell({ children }) {
  const { user, loading, logout } = useAuth();
  const { lang, toggleLang, t } = useLang();
  const pathname = usePathname();
  const router = useRouter();

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isOnline, setIsOnline] = useState(true);
  const [pendingSyncCount, setPendingSyncCount] = useState(0);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    if (!loading && !user) {
      router.push('/login');
    }
  }, [loading, user, router]);

  useEffect(() => {
    const updateStatus = () => setIsOnline(navigator.onLine);
    updateStatus();
    window.addEventListener('online', updateStatus);
    window.addEventListener('offline', updateStatus);

    const refreshQueue = async () => {
      try {
        const items = await getOfflineQueue();
        setPendingSyncCount(items.filter((i) => i.status !== 'SYNCED').length);
      } catch {
        // ignore
      }
    };
    refreshQueue();
    const timer = setInterval(refreshQueue, 4000);

    return () => {
      window.removeEventListener('online', updateStatus);
      window.removeEventListener('offline', updateStatus);
      clearInterval(timer);
    };
  }, []);

  const handleQuickSync = async () => {
    setSyncing(true);
    try {
      await syncOfflineQueue();
      const items = await getOfflineQueue();
      setPendingSyncCount(items.filter((i) => i.status !== 'SYNCED').length);
    } finally {
      setSyncing(false);
    }
  };

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#f7faf7]">
        <div className="flex items-center gap-3 rounded-2xl border border-emerald-950/10 bg-white px-6 py-4 shadow-sm">
          <TreePine className="h-6 w-6 animate-pulse text-forest-700" />
          <span className="text-sm font-semibold text-slate-700">{t.common.loading}</span>
        </div>
      </div>
    );
  }

  const role = user.role;
  const approved = user.status === 'APPROVED';

  const navGroups = [
    {
      title: lang === 'mr' ? 'मुख्य कार्ये' : 'Field & Overview',
      items: [
        { href: '/', label: t.nav.dashboard, icon: LayoutDashboard, show: true },
        {
          href: '/trees/capture',
          label: t.nav.captureTree,
          icon: Camera,
          show: approved && ['BEAT_GUARD', 'FORESTER', 'RFO', 'ADMIN'].includes(role),
        },
        { href: '/trees', label: t.nav.trees, icon: TreePine, show: true },
        { href: '/map', label: t.nav.map, icon: MapIcon, show: true },
        { href: '/sync', label: t.nav.syncQueue, icon: CloudUpload, show: true, badge: pendingSyncCount },
        { href: '/profile', label: lang === 'mr' ? 'प्रोफाइल व बदली' : 'Profile & Transfer', icon: UserCheck, show: true },
      ],
    },
    {
      title: lang === 'mr' ? 'पडताळणी व मंजुरी' : 'Verification & Approvals',
      items: [
        {
          href: '/queues/verify',
          label: t.nav.verifyQueue,
          icon: CheckSquare,
          show: approved && ['RFO', 'ADMIN'].includes(role),
        },
        {
          href: '/queues/approve',
          label: t.nav.approveQueue,
          icon: ShieldCheck,
          show: approved && ['DCF', 'ADMIN'].includes(role),
        },
        {
          href: '/approvals/users',
          label: t.nav.approvals,
          icon: Users,
          show: approved && ['RFO', 'ACF', 'DCF', 'ADMIN'].includes(role),
        },
      ],
    },
    {
      title: lang === 'mr' ? 'बियाणे व रोपवाटिका' : 'Seed & Nursery Chain',
      items: [
        { href: '/reminders', label: t.nav.reminders, icon: CalendarClock, show: true },
        {
          href: '/seeds/collect',
          label: t.nav.collectSeed,
          icon: PackageCheck,
          show: approved && ['BEAT_GUARD', 'FORESTER', 'RFO', 'ADMIN'].includes(role),
        },
        { href: '/seeds', label: t.nav.seedLots, icon: Warehouse, show: true },
        {
          href: '/seeds/issue',
          label: t.nav.issueSeed,
          icon: Send,
          show: approved && ['RFO', 'DCF', 'ADMIN'].includes(role),
        },
        { href: '/nurseries', label: t.nav.nurseries, icon: Sprout, show: true },
        {
          href: '/saplings',
          label: t.nav.saplings,
          icon: Sprout,
          show: ['BEAT_GUARD', 'FORESTER', 'RFO', 'DCF', 'ADMIN'].includes(role),
        },
        { href: '/reports', label: t.nav.reports, icon: FileSpreadsheet, show: true },
      ],
    },
    {
      title: lang === 'mr' ? 'प्रशासन' : 'Administration',
      items: [
        {
          href: '/admin/users',
          label: lang === 'mr' ? 'वापरकर्ते व रोल' : 'Users & Roles',
          icon: Users,
          show: approved && role === 'ADMIN',
        },
        {
          href: '/admin/species',
          label: t.nav.species,
          icon: BookOpen,
          show: true,
        },
        {
          href: '/admin/rules',
          label: t.nav.rules,
          icon: Sliders,
          show: approved && ['DCF', 'ADMIN'].includes(role),
        },
        {
          href: '/admin/master',
          label: t.nav.masterAdmin,
          icon: Database,
          show: approved && role === 'ADMIN',
        },
      ],
    },
  ];

  const isActive = (href) => (href === '/' ? pathname === '/' : pathname.startsWith(href));

  const handleNavClick = (e, href, closeDrawer = false) => {
    if (closeDrawer) setMobileMenuOpen(false);
    if (typeof navigator !== 'undefined' && !navigator.onLine) {
      e.preventDefault();
      window.location.assign(href);
    }
  };

  return (
    <div className="min-h-screen bg-[#f7faf7] text-slate-900 pb-20 lg:pb-0">
      {/* Top Header */}
      <header className="no-print sticky top-0 z-30 border-b border-emerald-950/10 bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Link href="/" className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-forest-700 text-white shadow-sm">
                <TreePine className="h-5 w-5" />
              </div>
              <div>
                <div className="text-sm font-bold leading-tight text-slate-900 sm:text-base">
                  {t.appName}
                </div>
                <div className="text-[11px] font-medium text-forest-700">{t.appSubtitle}</div>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            <PwaInstallButton />

            {/* Online/Offline Pill */}
            <button
              type="button"
              onClick={pendingSyncCount > 0 ? handleQuickSync : undefined}
              title={pendingSyncCount > 0 ? 'Click to sync offline records' : undefined}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                isOnline
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                  : 'border-amber-300 bg-amber-50 text-amber-800'
              }`}
            >
              {isOnline ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
              <span>{isOnline ? t.common.online : t.common.offline}</span>
              {pendingSyncCount > 0 && (
                <span className="ml-1 rounded-full bg-amber-600 px-1.5 py-0.5 text-[10px] text-white">
                  {syncing ? '...' : `${pendingSyncCount} queued`}
                </span>
              )}
            </button>

            {/* EN / Marathi Switch */}
            <button
              type="button"
              onClick={toggleLang}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 hover:bg-slate-50"
            >
              <Languages className="h-4 w-4 text-forest-700" />
              <span>{lang === 'en' ? 'मराठी' : 'EN'}</span>
            </button>

            {/* User Badge (links to Profile & Transfer) */}
            <Link
              href="/profile"
              className="hidden md:flex flex-col items-end text-right leading-tight hover:opacity-80"
            >
              <span className="text-xs font-bold text-slate-900">{user.name}</span>
              <span className="text-[11px] text-slate-500">
                {t.roles?.[role] || role}
                {user.jurisdiction?.district ? ` • ${user.jurisdiction.district}` : ''}
                {user.jurisdiction?.range ? ` / ${user.jurisdiction.range}` : ''}
              </span>
            </Link>

            <button
              type="button"
              onClick={logout}
              title={t.nav.logout}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 hover:bg-red-50 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Pending Account Notice */}
      {user.status === 'PENDING' && (
        <div className="no-print border-b border-amber-200 bg-amber-50 px-4 py-2.5 text-center text-xs font-medium text-amber-900">
          {t.common.pendingBanner}
        </div>
      )}

      {/* Main Layout */}
      <div className="mx-auto flex max-w-7xl gap-6 px-4 py-5">
        {/* Desktop Sidebar */}
        <aside className="no-print hidden w-64 shrink-0 lg:block">
          <nav className="sticky top-20 space-y-5 rounded-2xl border border-emerald-950/10 bg-white p-4 shadow-sm">
            {navGroups.map((grp) => {
              const visible = grp.items.filter((i) => i.show);
              if (visible.length === 0) return null;
              return (
                <div key={grp.title}>
                  <div className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                    {grp.title}
                  </div>
                  <div className="space-y-1">
                    {visible.map((item) => {
                      const Icon = item.icon;
                      const active = isActive(item.href);
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          onClick={(e) => handleNavClick(e, item.href)}
                          className={`flex min-h-[42px] items-center justify-between rounded-xl px-3 py-2 text-sm font-medium transition ${
                            active
                              ? 'bg-forest-50 text-forest-800 font-semibold border border-forest-200'
                              : 'text-slate-700 hover:bg-slate-50'
                          }`}
                        >
                          <span className="flex items-center gap-2.5">
                            <Icon className={`h-4 w-4 ${active ? 'text-forest-700' : 'text-slate-500'}`} />
                            {item.label}
                          </span>
                          {item.badge > 0 && (
                            <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                              {item.badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </nav>
        </aside>

        {/* Page Content */}
        <main className="min-w-0 flex-1 space-y-5">{children}</main>
      </div>

      {/* Mobile Slide-Over Drawer */}
      {mobileMenuOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative z-10 flex h-full w-72 flex-col overflow-y-auto bg-white p-4 shadow-xl">
            <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <div className="font-bold text-slate-900">{user.name}</div>
                <div className="text-xs text-slate-500">
                  {t.roles?.[role]} {user.jurisdiction?.district ? `• ${user.jurisdiction.district}` : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="space-y-4">
              {navGroups.map((grp) => {
                const visible = grp.items.filter((i) => i.show);
                if (visible.length === 0) return null;
                return (
                  <div key={grp.title}>
                    <div className="mb-1 px-2 text-[11px] font-bold uppercase text-slate-400">
                      {grp.title}
                    </div>
                    <div className="space-y-1">
                      {visible.map((item) => {
                        const Icon = item.icon;
                        const active = isActive(item.href);
                        return (
                          <Link
                            key={item.href}
                            href={item.href}
                            onClick={(e) => handleNavClick(e, item.href, true)}
                            className={`flex min-h-[44px] items-center justify-between rounded-xl px-3 py-2 text-sm font-medium ${
                              active ? 'bg-forest-50 text-forest-800 font-semibold' : 'text-slate-700'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <Icon className="h-4 w-4" />
                              {item.label}
                            </span>
                            {item.badge > 0 && (
                              <span className="rounded-full bg-amber-600 px-2 py-0.5 text-[10px] font-bold text-white">
                                {item.badge}
                              </span>
                            )}
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Mobile Bottom Navigation */}
      <nav
        className="no-print fixed bottom-0 left-0 right-0 z-30 flex items-center justify-around border-t border-slate-200 bg-white pt-1.5 lg:hidden"
        style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
      >
        <Link
          href="/"
          onClick={(e) => handleNavClick(e, '/')}
          className={`flex min-h-[44px] flex-col items-center justify-center px-3 text-[11px] font-medium ${
            pathname === '/' ? 'text-forest-700 font-bold' : 'text-slate-600'
          }`}
        >
          <LayoutDashboard className="h-5 w-5" />
          <span>{t.nav.dashboard}</span>
        </Link>
        {approved && ['BEAT_GUARD', 'FORESTER', 'RFO', 'ADMIN'].includes(role) ? (
          <Link
            href="/trees/capture"
            onClick={(e) => handleNavClick(e, '/trees/capture')}
            className={`flex min-h-[44px] flex-col items-center justify-center px-3 text-[11px] font-medium ${
              pathname.startsWith('/trees/capture') ? 'text-forest-700 font-bold' : 'text-slate-600'
            }`}
          >
            <Camera className="h-5 w-5" />
            <span>{t.nav.captureTree}</span>
          </Link>
        ) : (
          <Link
            href="/trees"
            onClick={(e) => handleNavClick(e, '/trees')}
            className={`flex min-h-[44px] flex-col items-center justify-center px-3 text-[11px] font-medium ${
              pathname.startsWith('/trees') ? 'text-forest-700 font-bold' : 'text-slate-600'
            }`}
          >
            <TreePine className="h-5 w-5" />
            <span>{t.nav.trees}</span>
          </Link>
        )}
        <Link
          href="/reminders"
          onClick={(e) => handleNavClick(e, '/reminders')}
          className={`flex min-h-[44px] flex-col items-center justify-center px-3 text-[11px] font-medium ${
            pathname.startsWith('/reminders') ? 'text-forest-700 font-bold' : 'text-slate-600'
          }`}
        >
          <CalendarClock className="h-5 w-5" />
          <span>{lang === 'mr' ? 'दिनदर्शिका' : 'Calendar'}</span>
        </Link>
        <Link
          href="/sync"
          onClick={(e) => handleNavClick(e, '/sync')}
          className={`flex min-h-[44px] flex-col items-center justify-center px-3 text-[11px] font-medium ${
            pathname.startsWith('/sync') ? 'text-forest-700 font-bold' : 'text-slate-600'
          }`}
        >
          <CloudUpload className="h-5 w-5" />
          <span>{lang === 'mr' ? 'सिंक' : 'Sync'}</span>
        </Link>
      </nav>
    </div>
  );
}
