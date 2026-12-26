import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Warehouse,
  Egg,
  Package,
  AlertTriangle,
  Truck,
  Calculator,
  ArrowRight,
  Plus,
  CheckCircle2,
  Clock,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { Card, PageHeader, StatusBadge, Button } from '@/components/ui/Primitives';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';

export function DashboardPage() {
  const { db } = useAppStore();
  const navigate = useNavigate();
  const [siteFilter, setSiteFilter] = useState<string>('all');
  const sym = db.settings.currencySymbol;

  const filteredFlocks = useMemo(() => {
    if (siteFilter === 'all') return db.flocks;
    return db.flocks.filter((f) => f.locationLabel.includes(siteFilter));
  }, [db.flocks, siteFilter]);

  const flockIds = useMemo(() => new Set(filteredFlocks.map((f) => f.id)), [filteredFlocks]);

  const activeFlocks = filteredFlocks.filter((f) => f.status === 'active');
  const totalActiveBirds = activeFlocks.reduce((s, f) => s + f.currentCount, 0);

  const filteredEggs = db.eggCollections.filter((e) => flockIds.has(e.flockId));
  const acceptedEggsTotal = filteredEggs.filter((e) => e.status === 'accepted').reduce((s, e) => s + e.acceptedQuantity, 0);
  const availableTraysTotal = filteredEggs
    .filter((e) => e.status === 'accepted')
    .reduce((s, e) => s + Math.floor(e.availableQuantity / e.traySize), 0);

  const feedBalanceKg = db.feedItems
    .filter((f) => f.unit === 'kg' && (f.stockStatus === 'accepted' || f.stockStatus === 'depleted'))
    .reduce((s, f) => s + f.balanceQuantity, 0);
  const lowOrExpiredFeed = db.feedItems.filter(
    (f) => f.stockStatus === 'expired' || f.stockStatus === 'held_quarantine' || (f.stockStatus === 'accepted' && f.balanceQuantity <= f.reorderPoint)
  );

  const filteredDaily = db.dailyRecords.filter((d) => !d.archived && flockIds.has(d.flockId));
  const totalMortality = filteredDaily.reduce((s, d) => s + d.mortalityLossCount, 0);
  const discrepancyQueue = filteredDaily.filter((d) => d.hasDiscrepancy && d.approvalState === 'pending_review');

  const openOrders = db.orders.filter((o) => ['allocated', 'staged', 'dispatched'].includes(o.status));
  const filteredBatches = db.batchCosts.filter((b) => flockIds.has(b.flockId) && b.closeStatus !== 'archived');
  const totalBatchCost = filteredBatches.reduce((s, b) => s + b.totalCost, 0);
  const totalBatchIncome = filteredBatches.reduce((s, b) => s + b.saleIncome, 0);

  // Trend chart: egg collection by date
  const eggChartData = useMemo(() => {
    const byDate = new Map<string, { date: string; accepted: number; cracked: number }>();
    filteredEggs.forEach((e) => {
      const cur = byDate.get(e.collectionDate) ?? { date: e.collectionDate, accepted: 0, cracked: 0 };
      cur.accepted += e.acceptedQuantity;
      cur.cracked += e.crackedRejected;
      byDate.set(e.collectionDate, cur);
    });
    return Array.from(byDate.values())
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((d) => ({ ...d, label: formatDate(d.date, 'dd MMM') }));
  }, [filteredEggs]);

  // Batch cost vs income chart
  const costChartData = useMemo(() => {
    return filteredBatches.slice(0, 6).map((b) => {
      const flk = db.flocks.find((f) => f.id === b.flockId);
      return {
        name: flk?.flockCode ?? b.refId,
        cost: b.totalCost,
        income: b.saleIncome,
        id: b.id,
      };
    });
  }, [filteredBatches, db.flocks]);

  // Pending review queue across modules
  const reviewQueue = useMemo(() => {
    const items: { id: string; module: string; ref: string; title: string; status: string; to: string }[] = [];
    discrepancyQueue.forEach((d) => {
      const flk = db.flocks.find((f) => f.id === d.flockId);
      items.push({
        id: d.id,
        module: 'Daily Record',
        ref: d.refId,
        title: `${flk?.flockCode ?? 'Flock'} variance (${d.discrepancy > 0 ? `+${d.discrepancy}` : d.discrepancy}) on ${d.date}`,
        status: 'pending_review',
        to: `/daily-records/${d.id}`,
      });
    });
    db.eggCollections
      .filter((e) => e.approvalState === 'pending_review')
      .forEach((e) => {
        items.push({
          id: e.id,
          module: 'Egg Collection',
          ref: e.lotCode,
          title: `${e.acceptedQuantity} accepted eggs (${e.grade}) awaiting sign-off`,
          status: e.status,
          to: `/egg-collection/${e.id}`,
        });
      });
    db.feedItems
      .filter((f) => f.stockStatus === 'held_quarantine' || f.stockStatus === 'expired')
      .forEach((f) => {
        items.push({
          id: f.id,
          module: 'Feed Quarantine',
          ref: f.refId,
          title: `${f.sku} · Lot ${f.supplierLot} (${f.stockStatus.replace('_', ' ')})`,
          status: f.stockStatus,
          to: `/feed-supplies/${f.id}`,
        });
      });
    db.batchCosts
      .filter((b) => b.closeStatus === 'pending_review')
      .forEach((b) => {
        items.push({
          id: b.id,
          module: 'Batch Settlement',
          ref: b.refId,
          title: `Margin ${formatCurrency(b.marginAmount, sym)} awaiting review`,
          status: b.closeStatus,
          to: `/batch-cost/${b.id}`,
        });
      });
    return items.slice(0, 7);
  }, [discrepancyQueue, db.eggCollections, db.feedItems, db.batchCosts, db.flocks, sym]);

  const kpis = [
    {
      label: 'Active Flocks',
      value: `${activeFlocks.length}`,
      sub: `${formatNumber(totalActiveBirds)} birds recorded`,
      icon: Warehouse,
      tone: 'olive',
      to: '/sheds-flocks?status=active',
    },
    {
      label: 'Accepted Egg Output',
      value: formatNumber(acceptedEggsTotal),
      sub: `${formatNumber(availableTraysTotal)} trays unallocated`,
      icon: Egg,
      tone: 'amber',
      to: '/egg-collection',
    },
    {
      label: 'Feed Stock (kg)',
      value: formatNumber(feedBalanceKg),
      sub: `${lowOrExpiredFeed.length} low / hold / expired`,
      icon: Package,
      tone: 'olive',
      to: '/feed-supplies',
    },
    {
      label: 'Mortality Records',
      value: formatNumber(totalMortality),
      sub: `${discrepancyQueue.length} discrepancy alerts`,
      icon: AlertTriangle,
      tone: 'danger',
      to: '/daily-records',
    },
    {
      label: 'Open Orders',
      value: `${openOrders.length}`,
      sub: `${db.orders.length} total orders logged`,
      icon: Truck,
      tone: 'info',
      to: '/orders-dispatch',
    },
    {
      label: 'Total Batch Cost',
      value: formatCurrency(totalBatchCost, sym),
      sub: `Income: ${formatCurrency(totalBatchIncome, sym)}`,
      icon: Calculator,
      tone: 'amber',
      to: '/batch-cost',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Farm Operations Ledger"
        subtitle="Real-time summary derived from local persisted flock, feed, egg, order, and batch cost records."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={siteFilter}
              onChange={(e) => setSiteFilter(e.target.value)}
              className="rounded-lg border border-[var(--border-strong)] bg-[var(--surface)] px-3 py-1.5 text-xs font-medium text-[var(--text)]"
              aria-label="Filter dashboard by site"
            >
              <option value="all">All Farm Sites</option>
              {db.settings.businessProfile.branchSites.map((site) => (
                <option key={site} value={site}>
                  {site}
                </option>
              ))}
            </select>
            <Button size="sm" variant="primary" onClick={() => navigate('/daily-records?new=1')}>
              <Plus className="w-3.5 h-3.5" />
              Log Daily Count
            </Button>
            <Button size="sm" variant="amber" onClick={() => navigate('/egg-collection?new=1')}>
              <Plus className="w-3.5 h-3.5" />
              Record Eggs
            </Button>
          </div>
        }
      />

      {/* 6 Product-Specific KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5">
        {kpis.map((k) => {
          const Icon = k.icon;
          const iconBg =
            k.tone === 'amber'
              ? 'bg-[var(--amber-soft)] text-[var(--amber)]'
              : k.tone === 'danger'
              ? 'bg-[var(--danger-soft)] text-[var(--danger)]'
              : k.tone === 'info'
              ? 'bg-[var(--info-soft)] text-[var(--info)]'
              : 'bg-[var(--olive-soft)] text-[var(--olive)]';
          return (
            <Link key={k.label} to={k.to} className="group block">
              <Card className="p-4 h-full transition-all hover:border-[var(--olive)]/45 hover:shadow-md">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-[var(--text-muted)]">{k.label}</div>
                    <div className="text-2xl font-semibold text-[var(--text)] tabular-nums mt-1 tracking-tight font-display">
                      {k.value}
                    </div>
                    <div className="text-[11px] text-[var(--text-secondary)] mt-1 truncate">{k.sub}</div>
                  </div>
                  <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${iconBg}`}>
                    <Icon className="w-5 h-5" />
                  </div>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Main Working Split: Review Queue + Flock Cards */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        {/* Left: Active Flock Cards */}
        <Card className="xl:col-span-7 p-4 sm:p-5">
          <div className="flex items-center justify-between mb-3.5">
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">Active Flock Snapshot</h2>
              <p className="text-xs text-[var(--text-muted)]">Click any flock card to open full linked ledger history.</p>
            </div>
            <Link to="/sheds-flocks" className="text-xs font-medium text-[var(--olive)] hover:underline inline-flex items-center gap-1">
              View all <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {activeFlocks.length === 0 ? (
            <p className="text-xs text-[var(--text-muted)] py-8 text-center">No active flocks match the selected site filter.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {activeFlocks.slice(0, 6).map((flk) => {
                const shed = db.sheds.find((s) => s.id === flk.shedId);
                const capPct = shed && shed.capacityLabel > 0 ? Math.min(100, Math.round((flk.currentCount / shed.capacityLabel) * 100)) : 0;
                const eggSum = db.eggCollections
                  .filter((e) => e.flockId === flk.id && e.status === 'accepted')
                  .reduce((s, e) => s + e.acceptedQuantity, 0);
                return (
                  <Link
                    key={flk.id}
                    to={`/sheds-flocks/${flk.id}`}
                    className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--bg-subtle)]/55 hover:bg-[var(--bg-subtle)] hover:border-[var(--olive)]/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-semibold text-sm text-[var(--text)] font-mono truncate">{flk.flockCode}</div>
                        <div className="text-[11px] text-[var(--text-muted)] truncate">
                          Shed {shed?.shedCode ?? '—'} · {flk.typeBreedLabel}
                        </div>
                      </div>
                      <StatusBadge status={flk.status} />
                    </div>
                    <div className="mt-3 flex items-baseline justify-between text-xs">
                      <span className="text-[var(--text-secondary)]">Recorded count</span>
                      <span className="font-semibold tabular-nums text-[var(--text)]">{formatNumber(flk.currentCount)}</span>
                    </div>
                    <div className="mt-1.5 h-1.5 w-full rounded-full bg-[var(--border)] overflow-hidden">
                      <div className="h-full bg-[var(--olive)] rounded-full" style={{ width: `${capPct}%` }} />
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-[var(--text-muted)]">
                      <span>{capPct}% of shed label</span>
                      <span className="text-[var(--amber)] font-medium">{formatNumber(eggSum)} eggs logged</span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </Card>

        {/* Right: Working Review & Exception Queue */}
        <Card className="xl:col-span-5 p-4 sm:p-5 flex flex-col">
          <div className="flex items-center justify-between mb-3.5">
            <div className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[var(--amber)]" />
              <h2 className="text-base font-semibold text-[var(--text)]">Pending Review & Exceptions</h2>
            </div>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-[var(--amber-soft)] text-[var(--amber)]">
              {reviewQueue.length} items
            </span>
          </div>
          {reviewQueue.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center py-8 text-center">
              <CheckCircle2 className="w-8 h-8 text-[var(--olive)] mb-2" />
              <p className="text-xs font-medium text-[var(--text)]">Queue is clear</p>
              <p className="text-[11px] text-[var(--text-muted)]">All daily counts, lots, and feed quarantines are reviewed.</p>
            </div>
          ) : (
            <div className="divide-y divide-[var(--border)] flex-1">
              {reviewQueue.map((item) => (
                <Link
                  key={`${item.module}-${item.id}`}
                  to={item.to}
                  className="py-2.5 flex items-start justify-between gap-3 hover:bg-[var(--bg-subtle)]/60 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] uppercase font-semibold tracking-wide text-[var(--olive)]">{item.module}</span>
                      <span className="text-[11px] font-mono text-[var(--text-muted)]">{item.ref}</span>
                    </div>
                    <p className="text-xs text-[var(--text)] mt-0.5 leading-snug">{item.title}</p>
                  </div>
                  <StatusBadge status={item.status} />
                </Link>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">Egg Collection Trend</h2>
              <p className="text-xs text-[var(--text-muted)]">Accepted vs cracked/rejected recorded quantities by date</p>
            </div>
            <Link to="/reports" className="text-xs text-[var(--olive)] hover:underline">Full report</Link>
          </div>
          <div className="h-60 w-full">
            {eggChartData.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center pt-20">No egg collection records for this filter.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={eggChartData} margin={{ top: 5, right: 12, left: -12, bottom: 0 }}>
                  <defs>
                    <linearGradient id="eggFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#C47B1B" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#C47B1B" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: 'var(--surface-elevated)',
                      borderColor: 'var(--border-strong)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <Area type="monotone" dataKey="accepted" name="Accepted Eggs" stroke="#C47B1B" strokeWidth={2} fill="url(#eggFill)" />
                  <Area type="monotone" dataKey="cracked" name="Cracked / Rejected" stroke="#B43C2F" strokeWidth={1.5} fill="none" />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>

        <Card className="p-4 sm:p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold text-[var(--text)]">Batch Cost vs Recorded Income</h2>
              <p className="text-xs text-[var(--text-muted)]">Click a bar to inspect batch cost ledger details</p>
            </div>
            <Link to="/batch-cost" className="text-xs text-[var(--olive)] hover:underline">Open ledger</Link>
          </div>
          <div className="h-60 w-full">
            {costChartData.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)] text-center pt-20">No batch cost records for this filter.</p>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={costChartData}
                  margin={{ top: 5, right: 12, left: -4, bottom: 0 }}
                  onClick={(state) => {
                    const id = state?.activePayload?.[0]?.payload?.id;
                    if (id) navigate(`/batch-cost/${id}`);
                  }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="name" tick={{ fontSize: 10, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 10, fill: 'var(--text-muted)' }} tickFormatter={(v) => `${Math.round(v / 1000)}k`} />
                  <Tooltip
                    formatter={(value: number) => formatCurrency(value, sym)}
                    contentStyle={{
                      backgroundColor: 'var(--surface-elevated)',
                      borderColor: 'var(--border-strong)',
                      borderRadius: 10,
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="cost" name="Total Cost" fill="#4A5D23" radius={[4, 4, 0, 0]} cursor="pointer" />
                  <Bar dataKey="income" name="Sale Income" fill="#DF9B35" radius={[4, 4, 0, 0]} cursor="pointer" />
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </Card>
      </div>

      {/* Recent Activity */}
      <Card className="p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <h2 className="text-base font-semibold text-[var(--text)]">Recent Activity Log</h2>
          <Link to="/settings?tab=activity" className="text-xs text-[var(--olive)] hover:underline">View full audit trail</Link>
        </div>
        <div className="divide-y divide-[var(--border)]">
          {db.activity.slice(0, 6).map((act) => (
            <div key={act.id} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
              <div className="flex items-center gap-2 min-w-0">
                <span className="font-mono text-[11px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)] shrink-0">
                  {act.recordRef}
                </span>
                <span className="text-[var(--text)] truncate">{act.summary}</span>
              </div>
              <div className="text-[11px] text-[var(--text-muted)] shrink-0">
                {act.actor} · {new Date(act.timestamp).toLocaleString('en-IN')}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
