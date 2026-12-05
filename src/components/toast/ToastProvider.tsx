import { useCallback, useMemo, useRef, useState, type ReactNode } from 'react';
import { ToastContext } from './toast-context';

type Toast = {
  id: number;
  message: string;
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const counter = useRef(0);

  const show = useCallback((message: string) => {
    const id = ++counter.current;
    setToasts((previous) =>
      previous.some((toast) => toast.message === message)
        ? previous
        : [...previous.slice(-2), { id, message }],
    );
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((toast) => toast.id !== id));
    }, 4200);
  }, []);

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
            className="animate-[toast-in_180ms_ease-out] rounded-2xl border border-line bg-surface px-4 py-3 text-sm font-semibold shadow-lg shadow-black/10"
          >
            {toast.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}
