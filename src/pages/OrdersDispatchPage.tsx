import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Download } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canExport, canPerform } from '@/domain/permissions';
import { computeOrderMetrics } from '@/domain/rules';
import { Button, Card, Field, Input, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency, formatDate, todayIso } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';
import type { OrderDispatch } from '@/domain/types';

export function OrdersDispatchPage() {
  const { db, currentRole, saveOrder, transitionOrderStatus } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const sym = db.settings.currencySymbol;

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<OrderDispatch | null>(null);
  const [formError, setFormError] = useState('');

  const acceptedLots = db.eggCollections.filter((e) => e.status === 'accepted');
  const [form, setForm] = useState({
    buyerId: db.buyers[0]?.id ?? '',
    outputType: db.settings.dictionaries.outputTypes[0] ?? 'Grade A Trays',
    lotId: acceptedLots[0]?.id ?? '',
    quantityTrays: 20,
    ratePerTray: 185,
    returnTrays: 0,
    returnReason: '',
    paidAmount: 0,
    deliveryDate: todayIso(),
    status: 'allocated' as OrderDispatch['status'],
    notes: '',
  });

  const selectedLot = db.eggCollections.find((e) => e.id === form.lotId);
  const liveCalc = useMemo(
    () =>
      computeOrderMetrics({
        quantityTrays: form.quantityTrays,
        traySizeSnapshot: selectedLot?.traySize ?? 30,
        ratePerTray: form.ratePerTray,
        returnTrays: form.returnTrays,
        paidAmount: form.paidAmount,
      }),
    [form, selectedLot]
  );

  const canCreate = canPerform(currentRole, 'create', 'orders_dispatch');
  const canUpdate = canPerform(currentRole, 'update', 'orders_dispatch');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.orders
      .filter((o) => {
        if (statusFilter !== 'all' && o.status !== statusFilter) return false;
        if (!q) return true;
        const buyer = db.buyers.find((b) => b.id === o.buyerId);
        const lot = db.eggCollections.find((e) => e.id === o.lotId);
        return (
          o.refId.toLowerCase().includes(q) ||
          o.invoiceRef.toLowerCase().includes(q) ||
          (buyer?.name.toLowerCase().includes(q) ?? false) ||
          (lot?.lotCode.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.deliveryDate.localeCompare(a.deliveryDate));
  }, [db.orders, db.buyers, db.eggCollections, search, statusFilter]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveOrder({ ...form, id: editing?.id });
    if (!res.ok) {
      setFormError(res.error || 'Could not save order.');
      return;
    }
    pushToast({ type: 'success', title: editing ? 'Order updated' : 'Order created', description: `${form.quantityTrays} trays allocated.` });
    setModalOpen(false);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders & Dispatch"
        subtitle="Allocate accepted egg lots to buyers, stage dispatches, and reconcile returns & balances."
        actions={
          <>
            {canExport(currentRole) && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  exportToCsv(
                    'leo-poultry360-orders.csv',
                    filtered.map((o) => ({
                      RefID: o.refId,
                      Invoice: o.invoiceRef,
                      Buyer: db.buyers.find((b) => b.id === o.buyerId)?.name ?? '',
                      Lot: db.eggCollections.find((e) => e.id === o.lotId)?.lotCode ?? '',
                      OutputType: o.outputType,
                      Trays: o.quantityTrays,
                      RatePerTray: o.ratePerTray,
                      Returns: o.returnTrays,
                      NetAmount: o.netAmount,
                      Paid: o.paidAmount,
                      Balance: o.balanceAmount,
                      DeliveryDate: o.deliveryDate,
                      Status: o.status,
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
                    buyerId: db.buyers[0]?.id ?? '',
                    outputType: db.settings.dictionaries.outputTypes[0] ?? 'Grade A Trays',
                    lotId: acceptedLots[0]?.id ?? '',
                    quantityTrays: 20,
                    ratePerTray: 185,
                    returnTrays: 0,
                    returnReason: '',
                    paidAmount: 0,
                    deliveryDate: todayIso(),
                    status: 'allocated',
                    notes: '',
                  });
                  setModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" /> New Order
              </Button>
            )}
          </>
        }
      />

      <Card className="p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search order, invoice, buyer, lot..."
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] pl-8 pr-3 py-1.5 text-xs w-60"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs">
          <option value="all">All Statuses</option>
          <option value="draft">Draft</option>
          <option value="allocated">Allocated</option>
          <option value="staged">Staged</option>
          <option value="dispatched">Dispatched</option>
          <option value="delivered">Delivered</option>
          <option value="partial_return">Partial Return</option>
          <option value="cancelled">Cancelled</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
              <tr>
                <th className="text-left px-3 py-2.5 font-semibold">Ref / Invoice</th>
                <th className="text-left px-3 py-2.5 font-semibold">Buyer</th>
                <th className="text-left px-3 py-2.5 font-semibold">Lot</th>
                <th className="text-right px-3 py-2.5 font-semibold">Trays</th>
                <th className="text-right px-3 py-2.5 font-semibold">Rate</th>
                <th className="text-right px-3 py-2.5 font-semibold">Returns</th>
                <th className="text-right px-3 py-2.5 font-semibold">Net Amount</th>
                <th className="text-right px-3 py-2.5 font-semibold">Balance</th>
                <th className="text-left px-3 py-2.5 font-semibold">Delivery</th>
                <th className="text-left px-3 py-2.5 font-semibold">Status</th>
                <th className="text-right px-3 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filtered.map((o) => {
                const buyer = db.buyers.find((b) => b.id === o.buyerId);
                const lot = db.eggCollections.find((e) => e.id === o.lotId);
                return (
                  <tr key={o.id} className="hover:bg-[var(--bg-subtle)]/40">
                    <td className="px-3 py-2.5 font-mono">
                      <Link to={`/orders-dispatch/${o.id}`} className="text-[var(--olive)] hover:underline font-semibold">{o.refId}</Link>
                      <div className="text-[10px] text-[var(--text-muted)]">{o.invoiceRef}</div>
                    </td>
                    <td className="px-3 py-2.5 font-medium max-w-[180px] truncate">{buyer?.name ?? '—'}</td>
                    <td className="px-3 py-2.5 font-mono">{lot?.lotCode ?? '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{o.quantityTrays}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(o.ratePerTray, sym)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{o.returnTrays > 0 ? o.returnTrays : '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{formatCurrency(o.netAmount, sym)}</td>
                    <td className={`px-3 py-2.5 text-right tabular-nums ${o.balanceAmount > 0 ? 'text-[var(--amber)] font-medium' : 'text-[var(--olive)]'}`}>
                      {formatCurrency(o.balanceAmount, sym)}
                    </td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(o.deliveryDate, db.settings.dateFormat)}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={o.status} /></td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-2">
                      {canUpdate && o.status === 'allocated' && (
                        <button onClick={() => { transitionOrderStatus(o.id, 'dispatched'); pushToast({ type: 'success', title: `Dispatched ${o.refId}` }); }} className="text-[var(--olive)] hover:underline cursor-pointer">
                          Dispatch
                        </button>
                      )}
                      {canUpdate && o.status === 'dispatched' && (
                        <button onClick={() => { transitionOrderStatus(o.id, 'delivered'); pushToast({ type: 'success', title: `Delivered ${o.refId}` }); }} className="text-[var(--olive)] hover:underline cursor-pointer">
                          Deliver
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setEditing(o);
                          setFormError('');
                          setForm({
                            buyerId: o.buyerId,
                            outputType: o.outputType,
                            lotId: o.lotId,
                            quantityTrays: o.quantityTrays,
                            ratePerTray: o.ratePerTray,
                            returnTrays: o.returnTrays,
                            returnReason: o.returnReason,
                            paidAmount: o.paidAmount,
                            deliveryDate: o.deliveryDate,
                            status: o.status,
                            notes: o.notes,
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
        title={editing ? `Edit Order ${editing.refId}` : 'Create Order & Allocate Lot'}
        subtitle="Only accepted egg lots can be allocated. Over-allocation is automatically prevented."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>Save Order</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {formError && <div className="sm:col-span-2 p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label="Buyer" required>
            <Select value={form.buyerId} onChange={(e) => setForm({ ...form, buyerId: e.target.value })}>
              {db.buyers.map((b) => <option key={b.id} value={b.id}>{b.name} — {b.location}</option>)}
            </Select>
          </Field>
          <Field label="Output Type">
            <Select value={form.outputType} onChange={(e) => setForm({ ...form, outputType: e.target.value })}>
              {db.settings.dictionaries.outputTypes.map((t) => <option key={t} value={t}>{t}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Accepted Source Lot" required>
              <Select value={form.lotId} onChange={(e) => setForm({ ...form, lotId: e.target.value })}>
                {acceptedLots.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.lotCode} · {e.grade} · Avail: {Math.floor(e.availableQuantity / e.traySize)} trays ({e.availableQuantity} eggs)
                  </option>
                ))}
              </Select>
            </Field>
          </div>
          <Field label="Quantity (trays)" required><Input type="number" min={1} value={form.quantityTrays} onChange={(e) => setForm({ ...form, quantityTrays: Number(e.target.value) })} /></Field>
          <Field label="Rate per Tray (INR)" required><Input type="number" min={0} step="0.5" value={form.ratePerTray} onChange={(e) => setForm({ ...form, ratePerTray: Number(e.target.value) })} /></Field>
          <Field label="Return Trays"><Input type="number" min={0} value={form.returnTrays} onChange={(e) => setForm({ ...form, returnTrays: Number(e.target.value) })} /></Field>
          <Field label="Paid Amount (Demo Ledger)"><Input type="number" min={0} step="1" value={form.paidAmount} onChange={(e) => setForm({ ...form, paidAmount: Number(e.target.value) })} /></Field>
          <Field label="Delivery Date" required><Input type="date" value={form.deliveryDate} onChange={(e) => setForm({ ...form, deliveryDate: e.target.value })} /></Field>
          <Field label="Order Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as OrderDispatch['status'] })}>
              <option value="draft">Draft</option>
              <option value="allocated">Allocated</option>
              <option value="staged">Staged</option>
              <option value="dispatched">Dispatched</option>
              <option value="delivered">Delivered</option>
              <option value="partial_return">Partial Return</option>
              <option value="cancelled">Cancelled</option>
            </Select>
          </Field>
          <div className="sm:col-span-2 p-3 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border)] text-xs flex flex-wrap justify-between gap-2">
            <span>Subtotal: <strong>{formatCurrency(liveCalc.subtotal, sym)}</strong></span>
            <span>Return Credit: <strong>{formatCurrency(liveCalc.returnCredit, sym)}</strong></span>
            <span>Net: <strong>{formatCurrency(liveCalc.netAmount, sym)}</strong></span>
            <span>Balance: <strong className="text-[var(--amber)]">{formatCurrency(liveCalc.balanceAmount, sym)}</strong></span>
          </div>
          <div className="sm:col-span-2"><Field label="Notes / Return Reason"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field></div>
        </form>
      </Modal>
    </div>
  );
}
