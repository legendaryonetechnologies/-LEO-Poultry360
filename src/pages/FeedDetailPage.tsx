import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, ShieldAlert, XCircle } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canPerform } from '@/domain/permissions';
import { Button, Card, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsPanel } from '@/components/ui/CommentsPanel';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';

export function FeedDetailPage() {
  const { id } = useParams();
  const { db, currentRole, setFeedStatus } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const sym = db.settings.currencySymbol;

  const item = db.feedItems.find((f) => f.id === id);
  if (!item) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm">Feed lot not found.</p>
        <Link to="/feed-supplies" className="text-xs text-[var(--olive)] hover:underline mt-2 inline-block">← Back</Link>
      </Card>
    );
  }
  const canUpdate = canPerform(currentRole, 'update', 'feed_supplies');

  return (
    <div className="space-y-5">
      <Link to="/feed-supplies" className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--olive)]">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Feed & Supplies
      </Link>
      <PageHeader
        title={`${item.sku} — ${item.itemName}`}
        subtitle={`${item.refId} · Supplier Lot ${item.supplierLot} · ${item.supplierName}`}
        actions={
          canUpdate && (
            <>
              <Button size="sm" variant="primary" onClick={() => { setFeedStatus(item.id, 'accepted', 'Released after manual review'); pushToast({ type: 'success', title: 'Marked accepted' }); }}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Accept / Release
              </Button>
              <Button size="sm" variant="amber" onClick={() => { setFeedStatus(item.id, 'held_quarantine', 'Held for expiry / quality review'); pushToast({ type: 'warning', title: 'Placed on hold' }); }}>
                <ShieldAlert className="w-3.5 h-3.5" /> Quarantine Hold
              </Button>
              <Button size="sm" variant="danger" onClick={() => { setFeedStatus(item.id, 'rejected', 'Rejected lot'); pushToast({ type: 'error', title: 'Marked rejected' }); }}>
                <XCircle className="w-3.5 h-3.5" /> Reject
              </Button>
            </>
          )
        }
      />
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Status</div><div className="mt-1"><StatusBadge status={item.stockStatus} /></div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Balance</div><div className="text-lg font-semibold tabular-nums mt-0.5">{formatNumber(item.balanceQuantity)} {item.unit}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Total Value</div><div className="text-lg font-semibold tabular-nums mt-0.5">{formatCurrency(item.totalCost, sym)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Expiry Date</div><div className="text-base font-semibold mt-0.5">{formatDate(item.expiryDate, db.settings.dateFormat)}</div></Card>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border)] text-sm font-semibold">Movement Ledger ({item.movements.length})</div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-subtle)]">
                <tr>
                  <th className="text-left px-3 py-2">Date</th>
                  <th className="text-left px-3 py-2">Type</th>
                  <th className="text-right px-3 py-2">Quantity</th>
                  <th className="text-left px-3 py-2">Reference</th>
                  <th className="text-left px-3 py-2">By</th>
                  <th className="text-left px-3 py-2">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {item.movements.map((m) => (
                  <tr key={m.id}>
                    <td className="px-3 py-2 whitespace-nowrap">{formatDate(m.date, db.settings.dateFormat)}</td>
                    <td className="px-3 py-2 uppercase text-[10px] font-semibold">{m.type}</td>
                    <td className="px-3 py-2 text-right tabular-nums">{m.quantity > 0 ? `${m.quantity} ${m.unit}` : '—'}</td>
                    <td className="px-3 py-2 font-mono">{m.reference}</td>
                    <td className="px-3 py-2">{m.recordedBy}</td>
                    <td className="px-3 py-2 text-[var(--text-secondary)]">{m.note}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <CommentsPanel recordType="feed_supplies" recordId={item.id} />
      </div>
    </div>
  );
}
