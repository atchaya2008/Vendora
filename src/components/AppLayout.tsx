import React, { useEffect, useRef, useState } from 'react';
import { NavLink, Outlet, useNavigate, useLocation } from 'react-router-dom';
import {
  LayoutDashboard,
  Package,
  ShoppingCart,
  Lightbulb,
  RefreshCw,
  BarChart3,
  Settings,
  Search,
  Bell,
  Menu,
  X,
  LogOut,
  ChevronDown,
  AlertTriangle,
  Sparkles,
  Check,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { BusinessIcon } from './BusinessIcon';
import { LanguageSelector } from './LanguageSelector';
import { ThemeToggle } from './ThemeToggle';
import { ChatbotWidget } from './ChatbotWidget';
import { useApp } from '../context/AppContext';
import { useToast } from '../context/ToastContext';
import { useI18n } from '../context/I18nContext';
import { BUSINESS_LIST } from '../config/businesses';
import { BusinessType } from '../types';

export const AppLayout: React.FC = () => {
  const {
    user,
    business,
    config,
    alerts,
    mode,
    globalSearch,
    setGlobalSearch,
    switchDemoBusiness,
    logout,
  } = useApp();
  const toast = useToast();
  const { t } = useI18n();
  const navigate = useNavigate();
  const location = useLocation();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [alertsOpen, setAlertsOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [switcherOpen, setSwitcherOpen] = useState(false);

  const alertsRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (alertsRef.current && !alertsRef.current.contains(e.target as Node)) {
        setAlertsOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
      if (switcherRef.current && !switcherRef.current.contains(e.target as Node)) {
        setSwitcherOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  if (!business || !config || !user) return null;

  const urgentAlerts = alerts.filter((a) => a.severity === 'critical' || a.severity === 'warning');

  const navItems = [
    { to: '/dashboard', label: t('nav_overview'), icon: LayoutDashboard },
    { to: '/inventory', label: t('nav_inventory'), icon: Package },
    { to: '/sales', label: t('nav_sales'), icon: ShoppingCart },
    { to: '/insights', label: t('nav_insights'), icon: Lightbulb },
    { to: '/restock', label: t('nav_restock'), icon: RefreshCw },
    { to: '/reports', label: t('nav_reports'), icon: BarChart3 },
    { to: '/settings', label: t('nav_settings'), icon: Settings },
  ];

  const handleGlobalSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (location.pathname !== '/inventory') {
      navigate('/inventory');
    }
  };

  const handleSwitchDemo = async (type: BusinessType) => {
    setSwitcherOpen(false);
    setProfileOpen(false);
    try {
      await switchDemoBusiness(type);
      const nextCfg = BUSINESS_LIST.find((b) => b.type === type);
      toast.success(
        `Switched to ${nextCfg?.shortLabel ?? type} demo`,
        `Loaded ${nextCfg?.demoShopName} with isolated sample data.`
      );
      navigate('/dashboard');
    } catch (err) {
      toast.error('Switch failed', (err as Error).message);
    }
  };

  const handleLogout = async () => {
    await logout();
    toast.info('Signed out', 'Your workspace data remains saved.');
    navigate('/');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col bg-forest text-white">
      {/* Brand */}
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <BrandLogo variant="light" size="md" />
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-mint/70 hover:bg-forest-light hover:text-white lg:hidden"
          aria-label="Close navigation"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Business Identity Pill */}
      <div className="mx-4 mb-5 rounded-xl bg-forest-light/90 border border-white/10 p-3">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-emerald-brand/20 text-mint">
            <BusinessIcon type={business.businessType} className="h-4.5 w-4.5" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold text-white">{business.shopName}</p>
            <p className="truncate text-[11px] font-medium text-mint/80">
              {config.label}
            </p>
          </div>
        </div>
      </div>

      {/* Primary nav */}
      <nav className="flex-1 space-y-1 px-3 overflow-y-auto" aria-label="Main navigation">
        {navItems.map((item) => {
          const Icon = item.icon;
          const badgeCount =
            item.to === '/inventory' || item.to === '/restock'
              ? item.to === '/inventory'
                ? urgentAlerts.filter((a) => a.category === 'expired' || a.category === 'expiring_soon' || a.category === 'batch_expiring').length
                : urgentAlerts.filter((a) => a.category === 'out_of_stock' || a.category === 'low_stock' || a.category === 'variant_low').length
              : 0;

          return (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
                  isActive
                    ? 'bg-emerald-brand text-white shadow-sm'
                    : 'text-white/75 hover:bg-forest-light hover:text-white'
                }`
              }
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </span>
              {badgeCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-md bg-white/15 px-1.5 text-[11px] font-semibold text-white tabular-nums">
                  {badgeCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      {/* Footer notice */}
      <div className="p-3 mt-auto border-t border-white/10">
        {mode === 'demo' && (
          <div className="mb-2.5 rounded-lg bg-forest-dark/70 px-3 py-2 text-[11px] text-mint/85 border border-white/10">
            <div className="flex items-center gap-1.5 font-semibold text-mint">
              <Sparkles className="h-3.5 w-3.5" />
              Local Workspace
            </div>
            <p className="mt-0.5 text-white/60 leading-snug">
              Saved locally in this browser.
            </p>
          </div>
        )}
        <button
          type="button"
          onClick={handleLogout}
          className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-sm font-medium text-white/70 transition-colors hover:bg-forest-light hover:text-white"
        >
          <LogOut className="h-4 w-4" />
          {t('nav_sign_out')}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-ivory">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:left-0 lg:flex lg:w-64 lg:flex-col z-30">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            className="absolute inset-0 bg-forest-dark/60 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <aside className="relative z-10 h-full w-72 max-w-[82vw] shadow-modal">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex flex-1 flex-col lg:pl-64 min-w-0">
        {/* Top Navbar */}
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-border bg-white/95 px-4 sm:px-6 backdrop-blur-sm">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="rounded-lg p-2 text-forest hover:bg-ivory lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form
              onSubmit={handleGlobalSearchSubmit}
              className="relative flex-1 max-w-md hidden sm:block"
            >
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-light" />
              <input
                type="text"
                value={globalSearch}
                onChange={(e) => setGlobalSearch(e.target.value)}
                placeholder={t('nav_search_placeholder')}
                className="w-full rounded-lg border border-slate-border bg-ivory/60 py-2 pl-9 pr-3 text-sm text-forest placeholder:text-slate-light focus:border-emerald-brand focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-brand/15"
              />
            </form>
          </div>

          <div className="flex items-center gap-2 sm:gap-3">
            <ThemeToggle />
            <LanguageSelector compact />
            {/* Workspace Switcher */}
            {mode === 'demo' && (
              <div className="relative" ref={switcherRef}>
                <button
                  type="button"
                  onClick={() => setSwitcherOpen((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-brand/30 bg-emerald-soft px-2.5 py-1.5 text-xs font-semibold text-emerald-hover hover:bg-mint-soft transition-colors"
                  title="Switch between the four Vendora business workspaces"
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-emerald-brand" />
                  <span className="hidden md:inline">Store:</span>
                  {config.shortLabel}
                  <ChevronDown className="h-3.5 w-3.5" />
                </button>
                {switcherOpen && (
                  <div className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-border bg-white p-1.5 shadow-modal z-40">
                    <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-light">
                      Switch Storefront
                    </p>
                    {BUSINESS_LIST.map((b) => {
                      const active = b.type === business.businessType && business.id.startsWith('demo_biz_');
                      return (
                        <button
                          key={b.type}
                          type="button"
                          onClick={() => handleSwitchDemo(b.type)}
                          className={`flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors ${
                            active ? 'bg-emerald-soft text-emerald-hover' : 'hover:bg-ivory text-forest'
                          }`}
                        >
                          <BusinessIcon type={b.type} className="h-4 w-4 shrink-0" />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold truncate">{b.shortLabel}</p>
                            <p className="text-[11px] text-slate-light truncate">{b.demoShopName}</p>
                          </div>
                          {active && <Check className="h-4 w-4 shrink-0 text-emerald-brand" />}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* Notifications */}
            <div className="relative" ref={alertsRef}>
              <button
                type="button"
                onClick={() => setAlertsOpen((v) => !v)}
                className="relative rounded-lg border border-slate-border bg-white p-2 text-slate-brand hover:bg-ivory hover:text-forest transition-colors"
                aria-label="Open notifications"
              >
                <Bell className="h-4.5 w-4.5" />
                {urgentAlerts.length > 0 && (
                  <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full bg-danger px-1 text-[10px] font-bold text-white tabular-nums">
                    {urgentAlerts.length > 9 ? '9+' : urgentAlerts.length}
                  </span>
                )}
              </button>

              {alertsOpen && (
                <div className="absolute right-0 mt-2 w-80 sm:w-96 rounded-xl border border-slate-border bg-white shadow-modal z-40 overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-border px-4 py-3">
                    <span className="text-sm font-bold text-forest">
                      {t('nav_notifications')}
                    </span>
                    <span className="v-badge bg-ivory text-slate-brand border border-slate-border">
                      {alerts.length} total
                    </span>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-slate-border/70">
                    {alerts.length === 0 ? (
                      <p className="px-4 py-8 text-center text-xs text-slate-brand">
                        All clear — no active stock or expiry alerts right now.
                      </p>
                    ) : (
                      alerts.slice(0, 8).map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() => {
                            setAlertsOpen(false);
                            navigate(a.actionRoute);
                          }}
                          className="flex w-full items-start gap-2.5 px-4 py-3 text-left hover:bg-ivory/70 transition-colors"
                        >
                          <AlertTriangle
                            className={`h-4 w-4 shrink-0 mt-0.5 ${
                              a.severity === 'critical'
                                ? 'text-danger'
                                : a.severity === 'warning'
                                  ? 'text-amber-brand'
                                  : 'text-slate-light'
                            }`}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-forest">{a.title}</p>
                            <p className="mt-0.5 text-[11px] text-slate-brand leading-snug">
                              {a.description}
                            </p>
                          </div>
                        </button>
                      ))
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAlertsOpen(false);
                      navigate('/restock');
                    }}
                    className="w-full border-t border-slate-border bg-ivory/70 px-4 py-2.5 text-center text-xs font-semibold text-emerald-brand hover:bg-emerald-soft transition-colors"
                  >
                    Open Restock Planner
                  </button>
                </div>
              )}
            </div>

            {/* Profile menu */}
            <div className="relative" ref={profileRef}>
              <button
                type="button"
                onClick={() => setProfileOpen((v) => !v)}
                className="flex items-center gap-2 rounded-lg border border-slate-border bg-white px-2.5 py-1.5 hover:bg-ivory transition-colors"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-md bg-forest text-xs font-bold text-mint">
                  {user.name
                    .split(' ')
                    .map((n) => n[0])
                    .join('')
                    .slice(0, 2)
                    .toUpperCase()}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <p className="text-xs font-semibold text-forest max-w-[120px] truncate">
                    {user.name}
                  </p>
                  <p className="text-[10px] text-slate-light">{config.shortLabel}</p>
                </div>
                <ChevronDown className="h-3.5 w-3.5 text-slate-light hidden md:block" />
              </button>

              {profileOpen && (
                <div className="absolute right-0 mt-2 w-56 rounded-xl border border-slate-border bg-white p-1.5 shadow-modal z-40">
                  <div className="px-3 py-2 border-b border-slate-border/70 mb-1">
                    <p className="text-xs font-semibold text-forest truncate">{business.shopName}</p>
                    <p className="text-[11px] text-slate-light truncate">{user.email}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      navigate('/settings');
                    }}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-forest hover:bg-ivory"
                  >
                    <Settings className="h-3.5 w-3.5 text-slate-brand" />
                    {t('nav_workspace_settings')}
                  </button>
                  <button
                    type="button"
                    onClick={handleLogout}
                    className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-xs font-medium text-danger hover:bg-danger-soft"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    {t('nav_sign_out')}
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page Container */}
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto fade-in">
          <Outlet />
        </main>
        <ChatbotWidget />
      </div>
    </div>
  );
};
