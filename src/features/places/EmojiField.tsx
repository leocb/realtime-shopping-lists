import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { CURATED_EMOJIS } from './emoji';

type EmojiFieldProps = {
  label: string;
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  compact?: boolean;
};

export function EmojiField({
  label,
  value,
  onChange,
  disabled = false,
  compact = false,
}: EmojiFieldProps) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const [custom, setCustom] = useState('');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div className={compact ? '' : 'flex flex-col gap-1.5'}>
      {compact ? null : (
        <span className="text-sm font-semibold" aria-hidden>
          {label}
        </span>
      )}
      <button
        type="button"
        disabled={disabled}
        aria-label={label}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
        className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface-2 text-2xl transition-all active:scale-90 hover:bg-surface disabled:opacity-50"
      >
        <span aria-hidden>{value}</span>
      </button>

      {open
        ? createPortal(
            <div
              className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-black/30 p-4 backdrop-blur-md"
              onClick={() => setOpen(false)}
            >
              <div
                role="dialog"
                aria-modal="true"
                aria-label={t('places.chooseEmoji')}
                className="w-full max-w-sm rounded-[1.5rem] border border-line bg-surface p-5 shadow-2xl"
                onClick={(event) => event.stopPropagation()}
              >
                <div className="flex items-center justify-between gap-3">
                  <h2 className="text-lg font-extrabold tracking-tight">
                    {t('places.chooseEmoji')}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setOpen(false)}
                    aria-label={t('places.closeEmoji')}
                    className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2"
                  >
                    <X size={18} aria-hidden />
                  </button>
                </div>

                <div className="mt-4 grid max-h-60 grid-cols-7 gap-1 overflow-y-auto">
                  {CURATED_EMOJIS.map((emoji) => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        onChange(emoji);
                        setOpen(false);
                      }}
                      aria-label={emoji}
                      className={`grid size-11 place-items-center rounded-xl text-2xl transition-colors hover:bg-surface-2 ${
                        emoji === value ? 'bg-accent-soft' : ''
                      }`}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>

                <label className="mt-4 block text-xs font-semibold text-muted">
                  {t('places.customEmoji')}
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    maxLength={16}
                    value={custom}
                    onChange={(event) => setCustom(event.target.value)}
                    placeholder={t('places.customEmojiPlaceholder')}
                    className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface-2 px-3 text-xl outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = custom.trim();
                      if (next.length > 0) {
                        onChange(next);
                        setCustom('');
                        setOpen(false);
                      }
                    }}
                    className="rounded-2xl btn-primary px-4 text-sm font-semibold text-on-accent"
                  >
                    {t('places.useEmoji')}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
