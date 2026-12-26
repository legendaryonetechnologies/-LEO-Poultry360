import { CheckCircle2, AlertTriangle, Info, XCircle, X } from 'lucide-react';
import { useToastStore } from '@/store/useToastStore';
import { cn } from '@/lib/utils';

export function ToastContainer() {
  const { toasts, dismiss } = useToastStore();
  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col gap-2 w-80 max-w-[calc(100vw-2rem)] no-print">
      {toasts.map((t) => {
        const icon =
          t.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 text-[var(--olive)] shrink-0 mt-0.5" />
          ) : t.type === 'error' ? (
            <XCircle className="w-4 h-4 text-[var(--danger)] shrink-0 mt-0.5" />
          ) : t.type === 'warning' ? (
            <AlertTriangle className="w-4 h-4 text-[var(--amber)] shrink-0 mt-0.5" />
          ) : (
            <Info className="w-4 h-4 text-[var(--info)] shrink-0 mt-0.5" />
          );
        return (
          <div
            key={t.id}
            className={cn(
              'bg-[var(--surface-elevated)] border border-[var(--border-strong)] rounded-xl p-3 shadow-lg flex items-start gap-2.5 text-sm'
            )}
          >
            {icon}
            <div className="flex-1 min-w-0">
              <div className="font-medium text-[var(--text)] text-xs">{t.title}</div>
              {t.description && <div className="text-[11px] text-[var(--text-muted)] mt-0.5">{t.description}</div>}
            </div>
            <button
              onClick={() => dismiss(t.id)}
              className="text-[var(--text-muted)] hover:text-[var(--text)] cursor-pointer"
              aria-label="Dismiss notification"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
