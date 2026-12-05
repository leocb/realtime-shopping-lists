import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Smile, X } from 'lucide-react';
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
  const inputId = useId();

  return (
    <div className={compact ? 'relative' : 'relative flex flex-col gap-1.5'}>
      {compact ? null : (
        <label htmlFor={inputId} className="text-sm font-semibold">
          {label}
        </label>
      )}
      <div className="flex items-center gap-1">
        <input
          id={inputId}
          type="text"
          maxLength={16}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
          aria-label={compact ? label : undefined}
          className={`h-11 w-14 rounded-2xl border border-line bg-surface-2 px-2 text-center text-xl outline-none transition-colors focus:border-accent ${
            disabled ? 'opacity-60' : ''
          }`}
        />
        <button
          type="button"
          disabled={disabled}
          aria-label={t('places.chooseEmoji')}
          aria-expanded={open}
          onClick={() => setOpen((current) => !current)}
          className="grid size-11 place-items-center rounded-2xl text-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
        >
          {open ? <X size={18} aria-hidden /> : <Smile size={18} aria-hidden />}
        </button>
      </div>

      {open ? (
        <div
          role="group"
          aria-label={t('places.chooseEmoji')}
          className="absolute right-0 top-full z-30 mt-2 w-72 rounded-2xl border border-line bg-surface p-2 shadow-xl shadow-black/10"
        >
          <div className="grid max-h-56 grid-cols-8 gap-1 overflow-y-auto">
            {CURATED_EMOJIS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => {
                  onChange(emoji);
                  setOpen(false);
                }}
                className="grid size-8 place-items-center rounded-lg text-lg transition-colors hover:bg-surface-2"
                aria-label={emoji}
              >
                {emoji}
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
