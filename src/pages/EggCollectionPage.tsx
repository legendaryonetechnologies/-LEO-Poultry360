import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Download, CheckCircle2 } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canExport, canPerform } from '@/domain/permissions';
import { computeEggMetrics } from '@/domain/rules';
import { Button, Card, Field, Input, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { formatDate, formatNumber, todayIso } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';
import type { EggCollection } from '@/domain/types';

export function EggCollectionPage() {
  const { db, currentRole, saveEggCollection, reviewEggCollection } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const [searchParams] = useSearchParams();

  const [search, setSearch] = useState('');
  const [gradeFilter, setGradeFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<EggCollection | null>(null);
  const [formError, setFormError] = useState('');

  const [form, setForm] = useState({
    lotCode: '',
    flockId: db.flocks.find((f) => f.status === 'active')?.id ?? db.flocks[0]?.id ?? '',
    collectionDate: todayIso(),
    grade: db.settings.dictionaries.eggGrades[0] ?? 'Grade A',
    recordedQuantity: 3000,
    crackedRejected: 30,
    traySize: db.settings.defaultTraySize,
    status: 'accepted' as EggCollection['status'],
    recorderName: db.settings.dictionaries.recorderNames[0] ?? 'Kavitha Selvam',
    notes: '',
  });

  useEffect(() => {
    if (searchParams.get('new') === '1') openNew();
  }, [searchParams]);

  const liveCalc = useMemo(() => computeEggMetrics(form), [form]);
  const canCreate = canPerform(currentRole, 'create', 'egg_collection');
  const canApprove = canPerform(currentRole, 'approve', 'egg_collection');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.eggCollections
      .filter((e) => {
        if (gradeFilter !== 'all' && e.grade !== gradeFilter) return false;
        if (statusFilter !== 'all' && e.status !== statusFilter) return false;
        if (!q) return true;
        const flk = db.flocks.find((f) => f.id === e.flockId);
        return (
          e.lotCode.toLowerCase().includes(q) ||
          e.refId.toLowerCase().includes(q) ||
          e.grade.toLowerCase().includes(q) ||
          (flk?.flockCode.toLowerCase().includes(q) ?? false)
        );
      })
      .sort((a, b) => b.collectionDate.localeCompare(a.collectionDate));
  }, [db.eggCollections, db.flocks, search, gradeFilter, statusFilter]);

  const openNew = () => {
    setEditing(null);
    setFormError('');
    setForm({
      lotCode: `LOT-${todayIso().slice(5).replace('-', '')}-${String(db.eggCollections.length + 1).padStart(2, '0')}`,
      flockId: db.flocks.find((f) => f.status === 'active')?.id ?? db.flocks[0]?.id ?? '',
      collectionDate: todayIso(),
      grade: db.settings.dictionaries.eggGrades[0] ?? 'Grade A',
      recordedQuantity: 3000,
      crackedRejected: 30,
      traySize: db.settings.defaultTraySize,
      status: 'accepted',
      recorderName: db.settings.dictionaries.recorderNames[0] ?? 'Kavitha Selvam',
      notes: '',
    });
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveEggCollection({ ...form, id: editing?.id });
    if (!res.ok) {
      setFormError(res.error || 'Could not save egg lot.');
      return;
    }
    pushToast({
      type: 'success',
      title: editing ? 'Collection updated' : 'Collection recorded',
      description: `${form.lotCode}: ${formatNumber(liveCalc.acceptedQuantity)} accepted (${liveCalc.acceptedTrays} trays)`,
    });
    setModalOpen(false);
  };

  const totals = useMemo(() => {
    return filtered.reduce(
      (acc, e) => {
        acc.recorded += e.recordedQuantity;
        acc.cracked += e.crackedRejected;
        acc.accepted += e.acceptedQuantity;
        acc.available += e.availableQuantity;
        return acc;
      },
      { recorded: 0, cracked: 0, accepted: 0, available: 0 }
    );
  }, [filtered]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Egg & Output Collection"
        subtitle="Compute accepted stock, tray conversions, and reject counts from manually entered collection lots."
        actions={
          <>
            {canExport(currentRole) && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  exportToCsv(
                    'leo-poultry360-egg-collection.csv',
                    filtered.map((e) => ({
                      RefID: e.refId,
                      LotCode: e.lotCode,
                      Flock: db.flocks.find((f) => f.id === e.flockId)?.flockCode ?? '',
                      Date: e.collectionDate,
                      Grade: e.grade,
                      RecordedQty: e.recordedQuantity,
                      CrackedRejected: e.crackedRejected,
                      AcceptedQty: e.acceptedQuantity,
                      TraySize: e.traySize,
                      AcceptedTrays: e.acceptedTrays,
                      LooseEggs: e.looseEggs,
                      AvailableQty: e.availableQuantity,
                      Status: e.status,
                    }))
                  );
                  pushToast({ type: 'info', title: 'CSV exported' });
                }}
              >
                <Download className="w-3.5 h-3.5" /> Export CSV
              </Button>
            )}
            {canCreate && (
              <Button size="sm" variant="amber" onClick={openNew}>
                <Plus className="w-3.5 h-3.5" /> Record Collection
              </Button>
            )}
          </>
        }
      />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Recorded Total</div><div className="text-xl font-semibold tabular-nums mt-0.5">{formatNumber(totals.recorded)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Cracked / Rejected</div><div className="text-xl font-semibold tabular-nums text-[var(--danger)] mt-0.5">{formatNumber(totals.cracked)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Accepted Stock</div><div className="text-xl font-semibold tabular-nums text-[var(--olive)] mt-0.5">{formatNumber(totals.accepted)}</div></Card>
        <Card className="p-3.5"><div className="text-[11px] text-[var(--text-muted)]">Available for Allocation</div><div className="text-xl font-semibold tabular-nums text-[var(--amber)] mt-0.5">{formatNumber(totals.available)}</div></Card>
      </div>

      <Card className="p-3.5 flex flex-wrap items-center gap-2.5">
        <div className="relative">
          <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search lot, flock, grade..."
            className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] pl-8 pr-3 py-1.5 text-xs w-52"
          />
        </div>
        <select value={gradeFilter} onChange={(e) => setGradeFilter(e.target.value)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs">
          <option value="all">All Grades</option>
          {db.settings.dictionaries.eggGrades.map((g) => <option key={g} value={g}>{g}</option>)}
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs">
          <option value="all">All Statuses</option>
          <option value="accepted">Accepted</option>
          <option value="held">Held</option>
          <option value="reworked">Reworked</option>
          <option value="rejected">Rejected</option>
        </select>
      </Card>

      <Card className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs">
            <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
              <tr>
                <th className="text-left px-3 py-2.5 font-semibold">Lot Code</th>
                <th className="text-left px-3 py-2.5 font-semibold">Flock</th>
                <th className="text-left px-3 py-2.5 font-semibold">Date</th>
                <th className="text-left px-3 py-2.5 font-semibold">Grade</th>
                <th className="text-right px-3 py-2.5 font-semibold">Recorded</th>
                <th className="text-right px-3 py-2.5 font-semibold">Cracked</th>
                <th className="text-right px-3 py-2.5 font-semibold">Accepted</th>
                <th className="text-right px-3 py-2.5 font-semibold">Trays (+loose)</th>
                <th className="text-right px-3 py-2.5 font-semibold">Available</th>
                <th className="text-left px-3 py-2.5 font-semibold">Status</th>
                <th className="text-right px-3 py-2.5 font-semibold">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filtered.map((e) => {
                const flk = db.flocks.find((f) => f.id === e.flockId);
                return (
                  <tr key={e.id} className="hover:bg-[var(--bg-subtle)]/40">
                    <td className="px-3 py-2.5 font-mono">
                      <Link to={`/egg-collection/${e.id}`} className="text-[var(--olive)] hover:underline font-semibold">{e.lotCode}</Link>
                      <div className="text-[10px] text-[var(--text-muted)]">{e.refId}</div>
                    </td>
                    <td className="px-3 py-2.5 font-mono">{flk?.flockCode ?? '—'}</td>
                    <td className="px-3 py-2.5 whitespace-nowrap">{formatDate(e.collectionDate, db.settings.dateFormat)}</td>
                    <td className="px-3 py-2.5">{e.grade}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{formatNumber(e.recordedQuantity)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--danger)]">{formatNumber(e.crackedRejected)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums font-semibold">{formatNumber(e.acceptedQuantity)}</td>
                    <td className="px-3 py-2.5 text-right tabular-nums">{e.acceptedTrays} <span className="text-[var(--text-muted)]">(+{e.looseEggs})</span></td>
                    <td className="px-3 py-2.5 text-right tabular-nums text-[var(--amber)] font-medium">{formatNumber(e.availableQuantity)}</td>
                    <td className="px-3 py-2.5"><StatusBadge status={e.status} /></td>
                    <td className="px-3 py-2.5 text-right whitespace-nowrap space-x-1.5">
                      {canApprove && e.status === 'held' && (
                        <button
                          onClick={() => {
                            reviewEggCollection(e.id, 'accepted', 'approved');
                            pushToast({ type: 'success', title: `Accepted ${e.lotCode}` });
                          }}
                          className="text-[var(--olive)] hover:underline cursor-pointer"
                          title="Approve & accept"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 inline" />
                        </button>
                      )}
                      <button
                        onClick={() => {
                          setEditing(e);
                          setFormError('');
                          setForm({
                            lotCode: e.lotCode,
                            flockId: e.flockId,
                            collectionDate: e.collectionDate,
                            grade: e.grade,
                            recordedQuantity: e.recordedQuantity,
                            crackedRejected: e.crackedRejected,
                            traySize: e.traySize,
                            status: e.status,
                            recorderName: e.recorderName,
                            notes: e.notes,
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
        title={editing ? `Edit Egg Lot ${editing.lotCode}` : 'Record Egg & Output Collection'}
        footer={
          <>
            <Button variant="secondary" onClick={() => setModalOpen(false)}>Cancel</Button>
            <Button variant="amber" onClick={handleSave}>Save Collection</Button>
          </>
        }
      >
        <form onSubmit={handleSave} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {formError && <div className="sm:col-span-2 p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label="Lot Code" required><Input value={form.lotCode} onChange={(e) => setForm({ ...form, lotCode: e.target.value })} /></Field>
          <Field label="Flock" required>
            <Select value={form.flockId} onChange={(e) => setForm({ ...form, flockId: e.target.value })}>
              {db.flocks.filter((f) => f.status !== 'archived').map((f) => <option key={f.id} value={f.id}>{f.flockCode}</option>)}
            </Select>
          </Field>
          <Field label="Collection Date" required><Input type="date" value={form.collectionDate} onChange={(e) => setForm({ ...form, collectionDate: e.target.value })} /></Field>
          <Field label="Grade Label" required>
            <Select value={form.grade} onChange={(e) => setForm({ ...form, grade: e.target.value })}>
              {db.settings.dictionaries.eggGrades.map((g) => <option key={g} value={g}>{g}</option>)}
            </Select>
          </Field>
          <Field label="Recorded Quantity (eggs)" required><Input type="number" min={0} value={form.recordedQuantity} onChange={(e) => setForm({ ...form, recordedQuantity: Number(e.target.value) })} /></Field>
          <Field label="Cracked / Rejected" required><Input type="number" min={0} value={form.crackedRejected} onChange={(e) => setForm({ ...form, crackedRejected: Number(e.target.value) })} /></Field>
          <Field label="Tray Size (eggs/tray)">
            <Select value={form.traySize} onChange={(e) => setForm({ ...form, traySize: Number(e.target.value) })}>
              {db.settings.dictionaries.traySizes.map((sz) => <option key={sz} value={sz}>{sz} eggs / tray</option>)}
            </Select>
          </Field>
          <Field label="Stock Status">
            <Select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value as EggCollection['status'] })}>
              <option value="accepted">Accepted</option>
              <option value="held">Held (Review)</option>
              <option value="reworked">Reworked</option>
              <option value="rejected">Rejected</option>
            </Select>
          </Field>
          <div className="sm:col-span-2 p-3 rounded-lg bg-[var(--olive-soft)] border border-[var(--olive)]/25 text-xs flex flex-wrap justify-between gap-2">
            <span>Accepted Eggs: <strong className="tabular-nums">{formatNumber(liveCalc.acceptedQuantity)}</strong></span>
            <span>Tray Conversion: <strong className="tabular-nums">{liveCalc.acceptedTrays} trays</strong> + {liveCalc.looseEggs} loose</span>
          </div>
          <Field label="Recorder">
            <Select value={form.recorderName} onChange={(e) => setForm({ ...form, recorderName: e.target.value })}>
              {db.settings.dictionaries.recorderNames.map((n) => <option key={n} value={n}>{n}</option>)}
            </Select>
          </Field>
          <div className="sm:col-span-2"><Field label="Notes"><Textarea rows={2} value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} /></Field></div>
        </form>
      </Modal>
    </div>
  );
}
