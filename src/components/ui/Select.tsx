import { useEffect, useId, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export type SelectOption = {
  value: string;
  label: string;
  leading?: string;
};

type SelectProps = {
  value: string;
  options: SelectOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  className?: string;
  menuPlacement?: 'below' | 'above';
  menuAlign?: 'left' | 'right';
};

export function Select({
  value,
  options,
  onChange,
  ariaLabel,
  className = '',
  menuPlacement = 'below',
  menuAlign = 'left',
}: SelectProps) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const selected = options.find((option) => option.value === value);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  return (
    <div className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={ariaLabel}
        onClick={() => setOpen((current) => !current)}
        className="flex h-12 w-full items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-2"
      >
        {selected?.leading ? <span aria-hidden>{selected.leading}</span> : null}
        <span className="min-w-0 flex-1 truncate text-left">{selected?.label ?? ''}</span>
        <ChevronDown
          size={16}
          aria-hidden
          className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open ? (
        <>
          <div className="fixed inset-0 z-[64]" onClick={() => setOpen(false)} aria-hidden />
          <ul
            id={id}
            role="listbox"
            aria-label={ariaLabel}
            className={`absolute z-[66] max-h-64 w-full min-w-56 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-2xl shadow-black/20 backdrop-blur-2xl ${
              menuPlacement === 'above' ? 'bottom-full mb-2' : 'top-full mt-2'
            } ${menuAlign === 'right' ? 'right-0' : 'left-0'}`}
          >
            {options.map((option) => (
              <li key={option.value} role="option" aria-selected={option.value === value}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                  }}
                  className={`flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition-colors hover:bg-surface-2 ${
                    option.value === value ? 'bg-accent-soft text-accent-strong' : ''
                  }`}
                >
                  {option.leading ? <span aria-hidden>{option.leading}</span> : null}
                  <span className="min-w-0 flex-1 truncate">{option.label}</span>
                  {option.value === value ? <Check size={14} aria-hidden /> : null}
                </button>
              </li>
            ))}
          </ul>
        </>
      ) : null}
    </div>
  );
}
