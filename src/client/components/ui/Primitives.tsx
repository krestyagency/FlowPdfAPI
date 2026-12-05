import {
  useEffect,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
} from 'react';
import { AlertCircle, CheckCircle2, Info, AlertTriangle, X } from 'lucide-react';

export type ButtonVariant = 'primary' | 'secondary' | 'danger' | 'danger-outline' | 'ghost';
export type ButtonSize = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  children: ReactNode;
}

const VARIANT_CLASSES: Record<ButtonVariant, string> = {
  primary:
    'bg-[#0D4A52] text-white border border-[#0D4A52] hover:bg-[#09363D] hover:border-[#09363D] focus-visible:ring-[#0F766E]',
  secondary:
    'bg-white text-[#103238] border border-[#D4E2E2] hover:bg-[#F3F8F8] hover:border-[#B5CCCC] hover:text-[#0B3137] focus-visible:ring-[#0F766E]',
  danger:
    'bg-red-600 text-white border border-red-600 hover:bg-red-700 hover:border-red-700 focus-visible:ring-red-600',
  'danger-outline':
    'bg-white text-red-600 border border-red-200 hover:bg-red-50 hover:border-red-300 focus-visible:ring-red-600',
  ghost:
    'bg-transparent text-[#49696E] border border-transparent hover:bg-[#E7F1F1] hover:text-[#0B3137] focus-visible:ring-[#0F766E]',
};

const SIZE_CLASSES: Record<ButtonSize, string> = {
  sm: 'h-8 px-3.5 text-xs gap-1.5 rounded-xl',
  md: 'h-9 px-4 text-sm gap-2 rounded-xl',
};

export function Button({
  variant = 'secondary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center font-medium transition-all duration-200 ease-out active:scale-[0.98] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-1 disabled:opacity-50 disabled:pointer-events-none ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export const INPUT_CLASS =
  'w-full h-9 px-3 text-sm text-[#0D2B30] bg-white border border-[#CEE0E0] rounded-xl placeholder:text-[#78969B] transition-colors hover:border-[#9EBDBD] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 disabled:bg-[#F3F8F8] disabled:text-[#6B888D]';

export const SELECT_CLASS =
  'w-full h-9 px-3 text-sm text-[#0D2B30] bg-white border border-[#CEE0E0] rounded-xl transition-colors hover:border-[#9EBDBD] focus:outline-none focus:border-[#0F766E] focus:ring-2 focus:ring-[#0F766E]/15 disabled:bg-[#F3F8F8] disabled:text-[#6B888D]';

export function TextInput({ className = '', ...props }: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={`${INPUT_CLASS} ${className}`} {...props} />;
}

export function SelectInput({
  className = '',
  children,
  ...props
}: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select className={`${SELECT_CLASS} ${className}`} {...props}>
      {children}
    </select>
  );
}

interface SectionCardProps {
  id?: string;
  title?: string;
  description?: string;
  headerRight?: ReactNode;
  children: ReactNode;
  className?: string;
  noPadding?: boolean;
}

export function SectionCard({
  id,
  title,
  description,
  headerRight,
  children,
  className = '',
  noPadding = false,
}: SectionCardProps) {
  const hasHeader = Boolean(title || description || headerRight);

  return (
    <section
      id={id}
      className={`${id ? 'scroll-mt-24 ' : ''}bg-white border border-[#DCE7E7] rounded-2xl overflow-hidden transition-[border-color,box-shadow] duration-200 ${className}`}
    >
      {hasHeader && (
        <div className="px-5 py-4 border-b border-[#EAF1F1] flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {title && (
              <h2 className="font-display text-sm font-semibold text-[#0D2B30] tracking-[-0.01em]">
                {title}
              </h2>
            )}
            {description && <p className="text-xs text-[#59777C] mt-0.5">{description}</p>}
          </div>
          {headerRight && <div className="shrink-0">{headerRight}</div>}
        </div>
      )}
      <div className={noPadding ? '' : 'p-5'}>{children}</div>
    </section>
  );
}

type AlertVariant = 'success' | 'error' | 'warning' | 'info';

interface AlertBannerProps {
  variant: AlertVariant;
  title?: string;
  children: ReactNode;
  onDismiss?: () => void;
  className?: string;
}

const ALERT_STYLES: Record<AlertVariant, string> = {
  success: 'bg-emerald-50/80 border-emerald-200 text-emerald-950',
  error: 'bg-red-50/80 border-red-200 text-red-900',
  warning: 'bg-amber-50/80 border-amber-200 text-amber-950',
  info: 'bg-[#E9F4F3] border-[#C5DFDC] text-[#0D3B42]',
};

export function AlertBanner({
  variant,
  title,
  children,
  onDismiss,
  className = '',
}: AlertBannerProps) {
  const Icon =
    variant === 'success'
      ? CheckCircle2
      : variant === 'error'
        ? AlertCircle
        : variant === 'warning'
          ? AlertTriangle
          : Info;

  const iconColor =
    variant === 'success'
      ? 'text-emerald-600'
      : variant === 'error'
        ? 'text-red-600'
        : variant === 'warning'
          ? 'text-amber-600'
          : 'text-[#0F766E]';

  return (
    <div
      role={variant === 'error' || variant === 'warning' ? 'alert' : 'status'}
      className={`flow-enter flex items-start gap-2.5 px-3.5 py-2.5 border rounded-xl text-xs ${ALERT_STYLES[variant]} ${className}`}
    >
      <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconColor}`} strokeWidth={1.75} />
      <div className="flex-1 min-w-0 leading-relaxed">
        {title && <p className="font-semibold mb-0.5">{title}</p>}
        <div>{children}</div>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Fermer le message"
          className="p-0.5 text-[#5D7B80] hover:text-[#0D2B30] rounded transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

interface EmptyStateProps {
  icon?: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}

export function EmptyState({ icon, title, description, action }: EmptyStateProps) {
  return (
    <div className="py-10 px-6 text-center flex flex-col items-center">
      {icon && (
        <div className="w-10 h-10 rounded-xl bg-[#E8F3F1] text-[#0D4A52] flex items-center justify-center mb-3">
          {icon}
        </div>
      )}
      <p className="text-sm font-semibold text-[#0D2B30]">{title}</p>
      <p className="text-xs text-[#59777C] mt-1 max-w-sm leading-relaxed">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

interface ConfirmModalProps {
  open: boolean;
  title: string;
  description: string;
  confirmLabel: string;
  cancelLabel?: string;
  variant?: 'danger' | 'primary';
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmModal({
  open,
  title,
  description,
  confirmLabel,
  cancelLabel = 'Annuler',
  variant = 'danger',
  busy = false,
  onConfirm,
  onCancel,
}: ConfirmModalProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, busy, onCancel]);

  if (!open) return null;

  return (
    <div
      className="flow-backdrop-in fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#072126]/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-modal-title"
      onClick={() => {
        if (!busy) onCancel();
      }}
    >
      <div
        className="flow-modal-in w-full max-w-md bg-white border border-[#DCE7E7] rounded-2xl p-5 space-y-4 shadow-[0_16px_40px_rgba(7,33,38,0.18)]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <h3 id="confirm-modal-title" className="font-display text-sm font-semibold text-[#0D2B30]">
            {title}
          </h3>
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            aria-label="Fermer"
            className="p-1 -m-1 text-[#6B888D] hover:text-[#0D2B30] rounded transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <p className="text-xs text-[#4F6D72] leading-relaxed">{description}</p>
        <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#EAF1F1]">
          <Button variant="secondary" size="sm" disabled={busy} onClick={onCancel}>
            {cancelLabel}
          </Button>
          <Button
            variant={variant === 'danger' ? 'danger' : 'primary'}
            size="sm"
            disabled={busy}
            onClick={onConfirm}
          >
            {busy ? 'Traitement...' : confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
