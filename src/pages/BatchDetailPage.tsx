import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer, CheckCircle2, Lock } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canPerform } from '@/domain/permissions';
import { Button, Card, Input, PageHeader, Select, StatusBadge } from '@/components/ui/Primitives';
import { CommentsPanel } from '@/components/ui/CommentsPanel';
import { formatCurrency, formatDate, todayIso } from '@/lib/utils';

export function BatchDetailPage() {
  const { id } = useParams();
  const { db, currentRole, addBatchExpenseLine, addBatchPayment, setBatchCloseStatus } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const sym = db.settings.currencySymbol;

  const [expCat, setExpCat] = useState(db.settings.dictionaries.expenseCategories[0] ?? 'Feed Cost');
  const [expDesc, setExpDesc] = useState('');
  const [expAmt, setExpAmt] = useState('');
  const [payAmt, setPayAmt] = useState('');
  const [payNote, setPayNote] = useState('');

  const batch = db.batchCosts.find((b) => b.id === id);
  if (!batch) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm">Batch cost record not found.</p>
        <Link to="/batch-cost" className="text-xs text-[var(--olive)] hover:underline mt-2 inline-block">← Back</Link>
      </Card>
    );
  }
  const flock = db.flocks.find((f) => f.id === batch.flockId);
  const canUpdate = canPerform(currentRole, 'update', 'batch_cost');
  const canApprove = canPerform(currentRole, 'approve', 'batch_cost');

  return (
    <div className="space-y-5">
      <div className="no-print">
        <Link to="/batch-cost" className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--olive)]">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Batch Cost & Settlements
        </Link>
      </div>
      <PageHeader
        title={`Batch Ledger ${batch.refId}`}
        subtitle={`${flock?.flockCode ?? 'Flock'} · Period ${batch.periodLabel} · ${formatDate(batch.date, db.settings.dateFormat)}`}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print Settlement
            </Button>
            {canApprove && batch.closeStatus !== 'closed' && (
              <>
                <Button size="sm" variant="primary" onClick={() => { setBatchCloseStatus(batch.id, 'reconciled', 'approved'); pushToast({ type: 'success', title: 'Marked reconciled' }); }}>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Reconcile
                </Button>
                <Button size="sm" variant="amber" onClick={() => { setBatchCloseStatus(batch.id, 'closed', 'approved'); pushToast({ type: 'success', title: 'Batch closed' }); }}>
                  <Lock className="w-3.5 h-3.5" /> Close Batch
                </Button>
              </>
            )}
          </>
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Status</div><div className="mt-1"><StatusBadge status={batch.closeStatus} /></div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Total Cost</div><div className="text-lg font-semibold tabular-nums">{formatCurrency(batch.totalCost, sym)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Sale Income</div><div className="text-lg font-semibold tabular-nums">{formatCurrency(batch.saleIncome, sym)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Margin ({batch.marginPercent}%)</div><div className={`text-lg font-semibold tabular-nums ${batch.marginAmount >= 0 ? 'text-[var(--olive)]' : 'text-[var(--danger)]'}`}>{formatCurrency(batch.marginAmount, sym)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Balance Due</div><div className="text-lg font-semibold tabular-nums text-[var(--amber)]">{formatCurrency(batch.balanceAmount, sym)}</div></Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <div className="lg:col-span-2 space-y-5">
          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-semibold font-sans">Expense Lines ({batch.expenseLines.length})</h3>
            <div className="divide-y divide-[var(--border)] text-xs">
              {batch.expenseLines.map((l) => (
                <div key={l.id} className="py-2 flex items-center justify-between gap-2">
                  <div>
                    <span className="font-medium">{l.category}</span> — <span className="text-[var(--text-secondary)]">{l.description}</span>
                    <div className="text-[10px] text-[var(--text-muted)]">{formatDate(l.date, db.settings.dateFormat)}</div>
                  </div>
                  <span className="font-semibold tabular-nums">{formatCurrency(l.amount, sym)}</span>
                </div>
              ))}
            </div>
            {canUpdate && batch.closeStatus !== 'closed' && (
              <div className="pt-3 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-4 gap-2 no-print">
                <Select value={expCat} onChange={(e) => setExpCat(e.target.value)}>
                  {db.settings.dictionaries.expenseCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                </Select>
                <Input placeholder="Description" value={expDesc} onChange={(e) => setExpDesc(e.target.value)} className="sm:col-span-1" />
                <Input type="number" placeholder="Amount" value={expAmt} onChange={(e) => setExpAmt(e.target.value)} />
                <Button
                  size="sm"
                  onClick={() => {
                    const res = addBatchExpenseLine(batch.id, { date: todayIso(), category: expCat, description: expDesc || expCat, amount: Number(expAmt) });
                    if (!res.ok) { pushToast({ type: 'error', title: res.error || 'Error' }); return; }
                    setExpDesc(''); setExpAmt('');
                    pushToast({ type: 'success', title: 'Expense added' });
                  }}
                >
                  Add Line
                </Button>
              </div>
            )}
          </Card>

          <Card className="p-4 space-y-3">
            <h3 className="text-sm font-semibold font-sans">Settlement Payments (Demo Ledger)</h3>
            <div className="divide-y divide-[var(--border)] text-xs">
              {batch.payments.length === 0 ? (
                <p className="text-[var(--text-muted)] py-2">No settlement payments posted yet.</p>
              ) : (
                batch.payments.map((p) => (
                  <div key={p.id} className="py-2 flex items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-medium">{p.reference}</span> · {p.note}
                      <div className="text-[10px] text-[var(--text-muted)]">{formatDate(p.date, db.settings.dateFormat)} · Simulated entry</div>
                    </div>
                    <span className="font-semibold tabular-nums text-[var(--olive)]">{formatCurrency(p.amount, sym)}</span>
                  </div>
                ))
              )}
            </div>
            {canUpdate && (
              <div className="pt-3 border-t border-[var(--border)] grid grid-cols-1 sm:grid-cols-3 gap-2 no-print">
                <Input type="number" placeholder="Payment amount" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} />
                <Input placeholder="Reference note" value={payNote} onChange={(e) => setPayNote(e.target.value)} />
                <Button
                  size="sm"
                  variant="amber"
                  onClick={() => {
                    const res = addBatchPayment(batch.id, {
                      date: todayIso(),
                      method: 'bank_transfer_demo',
                      amount: Number(payAmt),
                      reference: `DEMO-${Date.now().toString().slice(-4)}`,
                      note: payNote || 'Demo settlement entry',
                    });
                    if (!res.ok) { pushToast({ type: 'error', title: res.error || 'Error' }); return; }
                    setPayAmt(''); setPayNote('');
                    pushToast({ type: 'success', title: 'Demo payment posted' });
                  }}
                >
                  Post Settlement
                </Button>
              </div>
            )}
          </Card>
        </div>
        <CommentsPanel recordType="batch_cost" recordId={batch.id} />
      </div>
    </div>
  );
}
