import React, { useEffect } from 'react';
import { X, AlertTriangle, Loader2 } from 'lucide-react';
import { InventoryStatus } from '../types';
import { getInventoryStatusMeta } from '../utils/inventory';
import { useI18n } from '../context/I18nContext';

export const StatusBadge: React.FC<{ status: InventoryStatus; labelOverride?: string }> = ({
  status,
  labelOverride,
}) => {
  const meta = getInventoryStatusMeta(status);
  const { t } = useI18n();
  const translatedLabel = {
    in_stock: t('status_in_stock'),
    low_stock: t('status_low_stock'),
    out_of_stock: t('status_out_of_stock'),
    expiring_soon: t('status_expiring_soon'),
    expired: t('status_expired'),
  }[status];
  return (
    <span className={`v-badge ${meta.className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${meta.dotColor}`} />
      {labelOverride ?? translatedLabel}
    </span>
  );
};

interface StatCardProps {
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  tone?: 'default' | 'emerald' | 'amber' | 'danger';
  onClick?: () => void;
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  sublabel,
  icon,
  tone = 'default',
  onClick,
}) => {
  const iconTone = {
    default: 'bg-ivory text-forest border-slate-border',
    emerald: 'bg-emerald-soft text-emerald-hover border-emerald-brand/20',
    amber: 'bg-amber-soft text-amber-text border-amber-brand/25',
    danger: 'bg-danger-soft text-danger-text border-danger/20',
  }[tone];

  const Tag = onClick ? 'button' : 'div';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`v-card p-5 text-left w-full ${
        onClick ? 'transition-all hover:shadow-card-hover hover:border-emerald-brand/40 cursor-pointer' : ''
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-brand dark:text-mint/75">
            {label}
          </p>
          <p className="mt-2 text-2xl font-bold tracking-tight text-forest dark:text-white tabular-nums">
            {value}
          </p>
          {sublabel && (
            <p className="mt-1 text-xs text-slate-light dark:text-mint/60 truncate">{sublabel}</p>
          )}
        </div>
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${iconTone}`}
        >
          {icon}
        </div>
      </div>
    </Tag>
  );
};

export const PageHeader: React.FC<{
  title: string;
  subtitle?: string;
  badge?: React.ReactNode;
  actions?: React.ReactNode;
}> = ({ title, subtitle, badge, actions }) => (
  <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-6">
    <div>
      <div className="flex items-center gap-2.5 flex-wrap">
        <h1 className="text-2xl font-bold tracking-tight text-forest dark:text-white">{title}</h1>
        {badge}
      </div>
      {subtitle && <p className="mt-1 text-sm text-slate-brand dark:text-mint/75">{subtitle}</p>}
    </div>
    {actions && <div className="flex items-center gap-2.5 flex-wrap">{actions}</div>}
  </div>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-ivory border border-slate-border text-slate-brand mb-3">
      {icon}
    </div>
    <h3 className="text-sm font-semibold text-forest">{title}</h3>
    <p className="mt-1 max-w-sm text-xs text-slate-brand leading-relaxed">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: 'sm' | 'md' | 'lg' | 'xl' | '2xl';
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'lg', children }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const widthClass = {
    sm: 'max-w-sm',
    md: 'max-w-md',
    lg: 'max-w-lg',
    xl: 'max-w-xl',
    '2xl': 'max-w-2xl',
  }[maxWidth];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-forest-dark/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
    >
      <div
        className="absolute inset-0"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        className={`relative z-10 w-full ${widthClass} max-h-[90vh] flex flex-col rounded-2xl border border-slate-border dark:border-white/15 bg-white dark:bg-forest shadow-modal fade-in`}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-border dark:border-white/10 px-6 py-4">
          <div className="min-w-0">
            <h2 className="text-lg font-bold text-forest dark:text-white truncate">{title}</h2>
            {subtitle && <p className="mt-0.5 text-xs text-slate-brand dark:text-mint/75">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-light hover:bg-ivory hover:text-forest transition-colors"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="overflow-y-auto px-6 py-5 flex-1">{children}</div>
      </div>
    </div>
  );
};

export const ConfirmDialog: React.FC<{
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}> = ({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = 'Confirm',
  danger = true,
  loading = false,
}) => (
  <Modal open={open} onClose={onClose} title={title} maxWidth="sm">
    <div className="flex items-start gap-3">
      <div
        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
          danger ? 'bg-danger-soft text-danger' : 'bg-amber-soft text-amber-brand'
        }`}
      >
        <AlertTriangle className="h-5 w-5" />
      </div>
      <p className="text-sm text-slate-brand leading-relaxed">{description}</p>
    </div>
    <div className="mt-6 flex items-center justify-end gap-2.5">
      <button type="button" onClick={onClose} className="v-btn-secondary" disabled={loading}>
        Cancel
      </button>
      <button
        type="button"
        onClick={onConfirm}
        className={danger ? 'v-btn-danger' : 'v-btn-primary'}
        disabled={loading}
      >
        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
        {confirmLabel}
      </button>
    </div>
  </Modal>
);

export const LoadingScreen: React.FC<{ message?: string }> = ({
  message = 'Loading Vendora workspace...',
}) => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-ivory text-forest gap-3">
    <Loader2 className="h-8 w-8 animate-spin text-emerald-brand" />
    <p className="text-sm font-medium text-slate-brand">{message}</p>
  </div>
);
