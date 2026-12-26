import { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Download, FileSpreadsheet, FileText, Printer } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canExport } from '@/domain/permissions';
import { Button, Card, PageHeader } from '@/components/ui/Primitives';
import { formatCurrency, formatNumber } from '@/lib/utils';
import { exportTableToPdf, exportToCsv, exportToExcel } from '@/lib/exportUtils';

const COLORS = ['#4A5D23', '#C47B1B', '#2D6A7B', '#B43C2F', '#847966'];

export function ReportsPage() {
  const { db, currentRole } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const sym = db.settings.currencySymbol;
  const [activeReport, setActiveReport] = useState<'egg_output' | 'batch_profit' | 'feed_stock' | 'buyer_settlements'>('batch_profit');

  const eggByGrade = useMemo(() => {
    const map = new Map<string, number>();
    db.eggCollections.forEach((e) => {
      map.set(e.grade, (map.get(e.grade) ?? 0) + e.acceptedQuantity);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [db.eggCollections]);

  const batchRows = useMemo(
    () =>
      db.batchCosts.map((b) => ({
        RefID: b.refId,
        Flock: db.flocks.find((f) => f.id === b.flockId)?.flockCode ?? '',
        Period: b.periodLabel,
        TotalCost: b.totalCost,
        SaleIncome: b.saleIncome,
        Margin: b.marginAmount,
        MarginPct: `${b.marginPercent}%`,
        Balance: b.balanceAmount,
        Status: b.closeStatus,
      })),
    [db.batchCosts, db.flocks]
  );

  const feedRows = useMemo(
    () =>
      db.feedItems.map((f) => ({
        SKU: f.sku,
        Item: f.itemName,
        Lot: f.supplierLot,
        Balance: `${f.balanceQuantity} ${f.unit}`,
        Expiry: f.expiryDate,
        TotalCost: f.totalCost,
        Status: f.stockStatus,
      })),
    [db.feedItems]
  );

  const buyerRows = useMemo(
    () =>
      db.buyers.map((buy) => {
        const ord = db.orders.filter((o) => o.buyerId === buy.id && o.status !== 'cancelled');
        const trays = ord.reduce((s, o) => s + o.quantityTrays - o.returnTrays, 0);
        const billed = ord.reduce((s, o) => s + o.netAmount, 0);
        const paid = ord.reduce((s, o) => s + o.paidAmount, 0);
        return {
          Buyer: buy.name,
          Location: buy.location,
          Orders: ord.length,
          NetTrays: trays,
          Billed: billed,
          Paid: paid,
          Balance: billed - paid,
        };
      }),
    [db.buyers, db.orders]
  );

  const eggRows = useMemo(
    () =>
      db.eggCollections.map((e) => ({
        LotCode: e.lotCode,
        Flock: db.flocks.find((f) => f.id === e.flockId)?.flockCode ?? '',
        Date: e.collectionDate,
        Grade: e.grade,
        Recorded: e.recordedQuantity,
        Cracked: e.crackedRejected,
        Accepted: e.acceptedQuantity,
        Trays: e.acceptedTrays,
        Status: e.status,
      })),
    [db.eggCollections, db.flocks]
  );

  const activeData =
    activeReport === 'batch_profit'
      ? { title: 'Batch Cost & Margin Report', rows: batchRows }
      : activeReport === 'feed_stock'
      ? { title: 'Feed Inventory & Expiry Report', rows: feedRows }
      : activeReport === 'buyer_settlements'
      ? { title: 'Buyer Orders & Settlement Report', rows: buyerRows }
      : { title: 'Egg Production & Grade Breakdown', rows: eggRows };

  const handleExportPdf = () => {
    const keys = Object.keys(activeData.rows[0] ?? {});
    exportTableToPdf({
      title: activeData.title,
      subtitle: `${db.settings.businessProfile.farmName} · Derived from live local records`,
      filename: `leo-poultry360-${activeReport}.pdf`,
      columns: keys,
      rows: activeData.rows.map((r) => keys.map((k) => String((r as Record<string, unknown>)[k] ?? ''))),
      profile: db.settings.businessProfile,
    });
    pushToast({ type: 'success', title: 'PDF downloaded' });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Reports & Analytics"
        subtitle="Unified exports computed directly from persisted farm records. Demo figures in INR."
        actions={
          canExport(currentRole) && (
            <>
              <Button size="sm" variant="secondary" onClick={() => { exportToCsv(`leo-poultry360-${activeReport}.csv`, activeData.rows); pushToast({ type: 'info', title: 'CSV exported' }); }}>
                <Download className="w-3.5 h-3.5" /> CSV
              </Button>
              <Button size="sm" variant="secondary" onClick={() => { exportToExcel(`leo-poultry360-${activeReport}.xlsx`, activeReport, activeData.rows); pushToast({ type: 'info', title: 'Excel exported' }); }}>
                <FileSpreadsheet className="w-3.5 h-3.5" /> Excel
              </Button>
              <Button size="sm" variant="primary" onClick={handleExportPdf}>
                <FileText className="w-3.5 h-3.5" /> PDF
              </Button>
              <Button size="sm" variant="outline" onClick={() => window.print()}>
                <Printer className="w-3.5 h-3.5" /> Print
              </Button>
            </>
          )
        }
      />

      <div className="flex flex-wrap gap-2 no-print">
        {[
          ['batch_profit', 'Batch Cost & Margin'],
          ['egg_output', 'Egg Output & Grades'],
          ['feed_stock', 'Feed Stock & Expiry'],
          ['buyer_settlements', 'Buyer Settlements'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setActiveReport(key as typeof activeReport)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              activeReport === key ? 'bg-[var(--olive)] text-[#FFFDF9]' : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <Card className="p-4">
          <h3 className="text-sm font-semibold font-sans mb-3">Accepted Eggs by Grade</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={eggByGrade} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={78} label>
                  {eggByGrade.map((_, idx) => <Cell key={idx} fill={COLORS[idx % COLORS.length]} />)}
                </Pie>
                <Tooltip formatter={(v: number) => `${formatNumber(v)} eggs`} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Card>
        <Card className="p-4">
          <h3 className="text-sm font-semibold font-sans mb-3">Buyer Billed vs Paid ({sym})</h3>
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={buyerRows.slice(0, 6)} margin={{ left: -8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="Buyer" tick={{ fontSize: 9 }} tickFormatter={(v) => String(v).split(' ')[0]} />
                <YAxis tick={{ fontSize: 10 }} />
                <Tooltip formatter={(v: number) => formatCurrency(v, sym)} />
                <Bar dataKey="Billed" fill="#4A5D23" radius={[4, 4, 0, 0]} />
                <Bar dataKey="Paid" fill="#DF9B35" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
          <h3 className="text-sm font-semibold font-sans">{activeData.title}</h3>
          <span className="text-[11px] text-[var(--text-muted)]">{activeData.rows.length} rows</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
              <tr>
                {Object.keys(activeData.rows[0] ?? {}).map((k) => (
                  <th key={k} className="text-left px-3.5 py-2.5 font-semibold whitespace-nowrap">{k}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {activeData.rows.map((row, idx) => (
                <tr key={idx} className="hover:bg-[var(--bg-subtle)]/40">
                  {Object.entries(row).map(([k, v]) => (
                    <td key={k} className="px-3.5 py-2 whitespace-nowrap tabular-nums">
                      {typeof v === 'number' && /cost|income|margin|billed|paid|balance/i.test(k)
                        ? formatCurrency(v, sym)
                        : String(v)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}
