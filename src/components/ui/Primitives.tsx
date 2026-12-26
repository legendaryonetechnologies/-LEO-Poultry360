import React from 'react';
import { cn } from '@/lib/utils';

export function Button({
  variant = 'primary',
  size = 'md',
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'amber' | 'danger' | 'ghost' | 'outline';
  size?: 'sm' | 'md' | 'lg';
}) {
  const variants = {
    primary: 'bg-[var(--olive)] text-[#FFFDF9] hover:bg-[var(--olive-hover)] border border-transparent shadow-sm',
    amber: 'bg-[var(--amber)] text-[#FFFDF9] hover:bg-[var(--amber-hover)] border border-transparent shadow-sm',
    secondary: 'bg-[var(--bg-subtle)] text-[var(--text)] hover:bg-[var(--border)] border border-[var(--border)]',
    outline: 'bg-transparent text-[var(--text)] hover:bg-[var(--bg-subtle)] border border-[var(--border-strong)]',
    danger: 'bg-[var(--danger)] text-white hover:opacity-90 border border-transparent',
    ghost: 'bg-transparent text-[var(--text-secondary)] hover:bg-[var(--bg-subtle)] hover:text-[var(--text)] border border-transparent',
  };
  const sizes = {
    sm: 'px-2.5 py-1.5 text-xs rounded-md gap-1.5',
    md: 'px-3.5 py-2 text-sm rounded-lg gap-2',
    lg: 'px-5 py-2.5 text-sm rounded-lg gap-2',
  };
  return (
    <button
      className={cn(
        'inline-flex items-center justify-center font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--amber)]',
        variants[variant],
        sizes[size],
        className
      )}
      {...props}
    />
  );
}

export function Card({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        'bg-[var(--surface)] border border-[var(--border)] rounded-xl shadow-[0_1px_2px_rgba(38,33,24,0.04)]',
        className
      )}
      {...props}
    />
  );
}

export function Input({ className, ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      className={cn(
        'w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--olive)]/40 focus:border-[var(--olive)] disabled:opacity-60',
        className
      )}
      {...props}
    />
  );
}

export function Select({ className, ...props }: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      className={cn(
        'w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-2 text-sm text-[var(--text)] focus:outline-none focus:ring-2 focus:ring-[var(--olive)]/40 focus:border-[var(--olive)] disabled:opacity-60',
        className
      )}
      {...props}
    />
  );
}

export function Textarea({ className, ...props }: React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return (
    <textarea
      className={cn(
        'w-full rounded-lg border border-[var(--border-strong)] bg-[var(--surface-elevated)] px-3 py-2 text-sm text-[var(--text)] placeholder:text-[var(--text-muted)] focus:outline-none focus:ring-2 focus:ring-[var(--olive)]/40 focus:border-[var(--olive)] disabled:opacity-60',
        className
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  required,
  error,
  hint,
  children,
}: {
  label: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1">
      <label className="block text-xs font-medium text-[var(--text-secondary)]">
        {label}
        {required && <span className="text-[var(--danger)] ml-0.5">*</span>}
      </label>
      {children}
      {hint && !error && <p className="text-[11px] text-[var(--text-muted)]">{hint}</p>}
      {error && <p className="text-[11px] text-[var(--danger)] font-medium">{error}</p>}
    </div>
  );
}

const BADGE_MAP: Record<string, string> = {
  active: 'bg-[var(--olive-soft)] text-[var(--olive)] border-[var(--olive)]/25',
  accepted: 'bg-[var(--olive-soft)] text-[var(--olive)] border-[var(--olive)]/25',
  approved: 'bg-[var(--olive-soft)] text-[var(--olive)] border-[var(--olive)]/25',
  delivered: 'bg-[var(--olive-soft)] text-[var(--olive)] border-[var(--olive)]/25',
  reconciled: 'bg-[var(--olive-soft)] text-[var(--olive)] border-[var(--olive)]/25',
  closed: 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border-strong)]',
  open: 'bg-[var(--info-soft)] text-[var(--info)] border-[var(--info)]/25',
  allocated: 'bg-[var(--info-soft)] text-[var(--info)] border-[var(--info)]/25',
  staged: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30',
  dispatched: 'bg-[var(--info-soft)] text-[var(--info)] border-[var(--info)]/25',
  pending_review: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30',
  held: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30',
  held_quarantine: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30',
  quarantine_hold: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30',
  closing: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30',
  reworked: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30',
  partial_return: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30',
  maintenance: 'bg-[var(--amber-soft)] text-[var(--amber)] border-[var(--amber)]/30',
  rejected: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/25',
  expired: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/25',
  cancelled: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/25',
  reversed: 'bg-[var(--danger-soft)] text-[var(--danger)] border-[var(--danger)]/25',
  draft: 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border)]',
  archived: 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border)]',
  depleted: 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border)]',
  inactive: 'bg-[var(--bg-subtle)] text-[var(--text-muted)] border-[var(--border)]',
};

export function StatusBadge({ status, label }: { status: string; label?: string }) {
  const cls = BADGE_MAP[status] ?? 'bg-[var(--bg-subtle)] text-[var(--text-secondary)] border-[var(--border)]';
  const text = label ?? status.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
  return (
    <span className={cn('inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border whitespace-nowrap', cls)}>
      {text}
    </span>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-5">
      <div>
        <h1 className="text-xl sm:text-2xl font-semibold tracking-tight text-[var(--text)]">{title}</h1>
        {subtitle && <p className="text-sm text-[var(--text-secondary)] mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 no-print">{actions}</div>}
    </div>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center text-center py-12 px-4">
      <div className="w-11 h-11 rounded-full bg-[var(--bg-subtle)] text-[var(--text-muted)] flex items-center justify-center mb-3">
        {icon}
      </div>
      <h3 className="text-sm font-semibold text-[var(--text)] font-sans">{title}</h3>
      <p className="text-xs text-[var(--text-muted)] mt-1 max-w-sm">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
