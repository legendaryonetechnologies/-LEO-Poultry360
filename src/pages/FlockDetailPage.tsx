import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, Printer, ClipboardList, Egg, Calculator, ArrowLeftRight } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canPerform } from '@/domain/permissions';
import { Button, Card, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsPanel } from '@/components/ui/CommentsPanel';
import { formatCurrency, formatDate, formatNumber } from '@/lib/utils';

export function FlockDetailPage() {
  const { id } = useParams();
  const { db, currentRole, reviewFlock } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const sym = db.settings.currencySymbol;

  const flock = db.flocks.find((f) => f.id === id);
  if (!flock) {
    return (
      <Card className="p-8 text-center space-y-3">
        <p className="text-sm font-medium text-[var(--text)]">Flock record not found.</p>
        <Link to="/sheds-flocks" className="text-xs text-[var(--olive)] hover:underline">← Back to Sheds & Flocks</Link>
      </Card>
    );
  }

  const shed = db.sheds.find((s) => s.id === flock.shedId);
  const dailyRecords = db.dailyRecords.filter((d) => d.flockId === flock.id && !d.archived).sort((a, b) => b.date.localeCompare(a.date));
  const eggLots = db.eggCollections.filter((e) => e.flockId === flock.id).sort((a, b) => b.collectionDate.localeCompare(a.collectionDate));
  const batches = db.batchCosts.filter((b) => b.flockId === flock.id);
  const canApprove = canPerform(currentRole, 'approve', 'sheds_flocks');

  const totalEggs = eggLots.filter((e) => e.status === 'accepted').reduce((s, e) => s + e.acceptedQuantity, 0);
  const totalMortality = dailyRecords.reduce((s, d) => s + d.mortalityLossCount, 0);

  return (
    <div className="space-y-5">
      <div className="no-print">
        <Link to="/sheds-flocks" className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--olive)]">
          <ArrowLeft className="w-3.5 h-3.5" /> Back to Sheds & Flocks
        </Link>
      </div>

      <PageHeader
        title={`Flock ${flock.flockCode}`}
        subtitle={`${flock.refId} · ${flock.typeBreedLabel} · ${flock.locationLabel}`}
        actions={
          <>
            <Button size="sm" variant="secondary" onClick={() => window.print()}>
              <Printer className="w-3.5 h-3.5" /> Print Sheet
            </Button>
            {canApprove && flock.approvalState === 'pending_review' && (
              <>
                <Button
                  size="sm"
                  variant="primary"
                  onClick={() => {
                    reviewFlock(flock.id, 'approved');
                    pushToast({ type: 'success', title: 'Flock approved' });
                  }}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> Approve
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    reviewFlock(flock.id, 'rejected');
                    pushToast({ type: 'warning', title: 'Flock rejected' });
                  }}
                >
                  <XCircle className="w-3.5 h-3.5" /> Reject
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-muted)]">Status / Review</div>
          <div className="flex flex-wrap gap-1.5 mt-1.5">
            <StatusBadge status={flock.status} />
            <StatusBadge status={flock.approvalState} />
          </div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-muted)]">Assigned Shed</div>
          <div className="text-base font-semibold mt-1">Shed {shed?.shedCode ?? '—'}</div>
          <div className="text-[11px] text-[var(--text-muted)]">Label cap: {formatNumber(shed?.capacityLabel ?? 0)}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-muted)]">Opening → Current</div>
          <div className="text-base font-semibold tabular-nums mt-1">
            {formatNumber(flock.recordedOpeningCount)} → {formatNumber(flock.currentCount)}
          </div>
          <div className="text-[11px] text-[var(--text-muted)]">Arrived {formatDate(flock.arrivalDate, db.settings.dateFormat)}</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-muted)]">Recorded Loss</div>
          <div className="text-base font-semibold tabular-nums mt-1 text-[var(--danger)]">{formatNumber(totalMortality)}</div>
          <div className="text-[11px] text-[var(--text-muted)]">{dailyRecords.length} daily logs</div>
        </Card>
        <Card className="p-3.5">
          <div className="text-[11px] text-[var(--text-muted)]">Accepted Eggs</div>
          <div className="text-base font-semibold tabular-nums mt-1 text-[var(--amber)]">{formatNumber(totalEggs)}</div>
          <div className="text-[11px] text-[var(--text-muted)]">{eggLots.length} collection lots</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-5">
        <div className="xl:col-span-2 space-y-5">
          {/* Linked Daily Logs */}
          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <ClipboardList className="w-4 h-4 text-[var(--olive)]" /> Daily Flock Records ({dailyRecords.length})
              </div>
              <Link to="/daily-records" className="text-xs text-[var(--olive)] hover:underline no-print">Open module</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="text-left px-3 py-2">Date</th>
                    <th className="text-right px-3 py-2">Opening</th>
                    <th className="text-right px-3 py-2">Add/Trf</th>
                    <th className="text-right px-3 py-2">Loss</th>
                    <th className="text-right px-3 py-2">Closing</th>
                    <th className="text-left px-3 py-2">Review</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {dailyRecords.length === 0 ? (
                    <tr><td colSpan={6} className="p-4 text-center text-[var(--text-muted)]">No daily records logged yet.</td></tr>
                  ) : (
                    dailyRecords.slice(0, 8).map((d) => (
                      <tr key={d.id} className="hover:bg-[var(--bg-subtle)]/40">
                        <td className="px-3 py-2">
                          <Link to={`/daily-records/${d.id}`} className="text-[var(--olive)] hover:underline font-medium">
                            {formatDate(d.date, db.settings.dateFormat)}
                          </Link>
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatNumber(d.openingCount)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{d.addedTransferred}</td>
                        <td className="px-3 py-2 text-right tabular-nums text-[var(--danger)]">{d.mortalityLossCount}</td>
                        <td className="px-3 py-2 text-right tabular-nums font-semibold">{formatNumber(d.closingCount)}</td>
                        <td className="px-3 py-2"><StatusBadge status={d.approvalState} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Linked Egg Lots */}
          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Egg className="w-4 h-4 text-[var(--amber)]" /> Egg & Output Lots ({eggLots.length})
              </div>
              <Link to="/egg-collection" className="text-xs text-[var(--olive)] hover:underline no-print">Open module</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  <tr>
                    <th className="text-left px-3 py-2">Lot</th>
                    <th className="text-left px-3 py-2">Date</th>
                    <th className="text-left px-3 py-2">Grade</th>
                    <th className="text-right px-3 py-2">Accepted</th>
                    <th className="text-right px-3 py-2">Trays</th>
                    <th className="text-left px-3 py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {eggLots.length === 0 ? (
                    <tr><td colSpan={6} className="p-4 text-center text-[var(--text-muted)]">No egg collections logged yet.</td></tr>
                  ) : (
                    eggLots.slice(0, 8).map((e) => (
                      <tr key={e.id} className="hover:bg-[var(--bg-subtle)]/40">
                        <td className="px-3 py-2 font-mono"><Link to={`/egg-collection/${e.id}`} className="text-[var(--olive)] hover:underline">{e.lotCode}</Link></td>
                        <td className="px-3 py-2">{formatDate(e.collectionDate, db.settings.dateFormat)}</td>
                        <td className="px-3 py-2">{e.grade}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{formatNumber(e.acceptedQuantity)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">{e.acceptedTrays}</td>
                        <td className="px-3 py-2"><StatusBadge status={e.status} /></td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Linked Batch Costs */}
          <Card className="overflow-hidden">
            <div className="px-4 py-3 border-b border-[var(--border)] flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Calculator className="w-4 h-4 text-[var(--olive)]" /> Batch Cost & Settlements ({batches.length})
              </div>
              <Link to="/batch-cost" className="text-xs text-[var(--olive)] hover:underline no-print">Open module</Link>
            </div>
            <div className="divide-y divide-[var(--border)]">
              {batches.length === 0 ? (
                <p className="p-4 text-xs text-center text-[var(--text-muted)]">No batch cost sheets linked to this flock.</p>
              ) : (
                batches.map((b) => (
                  <Link key={b.id} to={`/batch-cost/${b.id}`} className="px-4 py-3 flex items-center justify-between hover:bg-[var(--bg-subtle)]/40 text-xs">
                    <div>
                      <div className="font-mono font-semibold text-[var(--olive)]">{b.refId} · {b.periodLabel}</div>
                      <div className="text-[var(--text-muted)]">Cost {formatCurrency(b.totalCost, sym)} · Income {formatCurrency(b.saleIncome, sym)}</div>
                    </div>
                    <div className="text-right">
                      <div className={`font-semibold tabular-nums ${b.marginAmount >= 0 ? 'text-[var(--olive)]' : 'text-[var(--danger)]'}`}>
                        {formatCurrency(b.marginAmount, sym)}
                      </div>
                      <StatusBadge status={b.closeStatus} />
                    </div>
                  </Link>
                ))
              )}
            </div>
          </Card>
        </div>

        {/* Right column: Details, Transfers & Comments */}
        <div className="space-y-5">
          <Card className="p-4 space-y-2.5 text-xs">
            <h3 className="text-sm font-semibold font-sans text-[var(--text)]">Record Details</h3>
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Source</span><span className="font-medium text-right">{flock.sourceLabel}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Breed Label</span><span className="font-medium text-right">{flock.typeBreedLabel}</span></div>
            <div className="flex justify-between"><span className="text-[var(--text-muted)]">Revisions</span><span className="font-medium">{flock.revisions.length}</span></div>
            <div className="pt-2 border-t border-[var(--border)]">
              <div className="text-[var(--text-muted)] mb-1">Notes</div>
              <p className="text-[var(--text-secondary)]">{flock.notes || '—'}</p>
            </div>
          </Card>

          <Card className="p-4">
            <div className="flex items-center gap-2 mb-3">
              <ArrowLeftRight className="w-4 h-4 text-[var(--amber)]" />
              <h3 className="text-sm font-semibold font-sans">Transfer History ({flock.transfers.length})</h3>
            </div>
            {flock.transfers.length === 0 ? (
              <p className="text-xs text-[var(--text-muted)]">No manual shed transfers recorded.</p>
            ) : (
              <div className="space-y-2">
                {flock.transfers.map((t) => {
                  const from = db.sheds.find((s) => s.id === t.fromShedId);
                  const to = db.sheds.find((s) => s.id === t.toShedId);
                  return (
                    <div key={t.id} className="p-2.5 rounded-lg bg-[var(--bg-subtle)] text-xs">
                      <div className="font-medium">
                        {from?.shedCode ?? '—'} → {to?.shedCode ?? '—'} · {formatNumber(t.quantity)} birds
                      </div>
                      <div className="text-[11px] text-[var(--text-muted)]">{t.date} · {t.recordedBy}</div>
                      <div className="text-[11px] text-[var(--text-secondary)] mt-0.5">{t.reason}</div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <CommentsPanel recordType="sheds_flocks" recordId={flock.id} />
        </div>
      </div>
    </div>
  );
}
