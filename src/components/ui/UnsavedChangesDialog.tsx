import { useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from './Button';

type UnsavedChangesDialogProps = {
  busy?: boolean;
  onSave: () => void;
  onDiscard: () => void;
  onCancel: () => void;
};

export function UnsavedChangesDialog({
  busy = false,
  onSave,
  onDiscard,
  onCancel,
}: UnsavedChangesDialogProps) {
  const { t } = useTranslation();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    panel.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onCancel]);

  return (
    <div className="modal-backdrop fixed inset-0 z-[80] flex items-center justify-center p-4">
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby="unsaved-title"
        tabIndex={-1}
        className="w-full max-w-sm rounded-[1.5rem] border border-line bg-surface p-5 shadow-2xl shadow-black/20 outline-none"
      >
        <h2 id="unsaved-title" className="text-xl font-extrabold tracking-tight">
          {t('unsaved.title')}
        </h2>
        <p className="mt-2 text-sm text-muted">{t('unsaved.body')}</p>
        <div className="mt-5 flex flex-col gap-2">
          <Button type="button" loading={busy} onClick={onSave}>
            {t('actions.save')}
          </Button>
          <Button type="button" variant="danger" disabled={busy} onClick={onDiscard}>
            {t('actions.discard')}
          </Button>
          <Button type="button" variant="ghost" disabled={busy} onClick={onCancel}>
            {t('actions.keepEditing')}
          </Button>
        </div>
      </div>
    </div>
  );
}
