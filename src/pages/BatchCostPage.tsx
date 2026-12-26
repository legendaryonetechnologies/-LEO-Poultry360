import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Download } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canExport, canPerform } from '@/domain/permissions';
import { computeBatchMetrics } from '@/domain/rules';
import { Button, Card, Field, Input, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency, formatDate, todayIso } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';
import type { BatchCostEntry } from '@/domain/types';

export function BatchCostPage() {
  const { db, currentRole, saveBatchCost } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const sym = db.settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<BatchCostEntry | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    flockId: db.flocks[0]?.id ?? '',
    date: todayIso(),
    periodLabel: todayIso().slice(0, 7),
    expenseCategory: db.settings.dictionaries.expenseCategories[0] ?? 'Feed Cost',
    feedCost: 0,
    labourCost: 0,
    otherCost: 0,
    saleIncome: 0,
    paidAmount: 0,
    closeStatus: 'open' as BatchCostEntry['closeStatus'],
    notes: '',
  });

  const liveCalc = useMemo(() => computeBatchMetrics(form), [form]);
  const canCreate = canPerform(currentRole, 'create', 'batch_cost');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.batchCosts
      .filter((b) => {
        if (statusFilter !== 'all' && b.closeStatus !== statusFilter) return false;
        if (!q) return true;
        const flk = db.flocks.find((f) => f.id === b.flockId);
        return b.refId.toLowerCase().includes(q) || b.periodLabel.includes(q) || (flk?.flockCode.toLowerCase().includes(q) ?? false);
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [db.batchCosts, db.flocks, search, statusFilter]);

  const totals = useMemo(
    () =>
      filtered.reduce(
        (acc, b) => {
          acc.cost += b.totalCost;
          acc.income += b.saleIncome;
          acc.margin += b.marginAmount;
          acc.balance += b.balanceAmount;
          return acc;
        },
        { cost: 0, income: 0, margin: 0, balance: 0 }
      ),
    [filtered]
  );

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveBatchCost({ ...form, id: editing?.id });
    if (!res.ok) {
      setFormError(res.error || 'Could not save batch entry.');
      return;
    }
    pushToast({ type: 'success', title: editing ? 'Batch cost updated' : 'Batch cost created' });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Batch Cost & Settlements"
        subtitle="Recorded batch margins, expense lines, and simulated buyer settlement ledgers."
        actions={
          <>
            {canExport(currentRole) && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  exportToCsv(
                    'leo-poultry360-batch-costs.csv',
                    filtered.map((b) => ({
                      RefID: b.refId,
                      Flock: db.flocks.find((f) => f.id === b.flockId)?.flockCode ?? '',
                      Date: b.date,
                      Period: b.periodLabel,
                      FeedCost: b.feedCost,
                      LabourCost: b.labourCost,
                      OtherCost: b.otherCost,
                      TotalCost: b.totalCost,
                      SaleIncome: b.saleIncome,
                      Margin: b.marginAmount,
                      MarginPercent: b.marginPercent,
                      Paid: b.paidAmount,
                      Balance: b.balanceAmount,
                      CloseStatus: b.closeStatus,
                    }))
                  );
                  pushToast({ type: 'info', title: 'CSV exported' });
                }}
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            )}
            {canCreate && (
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  setEditing(null);
                  setFormError('');
                  setForm({
                    flockId: db.flocks[0]?.id ?? '',
                    date: todayIso(),
                    periodLabel: todayIso().slice(0, 7),
                    expenseCategory: db.settings.dictionaries.expenseCategories[0] ?? 'Feed Cost',
                    feedCost: 0,
                    labourCost: 0,
                    otherCost: 0,
                    saleIncome: 0,
                    paidAmount: 0,
                    closeStatus: 'open',
                    notes: '',
                  });
                  setModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" /> New Batch Ledger
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Total Recorded Cost</div><div className="text-xl font-semibold tabular-nums mt-0.5">{formatCurrency(totals.cost, sym)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Total Sale Income</div><div className="text-xl font-semibold tabular-nums mt-0.5">{formatCurrency(totals.income, sym)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Recorded Margin</div><div className={`text-xl font-semibold tabular-nums mt-0.5 ${totals.margin >= 0 ? 'text-[var(--olive)]' : 'text-[var(--danger)]'}`}>{formatCurrency(totals.margin, sym)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Outstanding Balance</div><div className="text-xl font-semibold tabular-nums text-[var(--amber)] mt-0.5">{formatCurrency(totals.balance, sym)}</div></Card>
      </div>

      <Card className="p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search batch ref, flock, period..."
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] pl-8 pr-3 py-1.5 text-xs w-56"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs">
          <option value="all">All Close Statuses</option>
          <option value="open">Open</option>
          <option value="pending_review">Pending Review</option>
          <option value="reconciled">Reconciled</option>
          <option value="closed">Closed</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
              <tr>
                <th className="text-left px-3 py-2.5 font-semibold">Ref ID</th>
                <th className="text-left px-3 py-2.5 font-semibold">Flock</th>
                <th className="text-left px-3 py-2.5 font-semibold">Date / Period</th>
                <th className="text-right px-3 py-2.5 font-semibold">Feed Cost</th>
                <th className="text-right px-3 py-2.5 font-semibold">Labour</th>
                <th className="text-right px-3 py-2.5 font-semibold">Sale Income</th>
                <th className="text-right px-3 py-2.5 font-semibold">Margin</th>
                <th className="text-right px-3 py-2.5 font-semibold">Paid / Balance</th>
                <th className="text-left px-3 py-2.5 font-semibold">Close Status</th>
                <th className="text-right px-3 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filtered.map((b) => {
                const flk = db.flocks.find((f) => f.id === b.flockId);
                return (
                  <tr key={b.id} className="hover:bg-[var(--bg-subtle)]/40">
                    <td className="px-3 py-2.5 font-mono">
                      <Link to={`/batch-cost/${b.id}`} className="text-[var(--olive)] hover:underline font-semibold">{b.refId}</Link>
                    </td>
                    <td className="px-3 py-2.5 font-mono">{flk?.flockCode ?? '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">
                      {formatDate(b.date, db.settings.dateFormat)}
                      <div className="text-[10px] text-[var(--text-muted)]">{b.periodLabel}</div>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(b.feedCost, sym)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(b.labourCost, sym)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-medium">{formatCurrency(b.saleIncome, sym)}</td>
                    <td className={`px-3 py-2.5 text-right tabular-nums font-semibold ${b.marginAmount >= 0 ? 'text-[var(--olive)]' : 'text-[var(--danger)]'}`}>
                      {formatCurrency(b.marginAmount, sym)}
                      <div className="text-[10px] font-normal text-[var(--text-muted)]">{b.marginPercent}%</div>
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">
                      <div>{formatCurrency(b.paidAmount, sym)}</div>
                      <div className="text-[10px] text-[var(--amber)]">Bal: {formatCurrency(b.balanceAmount, sym)}</div>
                    </td>
                    <td className="px-3 py-2.5"><StatusBadge status={b.closeStatus} /></td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                      <Link to={`/batch-cost/${b.id}`} className="text-[var(--olive)] hover:underline">Ledger</Link>
                      <button
                        onClick={() => {
                          setEditing(b);
                          setFormError('');
                          setForm({
                            flockId: b.flockId,
                            date: b.date,
                            periodLabel: b.periodLabel,
                            expenseCategory: b.expenseCategory,
                            feedCost: b.feedCost,
                            labourCost: b.labourCost,
                            otherCost: b.otherCost,
                            saleIncome: b.saleIncome,
                            paidAmount: b.paidAmount,
                            closeStatus: b.closeStatus,
                            notes: b.notes,
                          });
                          setModalOpen(true);
                        }}
                        className="text-[var(--text-secondary)] hover:underline cursor-pointer"
                      >
                        Edit
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Batch Ledger ${editing.refId}` : 'New Batch Cost & Settlement'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>Save Batch</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {formError && <div className="sm:col-span-2 p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label="Flock" required>
            <Select value={form.flockId} onChange={(e) => setForm({ ...form, flockId: e.target.value })}>
              {db.flocks.map((f) => <option key={f.id} value={f.id}>{f.flockCode}</option>)}
            </Select>
          </Field>
          <Field label="Date" required><Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value, periodLabel: e.target.value.slice(0, 7) })} /></Field>
          <Field label="Expense Category">
            <Select value={form.expenseCategory} onChange={(e) => setForm({ ...form, expenseCategory: e.target.value })}>
              {db.settings.dictionaries.expenseCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Close Status">
            <Select value={form.closeStatus} onChange={(e) => setForm({ ...form, closeStatus: e.target.value as BatchCostEntry['closeStatus'] })}>
              <option value="open">Open</option>
              <option value="pending_review">Pending Review</option>
              <option value="reconciled">Reconciled</option>
              <option value="closed">Closed</option>
            </Select>
          </Field>
          <Field label="Feed Cost (INR)"><Input type="number" min={0} value={form.feedCost} onChange={(e) => setForm({ ...form, feedCost: Number(e.target.value) })} /></Field>
          <Field label="Labour Cost (INR)"><Input type="number" min={0} value={form.labourCost} onChange={(e) => setForm({ ...form, labourCost: Number(e.target.value) })} /></Field>
          <Field label="Other Cost (INR)"><Input type="number" min={0} value={form.otherCost} onChange={(e) => setForm({ ...form, otherCost: Number(e.target.value) })} /></Field>
          <Field label="Sale Income (INR)"><Input type="number" min={0} value={form.saleIncome} onChange={(e) => setForm({ ...form, saleIncome: Number(e.target.value) })} /></Field>
          <Field label="Paid Amount (Demo)"><Input type="number" min={0} value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: Number(e.target.value) })} /></Field>
          <div className="sm:col-span-2 p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border)] text-xs flex flex-wrap justify-between gap-2">
            <span>Total Cost: <strong>{formatCurrency(liveCalc.totalCost, sym)}</strong></span>
            <span>Margin: <strong className={liveCalc.marginAmount >= 0 ? 'text-[var(--olive)]' : 'text-[var(--danger)]'}>{formatCurrency(liveCalc.marginAmount, sym)} ({liveCalc.marginPercent}%)</strong></span>
            <span>Balance: <strong className="text-[var(--amber)]">{formatCurrency(liveCalc.balanceAmount, sym)}</strong></span>
          </div>
          <div className="sm:col-span-2"><Field label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field></div>
        </form>
      </Modal>
    </div>
  );
}
