import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Save, Download, Upload, RotateCcw, ShieldCheck } from 'lucide-react';
import { useAppStore } from '@/store/useAppStore';
import { useToastStore } from '@/store/useToastStore';
import { ROLE_LIST, canConfigure } from '@/domain/permissions';
import { Button, Card, Field, Input, PageHeader, Select } from '@/components/ui/Primitives';
import { downloadTextFile } from '@/lib/utils';

export function SettingsPage() {
  const { db, currentRole, updateSettings, restoreBackup, resetDemoData } = useAppStore();
  const pushToast = useToastStore((s) => s.push);
  const [searchParams] = useSearchParams();
  const [tab, setTab] = useState<'profile' | 'rules' | 'roles' | 'data' | 'activity'>(
    (searchParams.get('tab') as 'activity') || 'profile'
  );
  const editable = canConfigure(currentRole);

  const [profile, setProfile] = useState(db.settings.businessProfile);
  const [traySize, setTraySize] = useState(db.settings.defaultTraySize);
  const [expiryDays, setExpiryDays] = useState(db.settings.expiryWarningDays);
  const [dateFormat, setDateFormat] = useState(db.settings.dateFormat);
  const [requireReview, setRequireReview] = useState(db.settings.requireDiscrepancyReview);

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const res = restoreBackup(parsed);
      if (!res.ok) {
        pushToast({ type: 'error', title: 'Restore rejected', description: res.error });
        return;
      }
      pushToast({ type: 'success', title: 'Backup restored', description: 'Validated JSON data loaded into local storage.' });
    } catch {
      pushToast({ type: 'error', title: 'Invalid JSON file', description: 'Existing data was kept untouched.' });
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings & Data Management"
        subtitle="Business profile, formatting rules, simulated role matrix, JSON backup/restore, and audit history."
      />

      <div className="flex flex-wrap gap-2">
        {[
          ['profile', 'Business Profile'],
          ['rules', 'Rules & Formatting'],
          ['roles', 'Role Permission Matrix'],
          ['data', 'Backup & Reset'],
          ['activity', 'Activity History'],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key as typeof tab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer ${
              tab === key ? 'bg-[var(--olive)] text-[#FFFDF9]' : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-secondary)]'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === 'profile' && (
        <Card className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Field label="Farm Name (Demo)"><Input disabled={!editable} value={profile.farmName} onChange={(e) => setProfile({ ...profile, farmName: e.target.value })} /></Field>
            <Field label="Company Brand"><Input disabled={!editable} value={profile.companyName} onChange={(e) => setProfile({ ...profile, companyName: e.target.value })} /></Field>
            <Field label="Address"><Input disabled={!editable} value={profile.address} onChange={(e) => setProfile({ ...profile, address: e.target.value })} /></Field>
            <Field label="City & State"><Input disabled={!editable} value={profile.cityState} onChange={(e) => setProfile({ ...profile, cityState: e.target.value })} /></Field>
            <Field label="Phone Label (Demo)"><Input disabled={!editable} value={profile.phoneLabel} onChange={(e) => setProfile({ ...profile, phoneLabel: e.target.value })} /></Field>
            <Field label="Email Label (Demo)"><Input disabled={!editable} value={profile.emailLabel} onChange={(e) => setProfile({ ...profile, emailLabel: e.target.value })} /></Field>
            <div className="sm:col-span-2"><Field label="Printable Footer"><Input disabled={!editable} value={profile.invoiceFooter} onChange={(e) => setProfile({ ...profile, invoiceFooter: e.target.value })} /></Field></div>
          </div>
          {editable && (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => { updateSettings({ businessProfile: profile }); pushToast({ type: 'success', title: 'Business profile saved' }); }}>
                <Save className="w-3.5 h-3.5" /> Save Profile
              </Button>
            </div>
          )}
        </Card>
      )}

      {tab === 'rules' && (
        <Card className="p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Field label="Default Tray Size">
              <Select disabled={!editable} value={traySize} onChange={(e) => setTraySize(Number(e.target.value))}>
                {db.settings.dictionaries.traySizes.map((sz) => <option key={sz} value={sz}>{sz} eggs / tray</option>)}
              </Select>
            </Field>
            <Field label="Expiry Warning (days)"><Input disabled={!editable} type="number" min={1} value={expiryDays} onChange={(e) => setExpiryDays(Number(e.target.value))} /></Field>
            <Field label="Date Format">
              <Select disabled={!editable} value={dateFormat} onChange={(e) => setDateFormat(e.target.value as typeof dateFormat)}>
                <option value="dd MMM yyyy">26 Dec 2026</option>
                <option value="yyyy-MM-dd">2026-12-26</option>
                <option value="dd/MM/yyyy">26/12/2026</option>
              </Select>
            </Field>
          </div>
          <label className="inline-flex items-center gap-2 text-xs">
            <input disabled={!editable} type="checkbox" checked={requireReview} onChange={(e) => setRequireReview(e.target.checked)} />
            Flag daily flock records with arithmetic discrepancies for manual review
          </label>
          {editable && (
            <div className="flex justify-end">
              <Button size="sm" onClick={() => { updateSettings({ defaultTraySize: traySize, expiryWarningDays: expiryDays, dateFormat, requireDiscrepancyReview: requireReview }); pushToast({ type: 'success', title: 'Rules saved' }); }}>
                <Save className="w-3.5 h-3.5" /> Save Rules
              </Button>
            </div>
          )}
        </Card>
      )}

      {tab === 'roles' && (
        <Card className="overflow-hidden">
          <div className="p-4 border-b border-[var(--border)] bg-[var(--amber-soft)]/50 text-xs flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[var(--amber)]" />
            <span>Role permissions are <strong>simulated frontend controls</strong> for demonstration only — not production authentication or security.</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="bg-[var(--bg-subtle)]">
                <tr>
                  <th className="text-left px-4 py-2.5">Role</th>
                  <th className="text-left px-4 py-2.5">Demo User</th>
                  <th className="text-left px-4 py-2.5">Create</th>
                  <th className="text-left px-4 py-2.5">Approve</th>
                  <th className="text-center px-4 py-2.5">Export</th>
                  <th className="text-center px-4 py-2.5">Configure</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border)]">
                {ROLE_LIST.map((r) => (
                  <tr key={r.id}>
                    <td className="px-4 py-2.5 font-semibold">{r.label}</td>
                    <td className="px-4 py-2.5 text-[var(--text-secondary)]">{r.demoUserName}</td>
                    <td className="px-4 py-2.5">{r.permissions.create.length} modules</td>
                    <td className="px-4 py-2.5">{r.permissions.approve.length} modules</td>
                    <td className="px-4 py-2.5 text-center">{r.permissions.export ? 'Yes' : 'No'}</td>
                    <td className="px-4 py-2.5 text-center">{r.permissions.configure ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === 'data' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <Card className="p-5 space-y-3">
            <h3 className="text-sm font-semibold font-sans">JSON Backup & Validated Restore</h3>
            <p className="text-xs text-[var(--text-secondary)]">Export the entire local database to JSON or restore a validated backup. Invalid files are rejected without overwriting existing data.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="primary" onClick={() => { downloadTextFile('leo-poultry360-backup.json', JSON.stringify(db, null, 2)); pushToast({ type: 'success', title: 'Backup downloaded' }); }}>
                <Download className="w-3.5 h-3.5" /> Download JSON Backup
              </Button>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--border-strong)] cursor-pointer hover:bg-[var(--bg-subtle)]">
                <Upload className="w-3.5 h-3.5" /> Restore JSON
                <input type="file" accept="application/json" className="hidden" onChange={(e) => handleImportJson(e.target.files?.[0])} />
              </label>
            </div>
          </Card>
          <Card className="p-5 space-y-3 border-[var(--danger)]/30">
            <h3 className="text-sm font-semibold font-sans text-[var(--danger)]">Reset Demo Data</h3>
            <p className="text-xs text-[var(--text-secondary)]">Clears all edits stored in this browser and restores the initial synthetic Tamil Nadu poultry farm records.</p>
            <Button
              size="sm"
              variant="danger"
              onClick={() => {
                if (window.confirm('Reset all local demo data back to the initial seed dataset? This cannot be undone.')) {
                  resetDemoData();
                  pushToast({ type: 'warning', title: 'Demo data reset' });
                }
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" /> Reset Demo Data
            </Button>
          </Card>
        </div>
      )}

      {tab === 'activity' && (
        <Card className="overflow-hidden">
          <div className="px-4 py-3 border-b border-[var(--border)] text-sm font-semibold">Activity History ({db.activity.length})</div>
          <div className="divide-y divide-[var(--border)] max-h-[520px] overflow-y-auto">
            {db.activity.map((a) => (
              <div key={a.id} className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1 text-xs">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-[var(--bg-subtle)]">{a.recordRef}</span>
                  <span className="truncate">{a.summary}</span>
                </div>
                <span className="text-[11px] text-[var(--text-muted)] shrink-0">{a.actor} · {new Date(a.timestamp).toLocaleString('en-IN')}</span>
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
