import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
  Plus,
  LayoutGrid,
  Table2,
  Warehouse,
  ArrowLeftRight,
  Archive,
  RotateCcw,
  Download,
  Search,
} from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { canExport, canPerform } from '@/domain/permissions';
import { Button, Card, EmptyState, Field, Input, PageHeader, Select, StatusBadge, Textarea } from '@/components/ui/Primitives';
import { Modal } from '@/components/ui/Modal';
import { formatDate, formatNumber, todayIso } from '@/lib/utils';
import { exportToCsv } from '@/lib/exportUtils';
import type { Flock, FlockStatus, Shed } from '@/domain/types';

export function ShedsFlocksPage() {
  const { db, currentRole, saveFlock, saveShed, transferFlock, archiveFlock, archiveShed } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const [searchParams] = useSearchParams();

  const [activeTab, setActiveTab] = useState<'flocks' | 'sheds'>(searchParams.get('tab') === 'sheds' ? 'sheds' : 'flocks');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>(searchParams.get('status') || 'all');

  const [flockModalOpen, setFlockModalOpen] = useState(false);
  const [editingFlock, setEditingFlock] = useState<Flock | null>(null);
  const [shedModalOpen, setShedModalOpen] = useState(false);
  const [editingShed, setEditingShed] = useState<Shed | null>(null);
  const [transferTarget, setTransferTarget] = useState<Flock | null>(null);

  // Form states
  const [flockForm, setFlockForm] = useState({
    flockCode: '',
    shedId: db.sheds[0]?.id ?? '',
    locationLabel: '',
    typeBreedLabel: db.settings.dictionaries.breedLabels[0] ?? '',
    sourceLabel: db.settings.dictionaries.sourceLabels[0] ?? '',
    arrivalDate: todayIso(),
    recordedOpeningCount: 1000,
    status: 'active' as FlockStatus,
    approvalState: 'draft' as Flock['approvalState'],
    notes: '',
  });
  const [shedForm, setShedForm] = useState({
    shedCode: '',
    name: '',
    location: db.settings.businessProfile.branchSites[0] ?? '',
    capacityLabel: 5000,
    capacityUnit: 'birds (label)',
    status: 'active' as Shed['status'],
    notes: '',
  });
  const [transferForm, setTransferForm] = useState({
    toShedId: '',
    quantity: 0,
    date: todayIso(),
    reason: '',
  });
  const [formError, setFormError] = useState('');

  const canCreate = canPerform(currentRole, 'create', 'sheds_flocks');
  const canUpdate = canPerform(currentRole, 'update', 'sheds_flocks');
  const canArchive = canPerform(currentRole, 'archive', 'sheds_flocks');

  const filteredFlocks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.flocks.filter((f) => {
      if (statusFilter !== 'all' && f.status !== statusFilter) return false;
      if (!q) return true;
      const shed = db.sheds.find((s) => s.id === f.shedId);
      return (
        f.flockCode.toLowerCase().includes(q) ||
        f.refId.toLowerCase().includes(q) ||
        f.typeBreedLabel.toLowerCase().includes(q) ||
        (shed?.shedCode.toLowerCase().includes(q) ?? false) ||
        f.locationLabel.toLowerCase().includes(q)
      );
    });
  }, [db.flocks, db.sheds, search, statusFilter]);

  const filteredSheds = useMemo(() => {
    const q = search.trim().toLowerCase();
    return db.sheds.filter((s) => {
      if (!q) return true;
      return s.shedCode.toLowerCase().includes(q) || s.name.toLowerCase().includes(q) || s.location.toLowerCase().includes(q);
    });
  }, [db.sheds, search]);

  const openNewFlock = () => {
    setEditingFlock(null);
    setFormError('');
    const firstShed = db.sheds.find((s) => s.status !== 'archived');
    setFlockForm({
      flockCode: '',
      shedId: firstShed?.id ?? '',
      locationLabel: firstShed?.location ?? '',
      typeBreedLabel: db.settings.dictionaries.breedLabels[0] ?? '',
      sourceLabel: db.settings.dictionaries.sourceLabels[0] ?? '',
      arrivalDate: todayIso(),
      recordedOpeningCount: 1000,
      status: 'active',
      approvalState: 'draft',
      notes: '',
    });
    setFlockModalOpen(true);
  };

  const openEditFlock = (f: Flock) => {
    setEditingFlock(f);
    setFormError('');
    setFlockForm({
      flockCode: f.flockCode,
      shedId: f.shedId,
      locationLabel: f.locationLabel,
      typeBreedLabel: f.typeBreedLabel,
      sourceLabel: f.sourceLabel,
      arrivalDate: f.arrivalDate,
      recordedOpeningCount: f.recordedOpeningCount,
      status: f.status,
      approvalState: f.approvalState,
      notes: f.notes,
    });
    setFlockModalOpen(true);
  };

  const handleSaveFlock = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveFlock({ ...flockForm, id: editingFlock?.id });
    if (!res.ok) {
      setFormError(res.error || 'Could not save flock.');
      return;
    }
    pushToast({ type: 'success', title: editingFlock ? 'Flock updated' : 'Flock registered', description: flockForm.flockCode });
    setFlockModalOpen(false);
  };

  const openNewShed = () => {
    setEditingShed(null);
    setFormError('');
    setShedForm({
      shedCode: '',
      name: '',
      location: db.settings.businessProfile.branchSites[0] ?? '',
      capacityLabel: 5000,
      capacityUnit: 'birds (label)',
      status: 'active',
      notes: '',
    });
    setShedModalOpen(true);
  };

  const handleSaveShed = (e: React.FormEvent) => {
    e.preventDefault();
    const res = saveShed({ ...shedForm, id: editingShed?.id });
    if (!res.ok) {
      setFormError(res.error || 'Could not save shed.');
      return;
    }
    pushToast({ type: 'success', title: editingShed ? 'Shed updated' : 'Shed registered', description: shedForm.shedCode });
    setShedModalOpen(false);
  };

  const handleTransfer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferTarget) return;
    const res = transferFlock(transferTarget.id, transferForm.toShedId, transferForm.quantity, transferForm.reason, transferForm.date);
    if (!res.ok) {
      setFormError(res.error || 'Transfer failed.');
      return;
    }
    pushToast({ type: 'success', title: 'Manual transfer recorded', description: `${transferTarget.flockCode} moved.` });
    setTransferTarget(null);
  };

  const handleExport = () => {
    exportToCsv(
      'leo-poultry360-flocks.csv',
      filteredFlocks.map((f) => {
        const shed = db.sheds.find((s) => s.id === f.shedId);
        return {
          RefID: f.refId,
          FlockCode: f.flockCode,
          Shed: shed?.shedCode ?? '',
          Location: f.locationLabel,
          CapacityLabel: shed?.capacityLabel ?? '',
          TypeBreedLabel: f.typeBreedLabel,
          Source: f.sourceLabel,
          ArrivalDate: f.arrivalDate,
          OpeningCount: f.recordedOpeningCount,
          CurrentCount: f.currentCount,
          Status: f.status,
        };
      })
    );
    pushToast({ type: 'info', title: 'CSV exported', description: `${filteredFlocks.length} flock rows downloaded.` });
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Sheds & Flocks"
        subtitle="Flock history, user-entered shed capacity labels, and manual transfer logs. Record-only; no animal management recommendations."
        actions={
          <>
            {canExport(currentRole) && (
              <Button size="sm" variant="secondary" onClick={handleExport}>
                <Download className="w-3.5 h-3.5" />
                Export CSV
              </Button>
            )}
            {canCreate && (
              <>
                <Button size="sm" variant="outline" onClick={openNewShed}>
                  <Plus className="w-3.5 h-3.5" />
                  New Shed
                </Button>
                <Button size="sm" variant="primary" onClick={openNewFlock}>
                  <Plus className="w-3.5 h-3.5" />
                  Register Flock
                </Button>
              </>
            )}
          </>
        }
      />

      {/* Tabs & Filters */}
      <Card className="p-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => setActiveTab('flocks')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              activeTab === 'flocks' ? 'bg-[var(--olive)] text-[#FFFDF9]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Flocks ({db.flocks.length})
          </button>
          <button
            onClick={() => setActiveTab('sheds')}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              activeTab === 'sheds' ? 'bg-[var(--olive)] text-[#FFFDF9]' : 'text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)]'
            }`}
          >
            Sheds ({db.sheds.length})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter code, shed, location..."
              className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] pl-8 pr-3 py-1.5 text-xs w-52"
            />
          </div>
          {activeTab === 'flocks' && (
            <>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="rounded-lg border border-[var(--border)] bg-[var(--surface-elevated)] px-2.5 py-1.5 text-xs"
              >
                <option value="all">All Statuses</option>
                <option value="active">Active</option>
                <option value="quarantine_hold">Quarantine Hold</option>
                <option value="closing">Closing</option>
                <option value="closed">Closed</option>
                <option value="archived">Archived</option>
              </select>
              <div className="flex items-center border border-[var(--border)] rounded-lg overflow-hidden">
                <button
                  onClick={() => setViewMode('cards')}
                  className={`p-1.5 cursor-pointer ${viewMode === 'cards' ? 'bg-[var(--olive-soft)] text-[var(--olive)]' : 'text-[var(--text-muted)]'}`}
                  aria-label="Card view"
                >
                  <LayoutGrid className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => setViewMode('table')}
                  className={`p-1.5 cursor-pointer ${viewMode === 'table' ? 'bg-[var(--olive-soft)] text-[var(--olive)]' : 'text-[var(--text-muted)]'}`}
                  aria-label="Table view"
                >
                  <Table2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Flocks Tab */}
      {activeTab === 'flocks' &&
        (filteredFlocks.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Warehouse className="w-5 h-5" />}
              title="No flocks match your filters"
              description="Try clearing your search or register a new flock record."
              action={canCreate ? <Button size="sm" onClick={openNewFlock}>Register Flock</Button> : undefined}
            />
          </Card>
        ) : viewMode === 'cards' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredFlocks.map((f) => {
              const shed = db.sheds.find((s) => s.id === f.shedId);
              const pct = shed && shed.capacityLabel > 0 ? Math.min(100, Math.round((f.currentCount / shed.capacityLabel) * 100)) : 0;
              return (
                <Card key={f.id} className="p-4 flex flex-col gap-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <Link to={`/sheds-flocks/${f.id}`} className="font-mono text-sm font-semibold text-[var(--olive)] hover:underline">
                        {f.flockCode}
                      </Link>
                      <div className="text-[11px] text-[var(--text-muted)]">{f.refId} · Arrived {formatDate(f.arrivalDate, db.settings.dateFormat)}</div>
                    </div>
                    <StatusBadge status={f.status} />
                  </div>
                  <div className="grid grid-cols-2 gap-2 text-xs bg-[var(--bg-subtle)]/60 rounded-lg p-2.5">
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Shed / Location</div>
                      <div className="font-medium text-[var(--text)] truncate">Shed {shed?.shedCode ?? '—'}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Type / Breed</div>
                      <div className="font-medium text-[var(--text)] truncate">{f.typeBreedLabel}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Opening Count</div>
                      <div className="font-medium tabular-nums">{formatNumber(f.recordedOpeningCount)}</div>
                    </div>
                    <div>
                      <div className="text-[10px] text-[var(--text-muted)] uppercase">Current Count</div>
                      <div className="font-semibold tabular-nums text-[var(--olive)]">{formatNumber(f.currentCount)}</div>
                    </div>
                  </div>
                  <div>
                    <div className="flex justify-between text-[11px] text-[var(--text-muted)] mb-1">
                      <span>Shed label capacity: {formatNumber(shed?.capacityLabel ?? 0)}</span>
                      <span>{pct}%</span>
                    </div>
                    <div className="h-1.5 rounded-full bg-[var(--border)] overflow-hidden">
                      <div className="h-full bg-[var(--olive)]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[var(--border)]">
                    <Link to={`/sheds-flocks/${f.id}`} className="text-xs font-medium text-[var(--olive)] hover:underline">
                      Open Ledger →
                    </Link>
                    <div className="flex items-center gap-1">
                      {canUpdate && f.status !== 'archived' && (
                        <>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => {
                              setFormError('');
                              setTransferTarget(f);
                              setTransferForm({
                                toShedId: db.sheds.find((s) => s.id !== f.shedId && s.status !== 'archived')?.id ?? '',
                                quantity: Math.min(100, f.currentCount),
                                date: todayIso(),
                                reason: '',
                              });
                            }}
                            title="Manual shed transfer"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => openEditFlock(f)}>
                            Edit
                          </Button>
                        </>
                      )}
                      {canArchive && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => {
                            archiveFlock(f.id, f.status === 'archived');
                            pushToast({ type: 'info', title: f.status === 'archived' ? 'Flock restored' : 'Flock archived' });
                          }}
                          title={f.status === 'archived' ? 'Restore' : 'Archive'}
                        >
                          {f.status === 'archived' ? <RotateCcw className="w-3.5 h-3.5" /> : <Archive className="w-3.5 h-3.5" />}
                        </Button>
                      )}
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        ) : (
          <Card className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
                  <tr>
                    <th className="text-left px-3.5 py-2.5 font-semibold">Ref ID</th>
                    <th className="text-left px-3.5 py-2.5 font-semibold">Flock Code</th>
                    <th className="text-left px-3.5 py-2.5 font-semibold">Shed</th>
                    <th className="text-left px-3.5 py-2.5 font-semibold">Location</th>
                    <th className="text-right px-3.5 py-2.5 font-semibold">Capacity Label</th>
                    <th className="text-left px-3.5 py-2.5 font-semibold">Type / Breed</th>
                    <th className="text-left px-3.5 py-2.5 font-semibold">Source</th>
                    <th className="text-right px-3.5 py-2.5 font-semibold">Current</th>
                    <th className="text-left px-3.5 py-2.5 font-semibold">Status</th>
                    <th className="text-right px-3.5 py-2.5 font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border)]">
                  {filteredFlocks.map((f) => {
                    const shed = db.sheds.find((s) => s.id === f.shedId);
                    return (
                      <tr key={f.id} className="hover:bg-[var(--bg-subtle)]/40">
                        <td className="px-3.5 py-2.5 font-mono text-[var(--text-muted)]">{f.refId}</td>
                        <td className="px-3.5 py-2.5">
                          <Link to={`/sheds-flocks/${f.id}`} className="font-mono font-semibold text-[var(--olive)] hover:underline">
                            {f.flockCode}
                          </Link>
                        </td>
                        <td className="px-3.5 py-2.5 font-medium">Shed {shed?.shedCode ?? '—'}</td>
                        <td className="px-3.5 py-2.5 max-w-[180px] truncate">{f.locationLabel}</td>
                        <td className="px-3.5 py-2.5 text-right tabular-nums">{formatNumber(shed?.capacityLabel ?? 0)}</td>
                        <td className="px-3.5 py-2.5">{f.typeBreedLabel}</td>
                        <td className="px-3.5 py-2.5 max-w-[160px] truncate">{f.sourceLabel}</td>
                        <td className="px-3.5 py-2.5 text-right font-semibold tabular-nums">{formatNumber(f.currentCount)}</td>
                        <td className="px-3.5 py-2.5"><StatusBadge status={f.status} /></td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          <Link to={`/sheds-flocks/${f.id}`} className="text-[var(--olive)] hover:underline mr-2">View</Link>
                          {canUpdate && <button onClick={() => openEditFlock(f)} className="text-[var(--text-secondary)] hover:underline cursor-pointer">Edit</button>}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        ))}

      {/* Sheds Tab */}
      {activeTab === 'sheds' && (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-b border-[var(--border)]">
                <tr>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Ref ID</th>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Shed Code</th>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Name</th>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Location</th>
                  <th className="text-right px-3.5 py-2.5 font-semibold">Capacity Label</th>
                  <th className="text-right px-3.5 py-2.5 font-semibold">Active Flocks</th>
                  <th className="text-left px-3.5 py-2.5 font-semibold">Status</th>
                  <th className="text-right px-3.5 py-2.5 font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {filteredSheds.map((s) => {
                  const assigned = db.flocks.filter((f) => f.shedId === s.id && f.status === 'active').length;
                  return (
                    <tr key={s.id} className="hover:bg-[var(--bg-subtle)]/40">
                      <td className="px-3.5 py-2.5 font-mono text-[var(--text-muted)]">{s.refId}</td>
                      <td className="px-3.5 py-2.5 font-mono font-semibold text-[var(--olive)]">{s.shedCode}</td>
                      <td className="px-3.5 py-2.5 font-medium">{s.name}</td>
                      <td className="px-3.5 py-2.5">{s.location}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">{formatNumber(s.capacityLabel)} {s.capacityUnit}</td>
                      <td className="px-3.5 py-2.5 text-right tabular-nums">{assigned}</td>
                      <td className="px-3.5 py-2.5"><StatusBadge status={s.status} /></td>
                      <td className="px-3.5 py-2.5 text-right whitespace-nowrap space-x-2">
                        {canUpdate && (
                          <button
                            onClick={() => {
                              setEditingShed(s);
                              setFormError('');
                              setShedForm({
                                shedCode: s.shedCode,
                                name: s.name,
                                location: s.location,
                                capacityLabel: s.capacityLabel,
                                capacityUnit: s.capacityUnit,
                                status: s.status,
                                notes: s.notes,
                              });
                              setShedModalOpen(true);
                            }}
                            className="text-[var(--olive)] hover:underline cursor-pointer"
                          >
                            Edit
                          </button>
                        )}
                        {canArchive && (
                          <button
                            onClick={() => {
                              archiveShed(s.id, s.status === 'archived');
                              pushToast({ type: 'info', title: s.status === 'archived' ? 'Shed restored' : 'Shed archived' });
                            }}
                            className="text-[var(--text-secondary)] hover:underline cursor-pointer"
                          >
                            {s.status === 'archived' ? 'Restore' : 'Archive'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* Flock Modal */}
      <Modal
        open={flockModalOpen}
        onClose={() => setFlockModalOpen(false)}
        title={editingFlock ? `Edit Flock ${editingFlock.flockCode}` : 'Register New Flock'}
        subtitle="Capture flock identity, linked shed, and recorded opening count."
        footer={
          <>
            <Button variant="secondary" onClick={() => setFlockModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveFlock}>Save Flock</Button>
          </>
        }
      >
        <form onSubmit={handleSaveFlock} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {formError && <div className="sm:col-span-2 p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label="Flock Code" required>
            <Input value={flockForm.flockCode} onChange={(e) => setFlockForm({ ...flockForm, flockCode: e.target.value })} placeholder="e.g. FLK-A1-DEC" />
          </Field>
          <Field label="Assigned Shed" required>
            <Select
              value={flockForm.shedId}
              onChange={(e) => {
                const shed = db.sheds.find((s) => s.id === e.target.value);
                setFlockForm({ ...flockForm, shedId: e.target.value, locationLabel: shed?.location ?? flockForm.locationLabel });
              }}
            >
              {db.sheds.filter((s) => s.status !== 'archived').map((s) => (
                <option key={s.id} value={s.id}>
                  Shed {s.shedCode} — {s.name} (Cap: {formatNumber(s.capacityLabel)})
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Location Label">
            <Input value={flockForm.locationLabel} onChange={(e) => setFlockForm({ ...flockForm, locationLabel: e.target.value })} />
          </Field>
          <Field label="Type / Breed Label" required>
            <Select value={flockForm.typeBreedLabel} onChange={(e) => setFlockForm({ ...flockForm, typeBreedLabel: e.target.value })}>
              {db.settings.dictionaries.breedLabels.map((b) => (
                <option key={b} value={b}>{b}</option>
              ))}
            </Select>
          </Field>
          <Field label="Source Label">
            <Select value={flockForm.sourceLabel} onChange={(e) => setFlockForm({ ...flockForm, sourceLabel: e.target.value })}>
              {db.settings.dictionaries.sourceLabels.map((s) => (
                <option key={s} value={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="Arrival Date" required>
            <Input type="date" value={flockForm.arrivalDate} onChange={(e) => setFlockForm({ ...flockForm, arrivalDate: e.target.value })} />
          </Field>
          <Field label="Recorded Opening Count" required>
            <Input
              type="number"
              min={0}
              value={flockForm.recordedOpeningCount}
              onChange={(e) => setFlockForm({ ...flockForm, recordedOpeningCount: Number(e.target.value) })}
            />
          </Field>
          <Field label="Status">
            <Select value={flockForm.status} onChange={(e) => setFlockForm({ ...flockForm, status: e.target.value as FlockStatus })}>
              <option value="active">Active</option>
              <option value="quarantine_hold">Quarantine Hold</option>
              <option value="closing">Closing</option>
              <option value="closed">Closed</option>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes">
              <Textarea rows={2} value={flockForm.notes} onChange={(e) => setFlockForm({ ...flockForm, notes: e.target.value })} />
            </Field>
          </div>
        </form>
      </Modal>

      {/* Shed Modal */}
      <Modal
        open={shedModalOpen}
        onClose={() => setShedModalOpen(false)}
        title={editingShed ? `Edit Shed ${editingShed.shedCode}` : 'Register New Shed'}
        subtitle="Capacity is strictly a user-entered reference label."
        footer={
          <>
            <Button variant="secondary" onClick={() => setShedModalOpen(false)}>Cancel</Button>
            <Button variant="primary" onClick={handleSaveShed}>Save Shed</Button>
          </>
        }
      >
        <form onSubmit={handleSaveShed} className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {formError && <div className="sm:col-span-2 p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label="Shed Code" required>
            <Input value={shedForm.shedCode} onChange={(e) => setShedForm({ ...shedForm, shedCode: e.target.value })} placeholder="e.g. E1" />
          </Field>
          <Field label="Shed Name" required>
            <Input value={shedForm.name} onChange={(e) => setShedForm({ ...shedForm, name: e.target.value })} placeholder="North Block Shed E1" />
          </Field>
          <Field label="Location" required>
            <Input value={shedForm.location} onChange={(e) => setShedForm({ ...shedForm, location: e.target.value })} />
          </Field>
          <Field label="Capacity Label" required>
            <Input type="number" min={0} value={shedForm.capacityLabel} onChange={(e) => setShedForm({ ...shedForm, capacityLabel: Number(e.target.value) })} />
          </Field>
          <Field label="Unit Label">
            <Input value={shedForm.capacityUnit} onChange={(e) => setShedForm({ ...shedForm, capacityUnit: e.target.value })} />
          </Field>
          <Field label="Status">
            <Select value={shedForm.status} onChange={(e) => setShedForm({ ...shedForm, status: e.target.value as Shed['status'] })}>
              <option value="active">Active</option>
              <option value="maintenance">Maintenance</option>
              <option value="inactive">Inactive</option>
            </Select>
          </Field>
          <div className="sm:col-span-2">
            <Field label="Notes">
              <Textarea rows={2} value={shedForm.notes} onChange={(e) => setShedForm({ ...shedForm, notes: e.target.value })} />
            </Field>
          </div>
        </form>
      </Modal>

      {/* Manual Transfer Modal */}
      <Modal
        open={Boolean(transferTarget)}
        onClose={() => setTransferTarget(null)}
        title={`Manual Transfer — ${transferTarget?.flockCode ?? ''}`}
        subtitle="Record a manual shed relocation. Audit trail is saved automatically."
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setTransferTarget(null)}>Cancel</Button>
            <Button variant="amber" onClick={handleTransfer}>Record Transfer</Button>
          </>
        }
      >
        <form onSubmit={handleTransfer} className="space-y-3.5">
          {formError && <div className="p-2.5 rounded-lg bg-[var(--danger-soft)] text-[var(--danger)] text-xs">{formError}</div>}
          <Field label="Destination Shed" required>
            <Select value={transferForm.toShedId} onChange={(e) => setTransferForm({ ...transferForm, toShedId: e.target.value })}>
              {db.sheds
                .filter((s) => s.id !== transferTarget?.shedId && s.status !== 'archived')
                .map((s) => (
                  <option key={s.id} value={s.id}>Shed {s.shedCode} — {s.name}</option>
                ))}
            </Select>
          </Field>
          <Field label="Quantity Transferred" required>
            <Input type="number" min={1} value={transferForm.quantity} onChange={(e) => setTransferForm({ ...transferForm, quantity: Number(e.target.value) })} />
          </Field>
          <Field label="Transfer Date" required>
            <Input type="date" value={transferForm.date} onChange={(e) => setTransferForm({ ...transferForm, date: e.target.value })} />
          </Field>
          <Field label="Reason / Note">
            <Textarea rows={2} value={transferForm.reason} onChange={(e) => setTransferForm({ ...transferForm, reason: e.target.value })} />
          </Field>
        </form>
      </Modal>
    </div>
  );
}
