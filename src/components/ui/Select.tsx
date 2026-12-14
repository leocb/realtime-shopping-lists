import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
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

type MenuPosition = {
  top: number;
  bottom: number;
  left: number;
  width: number;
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
  const trigger = useRef<HTMLDivElement>(null);
  const selected = options.find((option) => option.value === value);
  const [position, setPosition] = useState<MenuPosition>({
    top: 0,
    bottom: 0,
    left: 0,
    width: 224,
  });

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open]);

  useLayoutEffect(() => {
    if (!open || !trigger.current) return;

    const update = () => {
      const rect = trigger.current?.getBoundingClientRect();
      if (!rect) return;

      const width = Math.max(rect.width, 224);
      const left = menuAlign === 'right' ? rect.right - width : rect.left;
      setPosition({
        top: rect.bottom + 8,
        bottom: window.innerHeight - rect.top + 8,
        left: Math.min(Math.max(8, left), Math.max(8, window.innerWidth - width - 8)),
        width,
      });
    };

    update();
    window.addEventListener('resize', update);
    window.addEventListener('scroll', update, true);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('scroll', update, true);
    };
  }, [open, menuAlign]);

  return (
    <div ref={trigger} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={id}
        aria-label={ariaLabel}
        onClick={() => setOpen((current) => !current)}
        className="flex h-11 w-full items-center gap-2 rounded-2xl border border-line bg-surface px-4 text-sm font-semibold text-ink transition-colors hover:bg-surface-2"
      >
        {selected?.leading ? <span aria-hidden>{selected.leading}</span> : null}
        <span className="min-w-0 flex-1 truncate text-left">{selected?.label ?? ''}</span>
        <ChevronDown
          size={16}
          aria-hidden
          className={`shrink-0 text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>

      {open
        ? createPortal(
            <>
              <div className="fixed inset-0 z-[64]" onClick={() => setOpen(false)} aria-hidden />
              <ul
                id={id}
                role="listbox"
                aria-label={ariaLabel}
                style={{
                  position: 'fixed',
                  left: position.left,
                  width: position.width,
                  ...(menuPlacement === 'above'
                    ? { bottom: position.bottom }
                    : { top: position.top }),
                }}
                className="z-[66] max-h-64 overflow-y-auto rounded-2xl border border-line bg-surface p-1.5 shadow-2xl shadow-black/20 backdrop-blur-2xl"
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
            </>,
            document.body,
          )
        : null}
    </div>
  );
}
