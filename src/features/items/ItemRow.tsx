import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import type { Place } from '../places/types';
import { formatQuantity } from './normalize';
import type { Item } from './types';

type ItemRowProps = {
  item: Item;
  place: Place | null;
  busy: boolean;
  onBuy: () => void;
  onEdit: () => void;
};

export function ItemRow({ item, place, busy, onBuy, onEdit }: ItemRowProps) {
  const { t, i18n } = useTranslation();
  const isle = place?.isles.find((candidate) => candidate.id === item.isleId);

  return (
    <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5 transition-colors">
      <button
        type="button"
        onClick={onBuy}
        disabled={busy}
        aria-label={t('items.buy', { name: item.name })}
        className="grid size-11 shrink-0 place-items-center rounded-full border-2 border-accent/40 text-accent-strong transition-all active:scale-90 hover:border-accent hover:bg-accent-soft disabled:opacity-50"
      >
        <Check size={18} aria-hidden />
      </button>

      <button
        type="button"
        onClick={onEdit}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-2"
      >
        <span
          className="grid size-9 shrink-0 place-items-center rounded-xl bg-surface-2 text-lg"
          aria-hidden
        >
          {isle?.emoji ?? '🛒'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{item.name}</span>
          <span className="block text-xs text-muted">
            {formatQuantity(
              item.quantity.value,
              t(`items.units.${item.quantity.unit}`),
              i18n.language,
            )}
          </span>
        </span>
      </button>
    </div>
  );
}
