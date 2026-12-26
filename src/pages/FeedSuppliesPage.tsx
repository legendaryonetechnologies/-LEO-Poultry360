import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, Download, ArrowDownToLine, ArrowUpFromLine, ShieldAlert } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canExport, canPerform } from '@/domain/permissions';
import { daysUntilExpiry } from '@/domain/rules';
import { Button, Card, Field, Input, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { formatCurrency, formatDate, formatNumber, todayIso } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';
import type { FeedItem } from '@/domain/types';

export function FeedSuppliesPage() {
  const { db, currentRole, saveFeedItem, issueFeedStock, receiveFeedStock, setFeedStatus } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const sym = db.settings.currencySymbol;
  const today = todayIso();

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FeedItem | null>(null);
  const [issueTarget, setIssueTarget] = useState<FeedItem | null>(null);
  const [receiveTarget, setReceiveTarget] = useState<FeedItem | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    sku: '',
    itemName: '',
    category: db.settings.dictionaries.feedCategories[0] ?? 'Mash Feed',
    supplierName: '',
    supplierLot: '',
    receivedQuantity: 500,
    issuedQuantity: 0,
    unit: 'kg',
    receivedDate: today,
    expiryDate: '2027-06-30',
    unitCost: 30,
    reorderPoint: 200,
    defaultFlockId: '',
    stockStatus: 'accepted' as FeedItem['stockStatus'],
    notes: '',
  });
  const [moveQty, setMoveQty] = useState(100);
  const [moveFlock, setMoveFlock] = useState('');
  const [moveDate, setMoveDate] = useState(today);
  const [moveRef, setMoveRef] = useState('');
  const [moveNote, setMoveNote] = useState('');

  const canCreate = canPerform(currentRole, 'create', 'feed_supplies');
  const canUpdate = canPerform(currentRole, 'update', 'feed_supplies');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.feedItems.filter((f) => {
      if (statusFilter === 'low_stock' && !(f.stockStatus === 'accepted' && f.balanceQuantity <= f.reorderPoint)) return false;
      if (statusFilter !== 'all' && statusFilter !== 'low_stock' && f.stockStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        f.sku.toLowerCase().includes(q) ||
        f.itemName.toLowerCase().includes(q) ||
        f.supplierLot.toLowerCase().includes(q) ||
        f.supplierName.toLowerCase().includes(q)
      );
    });
  }, [db.feedItems, search, statusFilter]);

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveFeedItem({ ...form, defaultFlockId: form.defaultFlockId || undefined, id: editing?.id });
    if (!res.ok) {
      setFormError(res.error || 'Could not save feed item.');
      return;
    }
    pushToast({ type: 'success', title: editing ? 'Feed lot updated' : 'Feed lot received', description: form.sku });
    setModalOpen(false);
  };

  const handleIssue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!issueTarget) return;
    const res = issueFeedStock(issueTarget.id, moveQty, moveFlock || undefined, moveDate, moveNote);
    if (!res.ok) {
      setFormError(res.error || 'Issue failed.');
      return;
    }
    pushToast({ type: 'success', title: 'Stock issued', description: `${moveQty} ${issueTarget.unit} of ${issueTarget.sku}` });
    setIssueTarget(null);
  };

  const handleReceive = (e: React.FormEvent) => {
    e.preventDefault();
    if (!receiveTarget) return;
    const res = receiveFeedStock(receiveTarget.id, moveQty, moveRef, moveDate, moveNote);
    if (!res.ok) {
      setFormError(res.error || 'Receive failed.');
      return;
    }
    pushToast({ type: 'success', title: 'Stock received', description: `+${moveQty} ${receiveTarget.unit} of ${receiveTarget.sku}` });
    setReceiveTarget(null);
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Feed & Supplies"
        subtitle="Receive and issue logged stock with expiry quarantine. No suggested feed dosage or medical product guidance."
        actions={
          <>
            {canExport(currentRole) && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  exportToCsv(
                    'leo-poultry360-feed.csv',
                    filtered.map((f) => ({
                      RefID: f.refId,
                      SKU: f.sku,
                      ItemName: f.itemName,
                      SupplierLot: f.supplierLot,
                      Received: f.receivedQuantity,
                      Issued: f.issuedQuantity,
                      Balance: f.balanceQuantity,
                      Unit: f.unit,
                      ReceivedDate: f.receivedDate,
                      ExpiryDate: f.expiryDate,
                      UnitCost: f.unitCost,
                      TotalCost: f.totalCost,
                      Status: f.stockStatus,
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
                    sku: '',
                    itemName: '',
                    category: db.settings.dictionaries.feedCategories[0] ?? 'Mash Feed',
                    supplierName: '',
                    supplierLot: '',
                    receivedQuantity: 500,
                    issuedQuantity: 0,
                    unit: 'kg',
                    receivedDate: today,
                    expiryDate: '2027-06-30',
                    unitCost: 30,
                    reorderPoint: 200,
                    defaultFlockId: '',
                    stockStatus: 'accepted',
                    notes: '',
                  });
                  setModalOpen(true);
                }}
              >
                <Plus className="w-3.5 h-3.5" /> Receive New Lot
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
            placeholder="Search SKU, lot, supplier..."
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] pl-8 pr-3 py-1.5 text-xs w-56"
          />
        </div>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs">
          <option value="all">All Stock Statuses</option>
          <option value="accepted">Accepted</option>
          <option value="low_stock">Below Reorder Point</option>
          <option value="held_quarantine">Held / Quarantine</option>
          <option value="expired">Expired</option>
          <option value="rejected">Rejected</option>
          <option value="depleted">Depleted</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
              <tr>
                <th className="text-left px-3 py-2.5 font-semibold">Ref ID</th>
                <th className="text-left px-3 py-2.5 font-semibold">SKU / Item</th>
                <th className="text-left px-3 py-2.5 font-semibold">Supplier Lot</th>
                <th className="text-right px-3 py-2.5 font-semibold">Balance</th>
                <th className="text-right px-3 py-2.5 font-semibold">Issued</th>
                <th className="text-left px-3 py-2.5 font-semibold">Received</th>
                <th className="text-left px-3 py-2.5 font-semibold">Expiry</th>
                <th className="text-right px-3 py-2.5 font-semibold">Unit Cost</th>
                <th className="text-left px-3 py-2.5 font-semibold">Status</th>
                <th className="text-right px-3 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filtered.map((f) => {
                const days = daysUntilExpiry(f.expiryDate, today);
                const isLow = f.stockStatus === 'accepted' && f.balanceQuantity <= f.reorderPoint;
                const isSoon = days >= 0 && days <= db.settings.expiryWarningDays;
                return (
                  <tr key={f.id} className="hover:bg-[var(--bg-subtle)]/40">
                    <td className="px-3 py-2.5 font-mono">
                      <Link to={`/feed-supplies/${f.id}`} className="text-[var(--olive)] hover:underline font-medium">{f.refId}</Link>
                    </td>
                    <td className="px-3 py-2.5">
                      <div className="font-mono font-semibold text-[var(--text)]">{f.sku}</div>
                      <div className="text-[11px] text-[var(--text-muted)] max-w-[180px] truncate">{f.itemName}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono">{f.supplierLot}</td>
                    <td className={`px-3 py-2.5 text-right tabular-nums font-semibold ${isLow ? 'text-[var(--amber)]' : ''}`}>
                      {formatNumber(f.balanceQuantity)} {f.unit}
                      {isLow && <div className="text-[10px] font-normal text-[var(--amber)]">Low (≤{f.reorderPoint})</div>}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(f.issuedQuantity)} {f.unit}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(f.receivedDate, db.settings.dateFormat)}</td>
                    <td className={`px-3 py-2.5 whitespace-nowrap ${days < 0 ? 'text-[var(--danger)] font-semibold' : isSoon ? 'text-[var(--amber)] font-medium' : ''}`}>
                      {formatDate(f.expiryDate, db.settings.dateFormat)}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatCurrency(f.unitCost, sym)}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={f.stockStatus} /></td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1">
                      {canUpdate && f.stockStatus === 'accepted' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Issue stock"
                          onClick={() => {
                            setFormError('');
                            setMoveQty(Math.min(100, f.balanceQuantity));
                            setMoveFlock(f.defaultFlockId ?? db.flocks[0]?.id ?? '');
                            setMoveDate(today);
                            setMoveNote('');
                            setIssueTarget(f);
                          }}
                        >
                          <ArrowUpFromLine className="w-3.5 h-3.5 text-[var(--amber)]" />
                        </Button>
                      )}
                      {canUpdate && f.stockStatus !== 'rejected' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Receive stock"
                          onClick={() => {
                            setFormError('');
                            setMoveQty(200);
                            setMoveRef(f.supplierLot);
                            setMoveDate(today);
                            setMoveNote('');
                            setReceiveTarget(f);
                          }}
                        >
                          <ArrowDownToLine className="w-3.5 h-3.5 text-[var(--olive)]" />
                        </Button>
                      )}
                      {canUpdate && f.stockStatus === 'accepted' && (
                        <Button
                          size="sm"
                          variant="ghost"
                          title="Quarantine / Hold"
                          onClick={() => {
                            setFeedStatus(f.id, 'held_quarantine', 'Moved to manual quarantine hold');
                            pushToast({ type: 'warning', title: `${f.sku} placed on hold` });
                          }}
                        >
                          <ShieldAlert className="w-3.5 h-3.5 text-[var(--danger)]" />
                        </Button>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Receive / Edit Lot Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Feed Lot ${editing.sku}` : 'Receive Feed / Supply Lot'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>Save Lot</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {formError && <div className="sm:col-span-2 p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label="SKU" required><Input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} placeholder="FD-MSH-11" /></Field>
          <Field label="Item Name" required><Input value={form.itemName} onChange={(e) => setForm({ ...form, itemName: e.target.value })} placeholder="Layer Mash Lot (Label)" /></Field>
          <Field label="Category">
            <Select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              {db.settings.dictionaries.feedCategories.map((c) => <option key={c} value={c}>{c}</option>)}
            </Select>
          </Field>
          <Field label="Supplier Name"><Input value={form.supplierName} onChange={(e) => setForm({ ...form, supplierName: e.target.value })} /></Field>
          <Field label="Supplier Lot" required><Input value={form.supplierLot} onChange={(e) => setForm({ ...form, supplierLot: e.target.value })} /></Field>
          <Field label="Unit"><Input value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} /></Field>
          <Field label="Received Quantity" required><Input type="number" min={0} value={form.receivedQuantity} onChange={(e) => setForm({ ...form, receivedQuantity: Number(e.target.value) })} /></Field>
          <Field label="Unit Cost (INR)" required><Input type="number" min={0} step="0.01" value={form.unitCost} onChange={(e) => setForm({ ...form, unitCost: Number(e.target.value) })} /></Field>
          <Field label="Received Date" required><Input type="date" value={form.receivedDate} onChange={(e) => setForm({ ...form, receivedDate: e.target.value })} /></Field>
          <Field label="Expiry Date" required><Input type="date" value={form.expiryDate} onChange={(e) => setForm({ ...form, expiryDate: e.target.value })} /></Field>
          <Field label="Reorder Point"><Input type="number" min={0} value={form.reorderPoint} onChange={(e) => setForm({ ...form, reorderPoint: Number(e.target.value) })} /></Field>
          <Field label="Initial Stock Status">
            <Select value={form.stockStatus} onChange={(e) => setForm({ ...form, stockStatus: e.target.value as FeedItem['stockStatus'] })}>
              <option value="accepted">Accepted</option>
              <option value="held_quarantine">Held / Quarantine</option>
              <option value="rejected">Rejected</option>
            </Select>
          </Field>
          <div className="sm:col-span-2"><Field label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field></div>
        </form>
      </Modal>

      {/* Issue Stock Modal */}
      <Modal
        open={Boolean(issueTarget)}
        onClose={() => setIssueTarget(null)}
        title={`Issue Stock — ${issueTarget?.sku ?? ''}`}
        subtitle={`Available balance: ${issueTarget?.balanceQuantity ?? 0} ${issueTarget?.unit ?? ''}`}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIssueTarget(null)}>Cancel</Button>
            <Button variant="amber" onClick={handleIssue}>Issue Stock</Button>
          </>
        }
      >
        <form onSubmit={handleIssue} className="space-y-3">
          {formError && <div className="p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label={`Quantity (${issueTarget?.unit ?? ''})`} required><Input type="number" min={1} value={moveQty} onChange={(e) => setMoveQty(Number(e.target.value))} /></Field>
          <Field label="Linked Flock (optional)">
            <Select value={moveFlock} onChange={(e) => setMoveFlock(e.target.value)}>
              <option value="">General Store Issue</option>
              {db.flocks.filter((f) => f.status === 'active').map((f) => <option key={f.id} value={f.id}>{f.flockCode}</option>)}
            </Select>
          </Field>
          <Field label="Issue Date" required><Input type="date" value={moveDate} onChange={(e) => setMoveDate(e.target.value)} /></Field>
          <Field label="Note"><Textarea rows={2} value={moveNote} onChange={(e) => setMoveNote(e.target.value)} /></Field>
        </form>
      </Modal>

      {/* Receive More Stock Modal */}
      <Modal
        open={Boolean(receiveTarget)}
        onClose={() => setReceiveTarget(null)}
        title={`Receive Stock — ${receiveTarget?.sku ?? ''}`}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setReceiveTarget(null)}>Cancel</Button>
            <Button variant="primary" onClick={handleReceive}>Record Receipt</Button>
          </>
        }
      >
        <form onSubmit={handleReceive} className="space-y-3">
          {formError && <div className="p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label={`Quantity (${receiveTarget?.unit ?? ''})`} required><Input type="number" min={1} value={moveQty} onChange={(e) => setMoveQty(Number(e.target.value))} /></Field>
          <Field label="Supplier Reference"><Input value={moveRef} onChange={(e) => setMoveRef(e.target.value)} /></Field>
          <Field label="Date" required><Input type="date" value={moveDate} onChange={(e) => setMoveDate(e.target.value)} /></Field>
          <Field label="Note"><Textarea rows={2} value={moveNote} onChange={(e) => setMoveNote(e.target.value)} /></Field>
        </form>
      </Modal>
    </div>
  );
}
