import { useMemo, useState } from 'react';
import Fuse from 'fuse.js';
import { Plus } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Place } from '../places/types';
import { formatQuantity } from './normalize';
import type { CatalogEntry } from './types';

type AddItemBarProps = {
  catalog: CatalogEntry[];
  place: Place | null;
  onOpen: (name: string, entry: CatalogEntry | null) => void;
};

export function AddItemBar({ catalog, place, onOpen }: AddItemBarProps) {
  const { t, i18n } = useTranslation();
  const [query, setQuery] = useState('');

  const fuse = useMemo(
    () => new Fuse(catalog, { keys: ['name'], threshold: 0.4, ignoreLocation: true }),
    [catalog],
  );
  const results = query.trim() ? fuse.search(query.trim(), { limit: 6 }) : [];

  const open = (name: string, entry: CatalogEntry | null) => {
    const trimmed = name.trim();
    if (trimmed.length === 0) return;
    onOpen(trimmed, entry);
    setQuery('');
  };

  return (
    <div className="pwa-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/95 px-3 pt-3 backdrop-blur">
      <div className="relative mx-auto w-full max-w-3xl">
        {results.length > 0 ? (
          <ul
            aria-label={t('items.suggestions')}
            className="absolute bottom-full left-0 mb-2 w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-xl shadow-black/10"
          >
            {results.map(({ item }) => {
              const isle = place?.isles.find((candidate) => candidate.id === item.lastIsleId);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => open(item.name, item)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
                  >
                    <span className="text-lg" aria-hidden>
                      {isle?.emoji ?? '🛒'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{item.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {formatQuantity(
                          item.lastQuantity.value,
                          t(`items.units.${item.lastQuantity.unit}`),
                          i18n.language,
                        )}
                        {isle ? ` · ${isle.name}` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            open(query, results[0]?.item ?? null);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('items.addPlaceholder')}
            aria-label={t('items.addPlaceholder')}
            className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
          />
          <button
            type="submit"
            aria-label={t('items.add')}
            className="grid size-12 place-items-center rounded-2xl bg-accent text-on-accent shadow-sm shadow-accent/25 transition-transform active:scale-90 hover:bg-accent-strong"
          >
            <Plus size={22} aria-hidden />
          </button>
        </form>
      </div>
    </div>
  );
}
