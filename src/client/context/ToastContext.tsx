import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

type ToastVariant = 'success' | 'error' | 'info';

interface ToastItem {
  id: string;
  title: string;
  description?: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  notify: (title: string, variant?: ToastVariant, description?: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((title: string, variant: ToastVariant = 'info', description?: string) => {
    const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    setToasts((prev) => [...prev.slice(-3), { id, title, variant, description }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="flow-toast-in pointer-events-auto flex items-start gap-2.5 bg-white border border-[#DCE7E7] rounded-2xl px-4 py-3 shadow-[0_6px_18px_rgba(7,33,38,0.1)]"
          >
            {t.variant === 'success' && (
              <CheckCircle2 className="w-4 h-4 text-emerald-600 mt-0.5 shrink-0" strokeWidth={1.75} />
            )}
            {t.variant === 'error' && (
              <AlertCircle className="w-4 h-4 text-red-600 mt-0.5 shrink-0" strokeWidth={1.75} />
            )}
            {t.variant === 'info' && (
              <Info className="w-4 h-4 text-[#0F766E] mt-0.5 shrink-0" strokeWidth={1.75} />
            )}
            <div className="flex-1 min-w-0">
              <p className="text-xs font-semibold text-[#0D2B30]">{t.title}</p>
              {t.description && <p className="text-xs text-[#59777C] mt-0.5 leading-snug">{t.description}</p>}
            </div>
            <button
              type="button"
              onClick={() => dismiss(t.id)}
              aria-label="Fermer la notification"
              className="text-[#6B888D] hover:text-[#0D2B30] p-0.5 rounded transition-colors shrink-0"
            >
              <X className="w-3.5 h-3.5" strokeWidth={1.75} />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error('useToast doit être utilisé dans ToastProvider');
  return ctx;
}
