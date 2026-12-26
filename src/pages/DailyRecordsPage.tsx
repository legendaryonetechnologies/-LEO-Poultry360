import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, AlertTriangle, CheckCircle2, Download, Archive, RotateCcw } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canExport, canPerform } from '@/domain/permissions';
import { computeDailyRollForward } from '@/domain/rules';
import { Button, Card, Field, Input, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { formatDate, formatNumber, todayIso } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';
import type { DailyFlockRecord } from '@/domain/types';

export function DailyRecordsPage() {
  const { db, currentRole, saveDailyRecord, reviewDailyRecord, archiveDailyRecord } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [flockFilter, setFlockFilter] = useState('all');
  const [stateFilter, setStateFilter] = useState('all');
  const [onlyDiscrepancy, setOnlyDiscrepancy] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DailyFlockRecord | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    flockId: db.flocks.find((f) => f.status === 'active')?.id ?? db.flocks[0]?.id ?? '',
    date: todayIso(),
    openingCount: 0,
    addedTransferred: 0,
    mortalityLossCount: 0,
    closingCount: 0,
    note: '',
    recorderName: db.settings.dictionaries.recorderNames[0] ?? 'Kavitha Selvam',
  });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      openNew();
    }
  }, [searchParams]);

  const canCreate = canPerform(currentRole, 'create', 'daily_records');
  const canApprove = canPerform(currentRole, 'approve', 'daily_records');
  const canArchive = canPerform(currentRole, 'archive', 'daily_records');

  const liveCalc = useMemo(() => computeDailyRollForward(form), [form]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.dailyRecords
      .filter((r) => {
        if (!showArchived && r.archived) return false;
        if (showArchived && !r.archived) return false;
        if (flockFilter !== 'all' && r.flockId !== flockFilter) return false;
        if (stateFilter !== 'all' && r.approvalState !== stateFilter) return false;
        if (onlyDiscrepancy && !r.hasDiscrepancy) return false;
        if (!q) return true;
        const flk = db.flocks.find((f) => f.id === r.flockId);
        return (
          r.refId.toLowerCase().includes(q) ||
          r.date.includes(q) ||
          r.recorderName.toLowerCase().includes(q) ||
          (flk?.flockCode.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [db.dailyRecords, db.flocks, search, flockFilter, stateFilter, onlyDiscrepancy, showArchived]);

  const openNew = () => {
    const activeFlock = db.flocks.find((f) => f.status === 'active') ?? db.flocks[0];
    setEditing(null);
    setFormError('');
    setForm({
      flockId: activeFlock?.id ?? '',
      date: todayIso(),
      openingCount: activeFlock?.currentCount ?? 0,
      addedTransferred: 0,
      mortalityLossCount: 0,
      closingCount: activeFlock?.currentCount ?? 0,
      note: '',
      recorderName: db.settings.dictionaries.recorderNames[0] ?? 'Kavitha Selvam',
    });
    setModalOpen(true);
  };

  const openEdit = (r: DailyFlockRecord) => {
    setEditing(r);
    setFormError('');
    setForm({
      flockId: r.flockId,
      date: r.date,
      openingCount: r.openingCount,
      addedTransferred: r.addedTransferred,
      mortalityLossCount: r.mortalityLossCount,
      closingCount: r.closingCount,
      note: r.note,
      recorderName: r.recorderName,
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveDailyRecord({ ...form, id: editing?.id });
    if (!res.ok) {
      setFormError(res.error || 'Could not save daily record.');
      return;
    }
    pushToast({
      type: liveCalc.hasDiscrepancy ? 'warning' : 'success',
      title: liveCalc.hasDiscrepancy ? 'Saved with discrepancy flag' : editing ? 'Daily record updated' : 'Daily record logged',
      description: liveCalc.hasDiscrepancy
        ? `Variance of ${liveCalc.discrepancy > 0 ? `+${liveCalc.discrepancy}` : liveCalc.discrepancy} queued for review.`
        : `Closing count: ${form.closingCount}`,
    });
    setModalOpen(false);
  };

  const handleExport = () => {
    exportToCsv(
      'leo-poultry360-daily-records.csv',
      filtered.map((r) => ({
        RefID: r.refId,
        Flock: db.flocks.find((f) => f.id === r.flockId)?.flockCode ?? '',
        Date: r.date,
        Opening: r.openingCount,
        AddedTransferred: r.addedTransferred,
        MortalityLoss: r.mortalityLossCount,
        ExpectedClosing: r.expectedClosingCount,
        RecordedClosing: r.closingCount,
        Discrepancy: r.discrepancy,
        Recorder: r.recorderName,
        ReviewState: r.approvalState,
        Note: r.note,
      }))
    );
    pushToast({ type: 'info', title: 'CSV exported', description: `${filtered.length} rows downloaded.` });
  };

  const discrepancyCount = db.dailyRecords.filter((r) => !r.archived && r.hasDiscrepancy).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Daily Flock Records"
        subtitle="Arithmetic roll-forward and discrepancy alerts. Record-only ledger — no clinical or veterinary advice."
        actions={
          <>
            {canExport(currentRole) && (
              <Button size="sm" variant="secondary" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            )}
            {canCreate && (
              <Button size="sm" variant="primary" onClick={openNew}>
                <Plus className="w-3.5 h-3.5" /> Log Daily Record
              </Button>
            )}
          </>
        }
      />

      {discrepancyCount > 0 && (
        <div className="flex items-center justify-between gap-3 p-3 rounded-xl border border-[var(--amber)]/35 bg-[var(--amber-soft)]/70 text-xs">
          <div className="flex items-center gap-2 text-[var(--text)]">
            <AlertTriangle className="w-4 h-4 text-[var(--amber)] shrink-0" />
            <span><strong>{discrepancyCount}</strong> daily record(s) show an arithmetic roll-forward discrepancy requiring manual recount review.</span>
          </div>
          <Button size="sm" variant="outline" onClick={() => setOnlyDiscrepancy((v) => !v)}>
            {onlyDiscrepancy ? 'Show All' : 'Filter Variances'}
          </Button>
        </div>
      )}

      <Card className="p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search ref, flock, date, recorder..."
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] pl-8 pr-3 py-1.5 text-xs w-56"
          />
        </div>
        <select value={flockFilter} onChange={(e) => setFlockFilter(e.target.value)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs">
          <option value="all">All Flocks</option>
          {db.flocks.map((f) => <option key={f.id} value={f.id}>{f.flockCode}</option>)}
        </select>
        <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs">
          <option value="all">All Review States</option>
          <option value="draft">Draft</option>
          <option value="pending_review">Pending Review</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <label className="inline-flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer ml-auto">
          <input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />
          Show archived
        </label>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
              <tr>
                <th className="text-left px-3.5 py-2.5 font-semibold">Ref ID</th>
                <th className="text-left px-3.5 py-2.5 font-semibold">Flock</th>
                <th className="text-left px-3.5 py-2.5 font-semibold">Date</th>
                <th className="text-right px-3.5 py-2.5 font-semibold">Opening</th>
                <th className="text-right px-3.5 py-2.5 font-semibold">Added / Trf</th>
                <th className="text-right px-3.5 py-2.5 font-semibold">Loss</th>
                <th className="text-right px-3.5 py-2.5 font-semibold">Closing</th>
                <th className="text-right px-3.5 py-2.5 font-semibold">Variance</th>
                <th className="text-left px-3.5 py-2.5 font-semibold">Recorder</th>
                <th className="text-left px-3.5 py-2.5 font-semibold">Review</th>
                <th className="text-right px-3.5 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filtered.length === 0 ? (
                <tr><td colSpan={11} className="p-8 text-center text-[var(--text-muted)]">No daily flock records match the current filters.</td></tr>
              ) : (
                filtered.map((r) => {
                  const flk = db.flocks.find((f) => f.id === r.flockId);
                  return (
                    <tr key={r.id} className={`hover:bg-[var(--bg-subtle)]/40 ${r.hasDiscrepancy ? 'bg-[var(--amber-soft)]/25' : ''}`}>
                      <td className="px-3.5 py-2.5 font-mono">
                        <Link to={`/daily-records/${r.id}`} className="text-[var(--olive)] hover:underline font-medium">{r.refId}</Link>
                      </td>
                      <td className="px-3.5 py-2.5 font-mono font-medium">
                        {flk ? <Link to={`/sheds-flocks/${flk.id}`} className="hover:underline">{flk.flockCode}</Link> : '—'}
                      </td>
                      <td className="px-3.5 py-2.5 whitespace-nowrap">{formatDate(r.date, db.settings.dateFormat)}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">{formatNumber(r.openingCount)}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">{r.addedTransferred > 0 ? `+${r.addedTransferred}` : r.addedTransferred}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums text-[var(--danger)]">{r.mortalityLossCount}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums font-semibold">{formatNumber(r.closingCount)}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">
                        {r.hasDiscrepancy ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-[var(--amber)]">
                            <AlertTriangle className="w-3 h-3" /> {r.discrepancy > 0 ? `+${r.discrepancy}` : r.discrepancy}
                          </span>
                        ) : (
                          <span className="text-[var(--olive)]">0</span>
                        )}
                      </td>
                      <td className="px-3.5 py-2.5">{r.recorderName}</td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={r.approvalState} /></td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap space-x-1.5">
                        {canApprove && r.approvalState === 'pending_review' && (
                          <button
                            onClick={() => {
                              reviewDailyRecord(r.id, 'approved');
                              pushToast({ type: 'success', title: `Approved ${r.refId}` });
                            }}
                            className="text-[var(--olive)] hover:underline cursor-pointer"
                            title="Approve"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 inline" />
                          </button>
                        )}
                        <button onClick={() => openEdit(r)} className="text-[var(--text-secondary)] hover:underline cursor-pointer">Edit</button>
                        {canArchive && (
                          <button
                            onClick={() => {
                              archiveDailyRecord(r.id, r.archived);
                              pushToast({ type: 'info', title: r.archived ? 'Record restored' : 'Record archived' });
                            }}
                            className="text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
                            title={r.archived ? 'Restore' : 'Archive'}
                          >
                            {r.archived ? <RotateCcw className="w-3.5 h-3.5 inline" /> : <Archive className="w-3.5 h-3.5 inline" />}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editing ? `Edit Daily Record ${editing.refId}` : 'Log Daily Flock Record'}
        subtitle="Expected closing = Opening + Added/Transferred − Mortality/Loss."
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSave}>Save Record</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {formError && <div className="sm:col-span-2 p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label="Flock" required>
            <Select
              value={form.flockId}
              onChange={(e) => {
                const flk = db.flocks.find((f) => f.id === e.target.value);
                setForm({
                  ...form,
                  flockId: e.target.value,
                  openingCount: editing ? form.openingCount : flk?.currentCount ?? 0,
                  closingCount: editing ? form.closingCount : flk?.currentCount ?? 0,
                });
              }}
            >
              {db.flocks.filter((f) => f.status !== 'archived').map((f) => (
                <option key={f.id} value={f.id}>{f.flockCode} (Current: {formatNumber(f.currentCount)})</option>
              ))}
            </Select>
          </Field>
          <Field label="Date" required>
            <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} />
          </Field>
          <Field label="Opening Count" required>
            <Input type="number" min={0} value={form.openingCount} onChange={(e) => setForm({ ...form, openingCount: Number(e.target.value) })} />
          </Field>
          <Field label="Added / Transferred (signed)" hint="Use negative for transfer out">
            <Input type="number" value={form.addedTransferred} onChange={(e) => setForm({ ...form, addedTransferred: Number(e.target.value) })} />
          </Field>
          <Field label="Mortality / Loss Count" required>
            <Input type="number" min={0} value={form.mortalityLossCount} onChange={(e) => setForm({ ...form, mortalityLossCount: Number(e.target.value) })} />
          </Field>
          <Field label="Recorded Closing Count" required>
            <Input type="number" min={0} value={form.closingCount} onChange={(e) => setForm({ ...form, closingCount: Number(e.target.value) })} />
          </Field>

          <div
            className={`sm:col-span-2 p-3 rounded-lg border text-xs flex flex-wrap items-center justify-between gap-2 ${
              liveCalc.hasDiscrepancy
                ? 'bg-[var(--amber-soft)] border-[var(--amber)]/40 text-[var(--text)]'
                : 'bg-[var(--olive-soft)] border-[var(--olive)]/25 text-[var(--text)]'
            }`}
          >
            <span>Expected Closing: <strong className="tabular-nums">{formatNumber(liveCalc.expectedClosingCount)}</strong></span>
            <span>
              Discrepancy:{' '}
              <strong className={`tabular-nums ${liveCalc.hasDiscrepancy ? 'text-[var(--amber)]' : 'text-[var(--olive)]'}`}>
                {liveCalc.discrepancy > 0 ? `+${liveCalc.discrepancy}` : liveCalc.discrepancy}
              </strong>
              {liveCalc.hasDiscrepancy && ' (Will flag for review)'}
            </span>
          </div>

          <Field label="Recorder">
            <Select value={form.recorderName} onChange={(e) => setForm({ ...form, recorderName: e.target.value })}>
              {db.settings.dictionaries.recorderNames.map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Observation Note">
              <Textarea rows={2} value={form.note} onChange={(e) => setForm({ ...form, note: e.target.value })} placeholder="Record factual observation only..." />
            </Field>
          </div>
        </form>
      </Modal>
    </div>
  );
}
