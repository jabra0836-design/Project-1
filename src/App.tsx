import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Bell,
  Building2,
  CheckCheck,
  ChevronDown,
  FlaskConical,
  Globe,
  Landmark,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  Search,
  Settings,
  ShieldAlert,
  Ship,
  ShoppingBag,
  Sparkles,
  Sun,
  Users,
  X,
  CheckCircle2,
  AlertCircle,
  Info,
} from 'lucide-react';
import { ERPProvider, useERP } from './context/ERPContext';
import { getT } from './lib/i18n';
import { fmtUsd } from './lib/format';
import type { ERPView } from './types/erp';
import { BrandLogo, ErrorBoundary } from './components/UI';
import { OfflineBanner, PWAInstallButton } from './components/PWAInstallButton';
import { LoginView } from './views/LoginView';
import { DashboardView } from './views/DashboardView';
import { BranchesView } from './views/BranchesView';
import { InventoryView } from './views/InventoryView';
import { ImportsView } from './views/ImportsView';
import { SalesView } from './views/SalesView';
import { CustomersView } from './views/CustomersView';
import { FinanceView } from './views/FinanceView';
import { AIView } from './views/AIView';
import { SettingsView } from './views/SettingsView';

function roleLabel(role: string | undefined, lang: 'so' | 'en'): string {
  const map: Record<string, { so: string; en: string }> = {
    owner: { so: 'Mulkiile (Owner)', en: 'Owner' },
    general_manager: { so: 'Maamule Guud', en: 'General Manager' },
    branch_manager: { so: 'Maamule Laan', en: 'Branch Manager' },
    sales_staff: { so: 'Shaqaale Iib', en: 'Sales Staff' },
    storekeeper: { so: 'Bakhaar-haye', en: 'Storekeeper' },
    accountant: { so: 'Xisaabiye', en: 'Accountant' },
    hr_manager: { so: 'Maamule Shaqaale', en: 'HR Manager' },
    customer: { so: 'Macmiil', en: 'Customer' },
  };
  if (!role) return lang === 'so' ? 'Shaqaale' : 'Staff';
  return map[role]?.[lang] || role;
}

function ERPShell() {
  const {
    user,
    profile,
    authReady,
    isDemo,
    dataLoading,
    lang,
    setLang,
    theme,
    toggleTheme,
    selectedBranchId,
    setSelectedBranchId,
    dataset,
    toasts,
    dismissToast,
    logOut,
    enterDemoMode,
    exitDemoMode,
    markNotificationRead,
    markAllNotificationsRead,
  } = useERP();

  const t = getT(lang);

  const [view, setView] = useState<ERPView>('dashboard');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);

  const searchRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (searchRef.current && !searchRef.current.contains(target)) setSearchFocused(false);
      if (notifRef.current && !notifRef.current.contains(target)) setNotifOpen(false);
      if (profileRef.current && !profileRef.current.contains(target)) setProfileOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const unreadCount = useMemo(
    () => dataset.notifications.filter((n) => !n.isRead).length,
    [dataset.notifications],
  );

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return null;
    const rolls = dataset.rolls
      .filter(
        (r) =>
          r.rollCode.toLowerCase().includes(q) ||
          r.barcode.toLowerCase().includes(q) ||
          r.productName.toLowerCase().includes(q),
      )
      .slice(0, 4);
    const invoices = dataset.salesInvoices
      .filter(
        (i) =>
          i.invoiceNumber.toLowerCase().includes(q) ||
          i.customerName.toLowerCase().includes(q),
      )
      .slice(0, 4);
    const customers = dataset.customers
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q) ||
          (c.businessName || '').toLowerCase().includes(q),
      )
      .slice(0, 4);
    const total = rolls.length + invoices.length + customers.length;
    return { rolls, invoices, customers, total };
  }, [searchQuery, dataset.rolls, dataset.salesInvoices, dataset.customers]);

  const navGroups: { label: string; items: { id: ERPView; label: string; icon: typeof LayoutDashboard }[] }[] = [
    {
      label: t.navGroups.overview,
      items: [{ id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard }],
    },
    {
      label: t.navGroups.operations,
      items: [
        { id: 'branches', label: t.nav.branches, icon: Building2 },
        { id: 'inventory', label: t.nav.inventory, icon: Layers },
        { id: 'imports', label: t.nav.imports, icon: Ship },
        { id: 'sales', label: t.nav.sales, icon: ShoppingBag },
        { id: 'customers', label: t.nav.customers, icon: Users },
      ],
    },
    {
      label: t.navGroups.financial,
      items: [
        { id: 'finance', label: t.nav.finance, icon: Landmark },
        { id: 'ai', label: t.nav.ai, icon: Sparkles },
      ],
    },
    {
      label: t.navGroups.system,
      items: [{ id: 'settings', label: t.nav.settings, icon: Settings }],
    },
  ];

  const handleNavigate = (v: ERPView) => {
    setView(v);
    setMobileMenuOpen(false);
    setSearchFocused(false);
  };

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && searchResults) {
      if (searchResults.rolls.length > 0) handleNavigate('inventory');
      else if (searchResults.invoices.length > 0) handleNavigate('sales');
      else if (searchResults.customers.length > 0) handleNavigate('customers');
    } else if (e.key === 'Escape') {
      setSearchFocused(false);
    }
  };

  // Loading state while resolving Firebase Auth
  if (!authReady) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#0B1535] text-white">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#172554] border border-[#C6A15B]/50">
          <svg viewBox="0 0 32 32" className="h-7 w-7" aria-hidden="true">
            <path d="M6 24V8h4l6 8.5L22 8h4v16h-3.8V14l-5.2 7h-2L9.8 14v10H6z" fill="#C6A15B" />
          </svg>
        </div>
        <p className="mt-4 font-display text-sm font-semibold tracking-wide text-[#F5F0E6]">
          Musalsal Business Company
        </p>
        <p className="mt-1 text-xs text-slate-400">{t.common.loading}</p>
      </div>
    );
  }

  // Unauthenticated entry -> ERP Login
  if (!user && !isDemo) {
    return (
      <>
        <LoginView />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
        <OfflineBanner lang={lang} />
      </>
    );
  }

  // Authenticated non-staff user waiting for Owner role assignment
  if (user && !isDemo && profile && profile.role === 'customer') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#F8FAFC] dark:bg-[#0B1535] p-6">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-[#111C44]">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
            <ShieldAlert className="h-6 w-6" />
          </div>
          <h1 className="mt-4 font-display text-lg font-bold text-[#0B1535] dark:text-white">
            {lang === 'so' ? 'Akoonkaagu wuxuu sugayaa ogolaansho' : 'Pending Staff Role Assignment'}
          </h1>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {lang === 'so'
              ? `Waxaad ku soo gashay ${user.email}. Si aad u gasho xogta rasmiga ah ee Musalsal ERP, Mulkiilaha (Owner) waa inuu ku siiyo door shaqaale. Waad tijaabin kartaa Demo Mode inta lagu guda jiro.`
              : `Signed in as ${user.email}. To access live Musalsal ERP operations, the Owner must assign you a staff role. In the meantime, you can explore the isolated Demo Mode.`}
          </p>
          <div className="mt-6 flex flex-col gap-2.5">
            <button
              onClick={enterDemoMode}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-[#172554] px-4 py-2.5 text-xs font-medium text-white hover:bg-[#0B1535] dark:bg-[#C6A15B] dark:text-[#0B1535] cursor-pointer"
            >
              <FlaskConical className="h-4 w-4" />
              {t.enterDemo}
            </button>
            <button
              onClick={logOut}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 px-4 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              {t.signOut}
            </button>
          </div>
          <div className="mt-5 flex justify-center gap-3 text-xs">
            <button
              onClick={() => setLang(lang === 'so' ? 'en' : 'so')}
              className="text-slate-500 hover:text-[#172554] dark:hover:text-[#C6A15B] cursor-pointer"
            >
              {t.switchLang}
            </button>
          </div>
        </div>
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
        <OfflineBanner lang={lang} />
      </div>
    );
  }

  const displayName = isDemo
    ? 'Demo Owner'
    : profile?.displayName || user?.displayName || user?.email?.split('@')[0] || 'Staff';
  const displayEmail = isDemo ? 'demo@musalsal.example' : user?.email || '';
  const displayRole = isDemo
    ? lang === 'so'
      ? 'Demo Owner'
      : 'Demo Owner'
    : roleLabel(profile?.role, lang);
  const initials = displayName
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const renderSidebarContent = (compact: boolean) => (
    <div className="flex h-full flex-col bg-[#0B1535] text-slate-200 border-r border-slate-800/80">
      {/* Brand Header */}
      <div className={`flex h-16 items-center border-b border-slate-800/80 shrink-0 ${compact ? 'justify-center px-2' : 'justify-between px-4'}`}>
        <div className="text-white">
          <BrandLogo compact={compact} />
        </div>
        {!compact && (
          <button
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-slate-400 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      {/* Navigation Groups */}
      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5">
        {navGroups.map((group) => (
          <div key={group.label}>
            {!compact && (
              <p className="px-2.5 mb-2 text-[10px] font-semibold uppercase tracking-widest text-slate-500">
                {group.label}
              </p>
            )}
            <div className="space-y-1">
              {group.items.map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => handleNavigate(item.id)}
                    title={compact ? item.label : undefined}
                    className={`w-full flex items-center gap-3 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                      compact ? 'justify-center p-2.5' : 'px-3 py-2.5'
                    } ${
                      active
                        ? 'bg-[#172554] text-[#C6A15B] border border-[#C6A15B]/30'
                        : 'text-slate-300 border border-transparent hover:bg-white/5 hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    {!compact && <span className="truncate whitespace-nowrap">{item.label}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Sidebar Footer */}
      <div className={`border-t border-slate-800/80 p-3 space-y-2 shrink-0 ${compact ? 'flex flex-col items-center' : ''}`}>
        <PWAInstallButton lang={lang} compact={compact} />
        <button
          onClick={isDemo ? exitDemoMode : logOut}
          title={compact ? (isDemo ? t.exitDemo : t.signOut) : undefined}
          className={`w-full flex items-center gap-2.5 rounded-lg text-xs font-medium text-slate-400 hover:bg-white/5 hover:text-white transition-colors cursor-pointer ${
            compact ? 'justify-center p-2' : 'px-3 py-2'
          }`}
        >
          <LogOut className="h-4 w-4 shrink-0" />
          {!compact && <span className="whitespace-nowrap">{isDemo ? t.exitDemo : t.signOut}</span>}
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F8FAFC] text-slate-900 dark:bg-[#081028] dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 sticky top-0 h-screen transition-all duration-200 print:hidden ${
          sidebarCollapsed ? 'w-[68px]' : 'w-64'
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden print:hidden">
          <div
            className="fixed inset-0 bg-[#0B1535]/70 backdrop-blur-[2px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full shadow-2xl">
            {renderSidebarContent(false)}
          </aside>
        </div>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar */}
        <header className="sticky top-0 z-30 h-16 flex items-center justify-between gap-3 border-b border-slate-200 bg-white/95 backdrop-blur px-4 lg:px-6 dark:border-slate-800 dark:bg-[#0B1535]/95 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            {/* Mobile Hamburger */}
            <button
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            {/* Desktop Collapse Toggle */}
            <button
              onClick={() => setSidebarCollapsed((c) => !c)}
              className="hidden lg:inline-flex rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white shrink-0 cursor-pointer"
              aria-label="Toggle sidebar"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>

            {/* Global Search */}
            <div ref={searchRef} className="relative hidden sm:block w-full max-w-xs md:max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onFocus={() => setSearchFocused(true)}
                onChange={(e) => setSearchQuery(e.target.value)}
                onKeyDown={handleSearchKeyDown}
                placeholder={t.searchPlaceholder}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 pl-9 pr-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-[#C6A15B] focus:bg-white focus:outline-none dark:border-slate-700/80 dark:bg-[#111C44] dark:text-slate-100 dark:focus:bg-[#111C44]"
              />
              {searchFocused && searchResults && (
                <div className="absolute left-0 right-0 top-full mt-1.5 rounded-xl border border-slate-200 bg-white shadow-xl p-2 dark:border-slate-700 dark:bg-[#111C44] z-40">
                  {searchResults.total === 0 ? (
                    <p className="px-3 py-2 text-xs text-slate-400">
                      {lang === 'so' ? 'Waxba lama helin.' : 'No matches found.'}
                    </p>
                  ) : (
                    <div className="space-y-2 text-xs">
                      {searchResults.rolls.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {t.nav.inventory}
                          </p>
                          {searchResults.rolls.map((r) => (
                            <button
                              key={r.id}
                              onClick={() => handleNavigate('inventory')}
                              className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                            >
                              <span className="font-mono font-medium truncate">{r.rollCode}</span>
                              <span className="text-slate-500 truncate ml-2">{r.productName}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.invoices.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {t.nav.sales}
                          </p>
                          {searchResults.invoices.map((inv) => (
                            <button
                              key={inv.id}
                              onClick={() => handleNavigate('sales')}
                              className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                            >
                              <span className="font-mono font-medium">{inv.invoiceNumber}</span>
                              <span className="tabular-nums text-slate-500">{fmtUsd(inv.totalUsd)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                      {searchResults.customers.length > 0 && (
                        <div>
                          <p className="px-2 py-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {t.nav.customers}
                          </p>
                          {searchResults.customers.map((c) => (
                            <button
                              key={c.id}
                              onClick={() => handleNavigate('customers')}
                              className="w-full flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-slate-100 dark:hover:bg-slate-800 text-left cursor-pointer"
                            >
                              <span className="font-medium truncate">{c.name}</span>
                              <span className="tabular-nums text-slate-500 ml-2">{fmtUsd(c.currentBalanceUsd)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Right Controls */}
          <div className="flex items-center gap-2 shrink-0">
            {/* Branch Filter */}
            <select
              value={selectedBranchId}
              onChange={(e) => setSelectedBranchId(e.target.value)}
              aria-label={t.common.branch}
              className="hidden md:block max-w-[165px] rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 focus:border-[#C6A15B] focus:outline-none dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-200 cursor-pointer"
            >
              <option value="all">{t.allBranches}</option>
              {dataset.branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>

            {/* Demo / Live Mode Switch */}
            <button
              onClick={isDemo ? exitDemoMode : enterDemoMode}
              className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isDemo
                  ? 'border-amber-500/40 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:bg-amber-900/30 dark:text-amber-300 dark:border-amber-700/60'
                  : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-200 dark:hover:bg-slate-800'
              }`}
              title={isDemo ? t.exitDemo : t.demoMode}
            >
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              <span>{isDemo ? t.demoMode : t.liveMode}</span>
            </button>

            {/* Language Toggle */}
            <button
              onClick={() => setLang(lang === 'so' ? 'en' : 'so')}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-200 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 cursor-pointer"
              title={t.switchLang}
            >
              <Globe className="h-3.5 w-3.5 shrink-0" />
              <span>{lang === 'so' ? 'SO' : 'EN'}</span>
            </button>

            {/* Theme Toggle */}
            <button
              onClick={toggleTheme}
              className="rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-300 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {/* Notifications Dropdown */}
            <div ref={notifRef} className="relative">
              <button
                onClick={() => setNotifOpen((o) => !o)}
                className="relative rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-300 dark:hover:bg-slate-800 shrink-0 cursor-pointer"
                aria-label={t.notifications}
              >
                <Bell className="h-4 w-4" />
                {unreadCount > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#C6A15B] px-1 text-[10px] font-bold text-[#0B1535] tabular-nums">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 top-full mt-2 w-80 max-w-[90vw] rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-700 dark:bg-[#111C44] z-40 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
                    <span className="text-xs font-semibold">{t.notifications}</span>
                    {unreadCount > 0 && (
                      <button
                        onClick={markAllNotificationsRead}
                        className="inline-flex items-center gap-1 text-[11px] font-medium text-[#172554] hover:underline dark:text-[#C6A15B] cursor-pointer"
                      >
                        <CheckCheck className="h-3.5 w-3.5" />
                        {t.markAllRead}
                      </button>
                    )}
                  </div>
                  <div className="max-h-72 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800">
                    {dataset.notifications.length === 0 ? (
                      <p className="px-4 py-6 text-center text-xs text-slate-400">
                        {t.noNotifications}
                      </p>
                    ) : (
                      dataset.notifications.map((n) => (
                        <button
                          key={n.id}
                          onClick={() => !n.isRead && markNotificationRead(n.id)}
                          className={`w-full text-left px-4 py-3 text-xs transition-colors cursor-pointer ${
                            n.isRead
                              ? 'opacity-70 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                              : 'bg-[#F5F0E6]/40 hover:bg-[#F5F0E6]/70 dark:bg-[#C6A15B]/10 dark:hover:bg-[#C6A15B]/15'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900 dark:text-slate-100">
                              {n.title}
                            </span>
                            {!n.isRead && (
                              <span className="h-2 w-2 rounded-full bg-[#C6A15B] shrink-0" />
                            )}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                            {n.message}
                          </p>
                        </button>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Profile Menu */}
            <div ref={profileRef} className="relative">
              <button
                onClick={() => setProfileOpen((o) => !o)}
                className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 pl-1.5 pr-2 py-1 hover:bg-slate-100 dark:border-slate-700 dark:bg-[#111C44] dark:hover:bg-slate-800 shrink-0 cursor-pointer"
              >
                <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#172554] text-[10px] font-bold text-[#C6A15B]">
                  {initials || 'M'}
                </span>
                <span className="hidden lg:inline max-w-[110px] truncate text-xs font-medium text-slate-700 dark:text-slate-200 whitespace-nowrap">
                  {displayName}
                </span>
                <ChevronDown className="h-3.5 w-3.5 text-slate-400 hidden lg:inline" />
              </button>
              {profileOpen && (
                <div className="absolute right-0 top-full mt-2 w-60 rounded-xl border border-slate-200 bg-white shadow-xl p-2 dark:border-slate-700 dark:bg-[#111C44] z-40">
                  <div className="px-3 py-2 border-b border-slate-100 dark:border-slate-800">
                    <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                      {displayName}
                    </p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                      {displayEmail}
                    </p>
                    <p className="mt-1 text-[10px] font-medium uppercase tracking-wider text-[#C6A15B]">
                      {displayRole}
                    </p>
                  </div>
                  <div className="pt-1 space-y-0.5">
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        isDemo ? exitDemoMode() : enterDemoMode();
                      }}
                      className="w-full sm:hidden flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <FlaskConical className="h-3.5 w-3.5" />
                      {isDemo ? t.exitDemo : t.demoMode}
                    </button>
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        handleNavigate('settings');
                      }}
                      className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                    >
                      <Settings className="h-3.5 w-3.5" />
                      {t.nav.settings}
                    </button>
                    <button
                      onClick={() => {
                        setProfileOpen(false);
                        isDemo ? exitDemoMode() : logOut();
                      }}
                      className="w-full flex items-center gap-2 rounded-lg px-3 py-2 text-xs text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-900/20 cursor-pointer"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      {isDemo ? t.exitDemo : t.signOut}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Demo Mode Banner */}
        {isDemo && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-300/60 bg-amber-50 px-4 lg:px-6 py-2 text-xs text-amber-900 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-200 print:hidden">
            <div className="flex items-center gap-2">
              <FlaskConical className="h-3.5 w-3.5 shrink-0" />
              <span>{t.demoBanner}</span>
            </div>
            <button
              onClick={exitDemoMode}
              className="rounded-md border border-amber-400/70 bg-white/80 px-2.5 py-1 text-[11px] font-medium text-amber-900 hover:bg-white dark:border-amber-700 dark:bg-amber-900/40 dark:text-amber-100 whitespace-nowrap cursor-pointer"
            >
              {t.exitDemo}
            </button>
          </div>
        )}

        {/* Active View Area */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1600px] w-full mx-auto">
          {dataLoading && !isDemo ? (
            <div className="flex items-center justify-center py-24 text-xs text-slate-500 dark:text-slate-400">
              {t.common.loading}
            </div>
          ) : (
            <>
              {view === 'dashboard' && <DashboardView onNavigate={handleNavigate} />}
              {view === 'branches' && <BranchesView />}
              {view === 'inventory' && <InventoryView />}
              {view === 'imports' && <ImportsView />}
              {view === 'sales' && <SalesView />}
              {view === 'customers' && <CustomersView />}
              {view === 'finance' && <FinanceView />}
              {view === 'ai' && <AIView />}
              {view === 'settings' && <SettingsView />}
            </>
          )}
        </main>
      </div>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
      <OfflineBanner lang={lang} />
    </div>
  );
}

function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: { id: string; type: 'success' | 'error' | 'info'; text: string }[];
  onDismiss: (id: string) => void;
}) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0 print:hidden">
      {toasts.map((t) => {
        const icon =
          t.type === 'error' ? (
            <AlertCircle className="h-4 w-4 text-red-500 shrink-0" />
          ) : t.type === 'info' ? (
            <Info className="h-4 w-4 text-[#C6A15B] shrink-0" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
          );
        return (
          <div
            key={t.id}
            className="pointer-events-auto flex items-start gap-2.5 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-800 shadow-lg dark:border-slate-700 dark:bg-[#111C44] dark:text-slate-100"
          >
            {icon}
            <p className="flex-1 leading-relaxed">{t.text}</p>
            <button
              onClick={() => onDismiss(t.id)}
              className="text-slate-400 hover:text-slate-700 dark:hover:text-white cursor-pointer"
              aria-label="Dismiss"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ERPProvider>
        <ERPShell />
      </ERPProvider>
    </ErrorBoundary>
  );
}
