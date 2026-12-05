import { Check } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatQuantity } from './normalize';
import { ItemThumb } from './ItemThumb';
import type { Item } from './types';

type ItemRowProps = {
  item: Item;
  isleEmoji: string;
  busy: boolean;
  onBuy: () => void;
  onEdit: () => void;
};

export function ItemRow({ item, isleEmoji, busy, onBuy, onEdit }: ItemRowProps) {
  const { t, i18n } = useTranslation();

  return (
    <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5 transition-colors">
      <button
        type="button"
        onClick={onEdit}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2 text-left transition-colors hover:bg-surface-2"
      >
        <ItemThumb photoUrl={item.product?.imageUrl ?? null} emoji={isleEmoji} />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold">{item.name}</span>
          <span className="block truncate text-xs text-muted">
            {formatQuantity(
              item.quantity.value,
              t(`items.units.${item.quantity.unit}`),
              i18n.language,
            )}
            {` · ${t('items.addedBy', { name: item.createdByName || t('members.unknown') })}`}
          </span>
        </span>
      </button>

      <button
        type="button"
        onClick={onBuy}
        disabled={busy}
        aria-label={t('items.buy', { name: item.name })}
        className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface-2 text-muted transition-all active:scale-90 hover:border-ink/20 hover:bg-surface hover:text-ink disabled:opacity-50"
      >
        <Check size={18} aria-hidden />
      </button>
    </div>
  );
}
