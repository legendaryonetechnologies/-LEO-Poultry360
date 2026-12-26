import React, { useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Warehouse,
  ClipboardList,
  Package,
  Egg,
  Truck,
  Calculator,
  BarChart3,
  Settings,
  Search,
  Bell,
  Sun,
  Moon,
  ChevronLeft,
  ChevronRight,
  Menu,
  X,
  ShieldCheck,
  CheckCheck,
} from 'lucide-react';
import { BrandLogo } from '@/components/ui/BrandLogo';
import { useAppStore } from '@/store/useAppStore';
import { ROLE_LIST, ROLES, canPerform } from '@/domain/permissions';
import type { ModuleKey } from '@/domain/types';
import { cn } from '@/lib/utils';

interface NavGroup {
  label: string;
  items: { label: string; to: string; module: ModuleKey; icon: React.ComponentType<{ className?: string }> }[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Overview',
    items: [{ label: 'Dashboard', to: '/', module: 'dashboard', icon: LayoutDashboard }],
  },
  {
    label: 'Flock Operations',
    items: [
      { label: 'Sheds & Flocks', to: '/sheds-flocks', module: 'sheds_flocks', icon: Warehouse },
      { label: 'Daily Flock Records', to: '/daily-records', module: 'daily_records', icon: ClipboardList },
    ],
  },
  {
    label: 'Stock & Output',
    items: [
      { label: 'Feed & Supplies', to: '/feed-supplies', module: 'feed_supplies', icon: Package },
      { label: 'Egg & Output', to: '/egg-collection', module: 'egg_collection', icon: Egg },
    ],
  },
  {
    label: 'Dispatch & Finance',
    items: [
      { label: 'Orders & Dispatch', to: '/orders-dispatch', module: 'orders_dispatch', icon: Truck },
      { label: 'Batch Cost & Settlements', to: '/batch-cost', module: 'batch_cost', icon: Calculator },
    ],
  },
  {
    label: 'Insights & System',
    items: [
      { label: 'Reports & Analytics', to: '/reports', module: 'reports', icon: BarChart3 },
      { label: 'Settings & Data', to: '/settings', module: 'settings', icon: Settings },
    ],
  },
];

export function AppShell() {
  const { db, currentRole, setRole, sidebarCollapsed, setSidebarCollapsed, toggleTheme, markNotificationRead, markAllNotificationsRead } = useAppStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchFocused, setSearchFocused] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [roleOpen, setRoleOpen] = useState(false);

  const unreadCount = db.notifications.filter((n) => !n.read).length;
  const activeRole = ROLES[currentRole];

  const searchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    const results: { type: string; label: string; sub: string; to: string }[] = [];

    db.flocks.forEach((f) => {
      if (f.flockCode.toLowerCase().includes(q) || f.refId.toLowerCase().includes(q) || f.typeBreedLabel.toLowerCase().includes(q)) {
        results.push({ type: 'Flock', label: `${f.flockCode} (${f.refId})`, sub: `${f.typeBreedLabel} · ${f.status}`, to: `/sheds-flocks/${f.id}` });
      }
    });
    db.sheds.forEach((s) => {
      if (s.shedCode.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.location.toLowerCase().includes(q)) {
        results.push({ type: 'Shed', label: `${s.shedCode} — ${s.name}`, sub: s.location, to: `/sheds-flocks?tab=sheds` });
      }
    });
    db.dailyRecords.forEach((d) => {
      const flk = db.flocks.find((f) => f.id === d.flockId);
      if (d.refId.toLowerCase().includes(q) || d.date.includes(q) || (flk?.flockCode.toLowerCase().includes(q) ?? false)) {
        results.push({ type: 'Daily Log', label: `${d.refId} · ${flk?.flockCode ?? ''}`, sub: `${d.date} · Closing: ${d.closingCount}`, to: `/daily-records/${d.id}` });
      }
    });
    db.feedItems.forEach((f) => {
      if (f.sku.toLowerCase().includes(q) || f.itemName.toLowerCase().includes(q) || f.supplierLot.toLowerCase().includes(q)) {
        results.push({ type: 'Feed', label: `${f.sku} — ${f.itemName}`, sub: `Lot ${f.supplierLot} · ${f.balanceQuantity} ${f.unit}`, to: `/feed-supplies/${f.id}` });
      }
    });
    db.eggCollections.forEach((e) => {
      if (e.lotCode.toLowerCase().includes(q) || e.refId.toLowerCase().includes(q) || e.grade.toLowerCase().includes(q)) {
        results.push({ type: 'Egg Lot', label: `${e.lotCode} (${e.grade})`, sub: `${e.collectionDate} · ${e.acceptedTrays} trays`, to: `/egg-collection/${e.id}` });
      }
    });
    db.orders.forEach((o) => {
      const buyer = db.buyers.find((b) => b.id === o.buyerId);
      if (o.refId.toLowerCase().includes(q) || o.invoiceRef.toLowerCase().includes(q) || (buyer?.name.toLowerCase().includes(q) ?? false)) {
        results.push({ type: 'Order', label: `${o.refId} — ${buyer?.name ?? 'Buyer'}`, sub: `${o.quantityTrays} trays · ${o.status}`, to: `/orders-dispatch/${o.id}` });
      }
    });
    db.batchCosts.forEach((b) => {
      const flk = db.flocks.find((f) => f.id === b.flockId);
      if (b.refId.toLowerCase().includes(q) || (flk?.flockCode.toLowerCase().includes(q) ?? false)) {
        results.push({ type: 'Batch Cost', label: `${b.refId} · ${flk?.flockCode ?? ''}`, sub: `${b.periodLabel} · ${b.closeStatus}`, to: `/batch-cost/${b.id}` });
      }
    });

    return results.slice(0, 10);
  }, [searchQuery, db]);

  const breadcrumb = useMemo(() => {
    const segs = location.pathname.split('/').filter(Boolean);
    if (segs.length === 0) return 'Dashboard';
    return segs
      .map((s) => s.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()))
      .slice(0, 2)
      .join(' / ');
  }, [location.pathname]);

  const sidebarContent = (isMobile = false) => (
    <div className="flex flex-col h-full bg-[var(--sidebar-bg)] text-[var(--sidebar-text)]">
      <div className="h-16 px-4 flex items-center justify-between border-b border-white/10 shrink-0">
        <BrandLogo compact={sidebarCollapsed && !isMobile} />
        {isMobile ? (
          <button
            onClick={() => setMobileOpen(false)}
            className="p-1.5 rounded-md hover:bg-white/10 text-[var(--sidebar-muted)] cursor-pointer"
            aria-label="Close navigation menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
            className="p-1.5 rounded-md hover:bg-white/10 text-[var(--sidebar-muted)] cursor-pointer hidden lg:flex"
            aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {sidebarCollapsed ? <ChevronRight className="w-4 h-4" /> : <ChevronLeft className="w-4 h-4" />}
          </button>
        )}
      </div>

      <nav className="flex-1 overflow-y-auto px-2.5 py-4 space-y-5" aria-label="Main navigation">
        {NAV_GROUPS.map((group) => {
          const visibleItems = group.items.filter((item) => canPerform(currentRole, 'read', item.module));
          if (visibleItems.length === 0) return null;
          return (
            <div key={group.label}>
              {(!sidebarCollapsed || isMobile) && (
                <div className="px-2.5 mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--sidebar-muted)]">
                  {group.label}
                </div>
              )}
              <div className="space-y-0.5">
                {visibleItems.map((item) => {
                  const Icon = item.icon;
                  return (
                    <NavLink
                      key={item.to}
                      to={item.to}
                      end={item.to === '/'}
                      onClick={() => setMobileOpen(false)}
                      title={sidebarCollapsed && !isMobile ? item.label : undefined}
                      className={({ isActive }) =>
                        cn(
                          'flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] font-medium transition-colors',
                          isActive
                            ? 'bg-[var(--sidebar-active)] text-[#FFFDF9] border-l-2 border-[#E5A23C]'
                            : 'text-[var(--sidebar-text)]/80 hover:bg-white/8 hover:text-[#FFFDF9]'
                        )
                      }
                    >
                      <Icon className="w-4 h-4 shrink-0" />
                      {(!sidebarCollapsed || isMobile) && <span className="truncate">{item.label}</span>}
                    </NavLink>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>

      <div className="p-3 border-t border-white/10 shrink-0">
        {(!sidebarCollapsed || isMobile) ? (
          <div className="rounded-lg bg-white/5 px-3 py-2 text-[11px]">
            <div className="flex items-center gap-1.5 text-[#E5A23C] font-medium">
              <ShieldCheck className="w-3.5 h-3.5" />
              Local Demo Mode
            </div>
            <p className="text-[var(--sidebar-muted)] mt-0.5 leading-snug">
              Browser storage only · Synthetic Tamil Nadu farm data.
            </p>
          </div>
        ) : (
          <div className="flex justify-center" title="Local Demo Mode — browser storage only">
            <ShieldCheck className="w-4 h-4 text-[#E5A23C]" />
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop sidebar */}
      <aside
        className={cn(
          'hidden lg:flex flex-col shrink-0 sticky top-0 h-screen transition-all duration-200 no-print z-30',
          sidebarCollapsed ? 'w-[68px]' : 'w-[248px]'
        )}
      >
        {sidebarContent(false)}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print">
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <div className="relative w-64 max-w-[82vw] h-full shadow-2xl">{sidebarContent(true)}</div>
        </div>
      )}

      {/* Main area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Printable brand banner */}
        <div className="print-only px-6 py-4 border-b border-gray-300 mb-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xl font-bold">{db.settings.businessProfile.farmName}</div>
              <div className="text-xs text-gray-600">{db.settings.businessProfile.address}, {db.settings.businessProfile.cityState}</div>
              <div className="text-xs text-gray-500">{db.settings.businessProfile.phoneLabel} · {db.settings.businessProfile.emailLabel}</div>
            </div>
            <div className="text-right">
              <div className="font-bold text-base">LEO Poultry360</div>
              <div className="text-xs text-gray-600">Powered by {db.settings.businessProfile.companyName}</div>
              <div className="text-[10px] text-gray-500 mt-0.5">Demo record · Local browser storage</div>
            </div>
          </div>
        </div>

        {/* Sticky top header */}
        <header className="sticky top-0 z-20 h-16 bg-[var(--surface)]/95 backdrop-blur border-b border-[var(--border)] px-4 lg:px-6 flex items-center justify-between gap-3 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="hidden sm:block min-w-0">
              <div className="text-xs text-[var(--text-muted)] truncate">{db.settings.businessProfile.farmName}</div>
              <div className="text-sm font-medium text-[var(--text)] truncate">{breadcrumb}</div>
            </div>
          </div>

          {/* Global search */}
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onFocus={() => setSearchFocused(true)}
              onBlur={() => setTimeout(() => setSearchFocused(false), 180)}
              placeholder="Search flocks, sheds, lots, feed SKUs, orders..."
              className="w-full rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] pl-9 pr-3 py-1.5 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--olive)]/35 focus:bg-[var(--surface-elevated)]"
              aria-label="Global record search"
            />
            {searchFocused && searchQuery.trim().length > 0 && (
              <div className="absolute left-0 right-0 mt-1.5 bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-xl shadow-xl overflow-hidden z-40 max-h-80 overflow-y-auto">
                {searchResults.length === 0 ? (
                  <div className="p-4 text-xs text-[var(--text-muted)] text-center">No matching records found.</div>
                ) : (
                  searchResults.map((res, idx) => (
                    <button
                      key={`${res.to}-${idx}`}
                      onMouseDown={() => {
                        navigate(res.to);
                        setSearchQuery('');
                        setSearchFocused(false);
                      }}
                      className="w-full text-left px-3.5 py-2.5 hover:bg-[var(--bg-subtle)] border-b border-[var(--border)] last:border-b-0 flex items-center justify-between gap-2 cursor-pointer"
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-medium text-[var(--text)] truncate">{res.label}</div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">{res.sub}</div>
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-[var(--olive-soft)] text-[var(--olive)] font-medium shrink-0">
                        {res.type}
                      </span>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {/* Theme toggle */}
            <button
              onClick={toggleTheme}
              className="p-2 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] cursor-pointer"
              aria-label="Toggle light or dark theme"
              title={`Switch to ${db.settings.theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {db.settings.theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>

            {/* Notifications */}
            <div className="relative">
              <button
                onClick={() => {
                  setNotifOpen((o) => !o);
                  setRoleOpen(false);
                }}
                className="p-2 rounded-lg hover:bg-[var(--bg-subtle)] text-[var(--text-secondary)] relative cursor-pointer"
                aria-label="Notifications"
              >
                <Bell className="w-4 h-4" />
                {unreadCount > 0 && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-[var(--amber)] text-white text-[10px] font-bold flex items-center justify-center">
                    {unreadCount > 9 ? '9+' : unreadCount}
                  </span>
                )}
              </button>
              {notifOpen && (
                <div className="absolute right-0 mt-2 w-80 max-w-[90vw] bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-[var(--border)] flex items-center justify-between">
                    <span className="text-xs font-semibold text-[var(--text)]">Alerts & Queue ({unreadCount} unread)</span>
                    <button
                      onClick={markAllNotificationsRead}
                      className="text-[11px] text-[var(--olive)] hover:underline inline-flex items-center gap-1 cursor-pointer"
                    >
                      <CheckCheck className="w-3.5 h-3.5" />
                      Mark all read
                    </button>
                  </div>
                  <div className="max-h-80 overflow-y-auto divide-y divide-[var(--border)]">
                    {db.notifications.slice(0, 8).map((n) => (
                      <button
                        key={n.id}
                        onClick={() => {
                          markNotificationRead(n.id);
                          setNotifOpen(false);
                          if (n.linkTo) navigate(n.linkTo);
                        }}
                        className={cn(
                          'w-full text-left px-3.5 py-2.5 hover:bg-[var(--bg-subtle)] cursor-pointer',
                          !n.read && 'bg-[var(--amber-soft)]/45'
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-medium text-[var(--text)]">{n.title}</span>
                          {!n.read && <span className="w-2 h-2 rounded-full bg-[var(--amber)] shrink-0" />}
                        </div>
                        <p className="text-[11px] text-[var(--text-secondary)] mt-0.5">{n.message}</p>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Role switcher */}
            <div className="relative">
              <button
                onClick={() => {
                  setRoleOpen((o) => !o);
                  setNotifOpen(false);
                }}
                className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--bg-subtle)] hover:bg-[var(--border)]/60 cursor-pointer"
                aria-label="Switch demo role"
              >
                <div className="w-7 h-7 rounded-full bg-[var(--olive)] text-[#FFFDF9] text-[11px] font-semibold flex items-center justify-center shrink-0">
                  {activeRole.demoUserName.split(' ').map((p) => p[0]).slice(0, 2).join('')}
                </div>
                <div className="hidden md:block text-left leading-tight">
                  <div className="text-xs font-medium text-[var(--text)]">{activeRole.demoUserName}</div>
                  <div className="text-[10px] text-[var(--text-muted)]">{activeRole.label} · Demo</div>
                </div>
              </button>
              {roleOpen && (
                <div className="absolute right-0 mt-2 w-72 bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-xl shadow-xl z-40 overflow-hidden">
                  <div className="px-3.5 py-2.5 border-b border-[var(--border)] bg-[var(--bg-subtle)]/60">
                    <div className="text-xs font-semibold text-[var(--text)]">Simulated Role Switcher</div>
                    <div className="text-[10px] text-[var(--text-muted)]">Frontend-only demo control (not real auth)</div>
                  </div>
                  <div className="p-1.5 space-y-0.5">
                    {ROLE_LIST.map((role) => (
                      <button
                        key={role.id}
                        onClick={() => {
                          setRole(role.id);
                          setRoleOpen(false);
                        }}
                        className={cn(
                          'w-full text-left px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer',
                          role.id === currentRole
                            ? 'bg-[var(--olive-soft)] text-[var(--olive)] font-medium'
                            : 'hover:bg-[var(--bg-subtle)] text-[var(--text)]'
                        )}
                      >
                        <div className="flex items-center justify-between">
                          <span>{role.label}</span>
                          {role.id === currentRole && <span className="text-[10px] uppercase font-semibold">Active</span>}
                        </div>
                        <div className="text-[10px] text-[var(--text-muted)] font-normal mt-0.5">{role.demoUserName}</div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Page body */}
        <main className="flex-1 p-4 lg:p-6 max-w-[1440px] w-full mx-auto">
          <Outlet />
        </main>

        {/* Subtle footer */}
        <footer className="px-6 py-3 border-t border-[var(--border)] text-[11px] text-[var(--text-muted)] flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 no-print">
          <span>
            LEO Poultry360 · {db.settings.businessProfile.farmName} · Demonstration records stored locally in this browser.
          </span>
          <span>
            Powered by <a href="https://www.legendaryone.in" target="_blank" rel="noreferrer" className="text-[var(--olive)] hover:underline font-medium">Legendary One</a>
          </span>
        </footer>
      </div>
    </div>
  );
}
