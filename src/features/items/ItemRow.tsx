import { Check, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { formatQuantity } from './normalize';
import type { Item } from './types';

type ItemRowProps = {
  item: Item;
  busy: boolean;
  onBuy: () => void;
  onEdit: () => void;
  onDelete: () => void;
};

export function ItemRow({ item, busy, onBuy, onEdit, onDelete }: ItemRowProps) {
  const { t, i18n } = useTranslation();
  const brand = item.brand ?? item.product?.brand ?? null;

  return (
    <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-1.5 transition-colors">
      <button
        type="button"
        onClick={onEdit}
        className="flex min-w-0 flex-1 flex-col gap-0.5 rounded-xl px-3 py-2 text-left transition-colors hover:bg-surface-2"
      >
        <span className="block truncate text-sm font-bold">{item.name}</span>
        <span className="block truncate text-xs text-muted">
          {brand ? `${brand} · ` : ''}
          {formatQuantity(
            item.quantity.value,
            t(`items.units.${item.quantity.unit}`),
            i18n.language,
          )}
        </span>
      </button>

      <button
        type="button"
        onClick={onDelete}
        aria-label={t('items.delete')}
        className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-all active:scale-90 hover:border-tomato/30 hover:bg-tomato/10 hover:text-tomato-strong"
      >
        <Trash2 size={17} aria-hidden />
      </button>

      <button
        type="button"
        onClick={onBuy}
        disabled={busy}
        aria-label={t('items.buy', { name: item.name })}
        className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-all active:scale-90 hover:border-ink/20 hover:bg-surface-2 hover:text-ink disabled:opacity-50"
      >
        <Check size={18} aria-hidden />
      </button>
    </div>
  );
}
