import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import { TriangleAlert, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { useAuth } from '../auth/auth-context';
import { signOutUser } from '../auth/auth-actions';
import { deleteAccount } from '../account/delete-account';

export function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user } = useAuth();
  const inputRef = useRef<HTMLInputElement>(null);

  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const keyword = t('settings.deleteKeyword');
  const confirmed = value === keyword;

  useEffect(() => {
    inputRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !busy) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [busy, onClose]);

  const handleDelete = async () => {
    if (!confirmed || !user) return;
    setBusy(true);
    setFailed(false);
    try {
      await deleteAccount();
      await signOutUser();
      navigate('/welcome', { replace: true });
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
      className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4 backdrop-blur-sm"
    >
      <div className="w-full max-w-md rounded-[var(--radius-card)] border border-line bg-surface p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <h2 id="delete-account-title" className="text-xl font-extrabold tracking-tight">
            {t('settings.deleteConfirmTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('actions.close')}
            className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2"
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        <p className="mt-3 text-sm text-muted">{t('settings.deleteConfirmBody')}</p>

        <label htmlFor="delete-confirmation" className="mt-5 block text-sm font-semibold">
          {t('settings.deleteTypeLabel')}
        </label>
        <input
          ref={inputRef}
          id="delete-confirmation"
          type="text"
          autoComplete="off"
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-4 text-sm uppercase tracking-widest outline-none transition-colors focus:border-tomato"
        />

        {failed ? (
          <p
            role="alert"
            className="mt-4 flex items-center gap-2 rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato-strong"
          >
            <TriangleAlert size={16} aria-hidden />
            {t('settings.deleteFailed')}
          </p>
        ) : null}

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-end">
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            {t('actions.cancel')}
          </Button>
          <Button
            type="button"
            variant="danger"
            disabled={!confirmed}
            loading={busy}
            onClick={() => void handleDelete()}
          >
            {t('settings.deleteConfirmAction')}
          </Button>
        </div>
      </div>
    </div>
  );
}
