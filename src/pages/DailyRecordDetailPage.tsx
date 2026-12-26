import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canPerform } from '@/domain/permissions';
import { Button, Card, PageHeader, StatusBadge } from '@/components/ui/Primitives';
import { CommentsPanel } from '@/components/ui/CommentsPanel';
import { formatDate, formatNumber } from '@/lib/utils';

export function DailyRecordDetailPage() {
  const { id } = useParams();
  const { db, currentRole, reviewDailyRecord } = useAppStore();
  const pushToast = useToastStore((s) => s.push);

  const rec = db.dailyRecords.find((r) => r.id === id);
  if (!rec) {
    return (
      <Card className="p-8 text-center">
        <p className="text-sm">Daily record not found.</p>
        <Link to="/daily-records" className="text-xs text-[var(--olive)] hover:underline mt-2 inline-block">← Back</Link>
      </Card>
    );
  }
  const flock = db.flocks.find((f) => f.id === rec.flockId);
  const canApprove = canPerform(currentRole, 'approve', 'daily_records');

  return (
    <div className="space-y-5">
      <Link to="/daily-records" className="inline-flex items-center gap-1.5 text-xs text-[var(--text-muted)] hover:text-[var(--olive)]">
        <ArrowLeft className="w-3.5 h-3.5" /> Back to Daily Flock Records
      </Link>
      <PageHeader
        title={`Daily Record ${rec.refId}`}
        subtitle={`${flock?.flockCode ?? 'Flock'} · ${formatDate(rec.date, db.settings.dateFormat)} · Recorded by ${rec.recorderName}`}
        actions={
          canApprove && (
            <>
              <Button size="sm" variant="primary" onClick={() => { reviewDailyRecord(rec.id, 'approved'); pushToast({ type: 'success', title: 'Approved' }); }}>
                <CheckCircle2 className="w-3.5 h-3.5" /> Approve
              </Button>
              <Button size="sm" variant="danger" onClick={() => { reviewDailyRecord(rec.id, 'rejected'); pushToast({ type: 'warning', title: 'Rejected' }); }}>
                <XCircle className="w-3.5 h-3.5" /> Reject
              </Button>
            </>
          )
        }
      />

      {rec.hasDiscrepancy && (
        <div className="p-3.5 rounded-xl border border-[var(--amber)]/40 bg-[var(--amber-soft)] flex items-center gap-2.5 text-xs">
          <AlertTriangle className="w-4 h-4 text-[var(--amber)] shrink-0" />
          <span>
            Arithmetic discrepancy detected: Recorded closing ({formatNumber(rec.closingCount)}) differs from expected roll-forward ({formatNumber(rec.expectedClosingCount)}) by <strong>{rec.discrepancy > 0 ? `+${rec.discrepancy}` : rec.discrepancy}</strong>.
          </span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        <Card className="lg:col-span-2 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold font-sans">Roll-Forward Arithmetic</h3>
            <StatusBadge status={rec.approvalState} />
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-center">
            {[
              ['Opening', formatNumber(rec.openingCount)],
              ['Added / Trf', rec.addedTransferred > 0 ? `+${rec.addedTransferred}` : String(rec.addedTransferred)],
              ['Loss', String(rec.mortalityLossCount)],
              ['Expected', formatNumber(rec.expectedClosingCount)],
              ['Recorded Closing', formatNumber(rec.closingCount)],
            ].map(([label, val]) => (
              <div key={label} className="p-3 rounded-lg bg-[var(--bg-subtle)]">
                <div className="text-[10px] uppercase text-[var(--text-muted)]">{label}</div>
                <div className="text-lg font-semibold tabular-nums mt-0.5">{val}</div>
              </div>
            ))}
          </div>
          <div className="pt-3 border-t border-[var(--border)] text-xs">
            <div className="text-[var(--text-muted)] mb-1">Note</div>
            <p className="text-[var(--text)]">{rec.note || 'No notes provided.'}</p>
          </div>
          {rec.revisions.length > 0 && (
            <div className="pt-3 border-t border-[var(--border)] text-xs space-y-1.5">
              <div className="font-semibold">Prior Revisions</div>
              {rec.revisions.map((rev) => (
                <div key={rev.version} className="p-2 rounded bg-[var(--bg-subtle)] text-[11px]">
                  v{rev.version} · {rev.updatedBy} · {new Date(rev.updatedAt).toLocaleString('en-IN')} — {rev.reason}
                </div>
              ))}
            </div>
          )}
        </Card>
        <CommentsPanel recordType="daily_records" recordId={rec.id} />
      </div>
    </div>
  );
}
