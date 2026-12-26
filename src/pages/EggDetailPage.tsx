import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canPerform } from '@/domain/permissions';
import { Button, Card, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsPanel } from '@/components/ui/CommentsPanel';
import { formatDate, formatNumber } from '@/lib/utils';

export function EggDetailPage() {
  const { id } = useParams();
  const { db, currentRole, reviewEggCollection } = useAppStore();
  const pushToast = useToastStore((s) => s.push);

  const lot = db.eggCollections.find((e) => e.id === id);
  if (!lot) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm">Egg collection lot not found.</p>
        <Link to="/egg-collection" className="text-xs text-[var(--olive)] hover:underline mt-2 inline-block">← Back</Link>
      </Card>
    );
  }
  const flock = db.flocks.find((f) => f.id === lot.flockId);
  const linkedOrders = db.orders.filter((o) => o.lotId === lot.id);
  const canApprove = canPerform(currentRole, 'approve', 'egg_collection');

  return (
    <div className="space-y-5">
      <Link to="/egg-collection" className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--olive)]">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Egg & Output Collection
      </Link>
      <PageHeader
        title={`Egg Lot ${lot.lotCode}`}
        subtitle={`${lot.refId} · ${lot.grade} · Flock ${flock?.flockCode ?? '—'} · ${formatDate(lot.collectionDate, db.settings.dateFormat)}`}
        actions={
          canApprove && (
            <>
              <Button size="sm" variant="primary" onClick={() => { reviewEggCollection(lot.id, 'accepted', 'approved'); pushToast({ type: 'success', title: 'Lot accepted' }); }}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Accept Lot
              </Button>
              <Button size="sm" variant="danger" onClick={() => { reviewEggCollection(lot.id, 'rejected', 'rejected'); pushToast({ type: 'warning', title: 'Lot rejected' }); }}>
                <XCircle className="w-3.5 h-3.5" /> Reject
              </Button>
            </>
          )
        }
      />
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Status</div><div className="mt-1"><StatusBadge status={lot.status} /></div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Recorded</div><div className="text-lg font-semibold tabular-nums mt-0.5">{formatNumber(lot.recordedQuantity)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Accepted</div><div className="text-lg font-semibold tabular-nums text-[var(--olive)] mt-0.5">{formatNumber(lot.acceptedQuantity)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Trays ({lot.traySize}/tray)</div><div className="text-lg font-semibold tabular-nums mt-0.5">{lot.acceptedTrays} +{lot.looseEggs}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Available</div><div className="text-lg font-semibold tabular-nums text-[var(--amber)] mt-0.5">{formatNumber(lot.availableQuantity)}</div></Card>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border)] text-sm font-semibold">Linked Allocations & Orders ({linkedOrders.length})</div>
          <div className="divide-y divide-[var(--border)]">
            {linkedOrders.length === 0 ? (
              <p className="p-4 text-xs text-[var(--text-muted)]">No orders allocated from this lot yet.</p>
            ) : (
              linkedOrders.map((o) => {
                const buyer = db.buyers.find((b) => b.id === o.buyerId);
                return (
                  <Link key={o.id} to={`/orders-dispatch/${o.id}`} className="px-4 py-3 flex items-center justify-between text-xs hover:bg-[var(--bg-subtle)]/40">
                    <div>
                      <span className="font-mono font-semibold text-[var(--olive)]">{o.refId}</span> · {buyer?.name ?? 'Buyer'}
                      <div className="text-[var(--text-muted)]">{o.quantityTrays} trays ({o.returnTrays} returned)</div>
                    </div>
                    <StatusBadge status={o.status} />
                  </Link>
                );
              })
            )}
          </div>
        </Card>
        <CommentsPanel recordType="egg_collection" recordId={lot.id} />
      </div>
    </div>
  );
}
