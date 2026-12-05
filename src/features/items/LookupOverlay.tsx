import { createPortal } from 'react-dom';
import { LoaderCircle } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function LookupOverlay() {
  const { t } = useTranslation();

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 z-[80] grid touch-none place-items-center bg-black/35 p-6 backdrop-blur-md"
    >
      <div className="flex items-center gap-3 rounded-[1.5rem] border border-line bg-surface px-6 py-5 shadow-2xl shadow-black/20">
        <LoaderCircle size={22} className="animate-spin text-accent" aria-hidden />
        <p className="text-sm font-semibold">{t('scanner.lookingUp')}</p>
      </div>
    </div>,
    document.body,
  );
}
