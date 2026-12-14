import { useId, useMemo, useRef, useState } from 'react';
import Fuse from 'fuse.js';
import { Check, Search, X } from 'lucide-react';

export type ComboboxOption = {
  value: string;
  label: string;
  description?: string | undefined;
  leading?: string | undefined;
};

type ComboboxProps = {
  value: string;
  options: ComboboxOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  placeholder: string;
  emptyLabel: string;
  clearLabel: string;
  className?: string;
};

/**
 * Text combobox used where a select would hide a long list. Typing searches
 * label and description, and the results open below the field.
 */
export function Combobox({
  value,
  options,
  onChange,
  ariaLabel,
  placeholder,
  emptyLabel,
  clearLabel,
  className = '',
}: ComboboxProps) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const id = useId();
  const wrapper = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const selected = options.find((option) => option.value === value);

  const fuse = useMemo(
    () =>
      new Fuse(options, { keys: ['label', 'description'], threshold: 0.4, ignoreLocation: true }),
    [options],
  );
  const results = query.trim()
    ? fuse.search(query.trim(), { limit: 20 }).map((hit) => hit.item)
    : options;

  const openMenu = () => {
    setOpen(true);
    setQuery('');
    window.setTimeout(() => {
      input.current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
    }, 260);
  };

  const clear = () => {
    onChange('');
    setOpen(false);
    setQuery('');
  };

  return (
    <div
      ref={wrapper}
      className={`relative ${className}`}
      onBlur={(event) => {
        if (!wrapper.current?.contains(event.relatedTarget as Node | null)) setOpen(false);
      }}
    >
      <div className="relative">
        <Search
          size={16}
          aria-hidden
          className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-muted"
        />
        <input
          ref={input}
          type="text"
          role="combobox"
          aria-label={ariaLabel}
          aria-expanded={open}
          aria-controls={id}
          aria-autocomplete="list"
          autoComplete="off"
          spellCheck={false}
          value={open ? query : (selected?.label ?? '')}
          placeholder={placeholder}
          onFocus={openMenu}
          onClick={() => {
            if (!open) openMenu();
          }}
          onChange={(event) => {
            setQuery(event.target.value);
            setOpen(true);
          }}
          onKeyDown={(event) => {
            if (event.key === 'Escape' && open) {
              setOpen(false);
              setQuery('');
            }
          }}
          style={{ scrollMarginTop: '5.5rem' }}
          className="h-11 w-full rounded-2xl border border-line bg-surface pl-10 pr-10 text-sm font-semibold outline-none transition-colors focus:border-accent"
        />
        {value ? (
          <button
            type="button"
            aria-label={clearLabel}
            onClick={clear}
            className="absolute right-1.5 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted transition-colors hover:bg-surface-2 hover:text-ink"
          >
            <X size={15} aria-hidden />
          </button>
        ) : null}
      </div>

      {open ? (
        <ul
          id={id}
          role="listbox"
          aria-label={ariaLabel}
          className="mt-1 max-h-[8.75rem] overflow-y-auto rounded-2xl border border-line bg-surface p-1 shadow-lg shadow-black/10"
        >
          {results.length === 0 ? (
            <li className="px-3 py-3 text-sm text-muted">{emptyLabel}</li>
          ) : (
            results.map((option) => (
              <li key={option.value} role="option" aria-selected={option.value === value}>
                <button
                  type="button"
                  onClick={() => {
                    onChange(option.value);
                    setOpen(false);
                    setQuery('');
                  }}
                  className={`flex min-h-11 w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-surface-2 ${
                    option.value === value ? 'bg-accent-soft text-accent-strong' : ''
                  }`}
                >
                  {option.leading ? <span aria-hidden>{option.leading}</span> : null}
                  <span className="min-w-0 flex-1 truncate font-semibold">{option.label}</span>
                  {option.description ? (
                    <span className="max-w-[45%] shrink-0 truncate text-xs text-muted">
                      {option.description}
                    </span>
                  ) : null}
                  {option.value === value ? <Check size={14} aria-hidden /> : null}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  );
}
