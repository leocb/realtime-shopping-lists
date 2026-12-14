import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { ToastContext, type ToastAction, type ToastOptions } from './toast-context';

type Toast = {
  id: number;
  message: string;
  action?: ToastAction;
};

const PLAIN_DURATION = 4200;
const ACTION_DURATION = 7000;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const dismiss = useCallback((id: number) => {
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback(
    (message: string, options?: ToastOptions) => {
      const id = ++counter.current;
      const action = options?.action;
      setToasts((previous) => {
        if (!action && previous.some((toast) => toast.message === message && !toast.action)) {
          return previous;
        }
        const toast: Toast = { id, message };
        if (action) toast.action = action;
        return [...previous.slice(-2), toast];
      });
      window.setTimeout(() => dismiss(id), action ? ACTION_DURATION : PLAIN_DURATION);
    },
    [dismiss],
  );

  const api = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-50 flex flex-col items-center gap-2 px-4"
      >
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className="pointer-events-auto flex max-w-full items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-2 text-sm font-semibold shadow-lg shadow-black/10 animate-[toast-in_180ms_ease-out]"
          >
            <span className="min-w-0 flex-1 py-1">{toast.message}</span>
            {toast.action ? (
              <button
                type="button"
                onClick={() => {
                  toast.action?.onAction();
                  dismiss(toast.id);
                }}
                className="min-h-11 shrink-0 rounded-full border border-line bg-surface-2 px-4 text-sm font-bold text-ink transition-all active:scale-95 hover:border-ink/20 hover:bg-accent-soft"
              >
                {toast.action.label}
              </button>
            ) : null}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
