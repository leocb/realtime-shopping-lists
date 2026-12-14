import { createContext, useContext } from 'react';

export type ToastAction = {
  label: string;
  onAction: () => void;
};

export type ToastOptions = {
  action?: ToastAction;
};

export type ToastApi = {
  show: (message: string, options?: ToastOptions) => void;
};

export const ToastContext = createContext<ToastApi | null>(null);

export function useToast(): ToastApi {
  const context = useContext(ToastContext);
  if (!context) throw new Error('useToast must be used inside ToastProvider');
  return context;
}
