import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Printer } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canPerform } from '@/domain/permissions';
import { Button, Card, Input, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsPanel } from '@/components/ui/CommentsPanel';
import { formatCurrency, formatDate } from '@/lib/utils';

export function OrderDetailPage() {
  const { id } = useParams();
  const { db, currentRole, transitionOrderStatus, recordOrderPayment } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const sym = db.settings.currencySymbol;
  const [payAmount, setPayAmount] = useState('');

  const order = db.orders.find((o) => o.id === id);
  if (!order) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm">Order not found.</p>
        <Link to="/orders-dispatch" className="text-xs text-[var(--olive)] hover:underline mt-2 inline-block">← Back</Link>
      </Card>
    );
  }
  const buyer = db.buyers.find((b) => b.id === order.buyerId);
  const lot = db.eggCollections.find((e) => e.id === order.lotId);
  const canUpdate = canPerform(currentRole, 'update', 'orders_dispatch');

  return (
    <div className="space-y-5">
      <div className="no-print">
        <Link to="/orders-dispatch" className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--olive)]">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Orders & Dispatch
        </Link>
      </div>
      <PageHeader
        title={`Order ${order.refId}`}
        subtitle={`Invoice ${order.invoiceRef} · ${buyer?.name ?? 'Buyer'} · Delivery ${formatDate(order.deliveryDate, db.settings.dateFormat)}`}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print Invoice
            </Button>
            {canUpdate && order.status === 'allocated' && (
              <Button size="sm" variant="amber" onClick={() => { transitionOrderStatus(order.id, 'dispatched'); pushToast({ type: 'success', title: 'Dispatched' }); }}>Mark Dispatched</Button>
            )}
            {canUpdate && order.status === 'dispatched' && (
              <Button size="sm" variant="primary" onClick={() => { transitionOrderStatus(order.id, 'delivered'); pushToast({ type: 'success', title: 'Delivered' }); }}>Mark Delivered</Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <div className="text-xs text-[var(--text-muted)]">Source Egg Lot</div>
              <Link to={`/egg-collection/${lot?.id ?? ''}`} className="font-mono font-semibold text-sm text-[var(--olive)] hover:underline">
                {lot?.lotCode ?? '—'} ({order.outputType})
              </Link>
            </div>
            <StatusBadge status={order.status} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[var(--bg-subtle)]"><div className="text-[var(--text-muted)]">Trays</div><div className="text-lg font-semibold tabular-nums">{order.quantityTrays}</div></div>
            <div className="p-3 rounded-lg bg-[var(--bg-subtle)]"><div className="text-[var(--text-muted)]">Net Amount</div><div className="text-lg font-semibold tabular-nums">{formatCurrency(order.netAmount, sym)}</div></div>
            <div className="p-3 rounded-lg bg-[var(--bg-subtle)]"><div className="text-[var(--text-muted)]">Paid (Demo)</div><div className="text-lg font-semibold tabular-nums text-[var(--olive)]">{formatCurrency(order.paidAmount, sym)}</div></div>
            <div className="p-3 rounded-lg bg-[var(--bg-subtle)]"><div className="text-[var(--text-muted)]">Balance</div><div className="text-lg font-semibold tabular-nums text-[var(--amber)]">{formatCurrency(order.balanceAmount, sym)}</div></div>
          </div>

          {canUpdate && order.balanceAmount > 0 && (
            <div className="pt-3 border-t border-[var(--border)] flex flex-wrap items-center gap-2 no-print">
              <span className="text-xs font-medium">Post Demo Payment:</span>
              <Input
                type="number"
                min={1}
                placeholder={`Up to ${order.balanceAmount}`}
                value={payAmount}
                onChange={(e) => setPayAmount(e.target.value)}
                className="w-40"
              />
              <Button
                size="sm"
                variant="primary"
                onClick={() => {
                  const amt = Number(payAmount);
                  const res = recordOrderPayment(order.id, amt, 'Simulated payment entry');
                  if (!res.ok) {
                    pushToast({ type: 'error', title: res.error || 'Payment failed' });
                    return;
                  }
                  setPayAmount('');
                  pushToast({ type: 'success', title: 'Demo payment recorded' });
                }}
              >
                Post Entry
              </Button>
            </div>
          )}
        </Card>
        <CommentsPanel recordType="orders_dispatch" recordId={order.id} />
      </div>
    </div>
  );
}
