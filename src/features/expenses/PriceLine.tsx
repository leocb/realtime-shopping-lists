import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowDownRight, ArrowUpRight, History, Minus } from 'lucide-react';
import { formatCurrency } from '../lists/currency';
import { formatQuantity } from '../items/normalize';
import { unitFromReceipt } from '../items/quantity';
import type { ExpenseLine } from './types';
import { unitPriceDisplay } from './line-price';
import { previousPrice, priceDelta, type ItemPriceHistory, type PricePoint } from './price-history';

type PriceLineProps = {
  line: ExpenseLine;
  point: PricePoint;
  history: ItemPriceHistory | undefined;
  currency: string;
  emoji: string;
};

export function PriceLine({ line, point, history, currency, emoji }: PriceLineProps) {
  const { t, i18n } = useTranslation();
  const [open, setOpen] = useState(false);
  const previous = previousPrice(history, point);
  const delta = previous ? priceDelta(point.unitPrice, previous.unitPrice) : null;
  const dateFormatter = new Intl.DateTimeFormat(i18n.language, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  const signedCurrency = new Intl.NumberFormat(i18n.language, {
    style: 'currency',
    currency,
    signDisplay: 'always',
  });
  const percent = new Intl.NumberFormat(i18n.language, {
    style: 'percent',
    maximumFractionDigits: 0,
  });
  const unit = unitFromReceipt(line.unit, 'unit');
  const quantity = formatQuantity(line.quantity, t(`items.units.${unit}`), i18n.language);
  const unitPrice = unitPriceDisplay(line);

  const deltaLabel = delta
    ? delta.amount === 0
      ? t('expenses.priceSame')
      : t(delta.amount > 0 ? 'expenses.priceUp' : 'expenses.priceDown', {
          amount: signedCurrency.format(delta.amount),
          percent: percent.format(Math.abs(delta.ratio)),
        })
    : null;

  const deltaTone =
    (delta?.amount ?? 0) > 0
      ? 'text-tomato-strong'
      : (delta?.amount ?? 0) < 0
        ? 'text-accent-strong'
        : 'text-muted';

  const unitPriceLabel = unitPrice
    ? t('expenses.perUnit', {
        price: formatCurrency(unitPrice.price, currency),
        unit: t(`items.units.${unitPrice.unit}`),
      })
    : null;

  const historyButton =
    history && history.points.length > 1 ? (
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-expanded={open}
        aria-label={t('expenses.priceHistoryFor', { name: line.name })}
        className="grid size-8 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-ink"
      >
        <History size={14} aria-hidden />
      </button>
    ) : null;

  const deltaBadge = deltaLabel ? (
    <span className={`flex items-center gap-0.5 text-[0.65rem] font-semibold ${deltaTone}`}>
      {(delta?.amount ?? 0) > 0 ? (
        <ArrowUpRight size={12} aria-hidden />
      ) : (delta?.amount ?? 0) < 0 ? (
        <ArrowDownRight size={12} aria-hidden />
      ) : (
        <Minus size={12} aria-hidden />
      )}
      {deltaLabel}
    </span>
  ) : null;

  return (
    <li className="py-2">
      <div className="flex flex-col gap-1 sm:hidden">
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-sm" aria-hidden>
            {emoji}
          </span>
          <span className="min-w-0 flex-1 truncate font-semibold">{line.name}</span>
          {historyButton}
        </div>
        <div className="flex items-center gap-2">
          <span className="min-w-0 flex-1 truncate text-xs text-muted">{quantity}</span>
          {unitPriceLabel ? (
            <span className="shrink-0 text-xs text-muted">{unitPriceLabel}</span>
          ) : null}
          <span className="shrink-0 font-semibold">{formatCurrency(line.lineTotal, currency)}</span>
        </div>
        {deltaBadge}
      </div>

      <div className="hidden sm:grid sm:grid-cols-[auto_minmax(0,1fr)_6rem_8rem_auto_auto] sm:items-center sm:gap-3">
        <span className="shrink-0 text-sm" aria-hidden>
          {emoji}
        </span>
        <span className="min-w-0">
          <span className="block truncate font-semibold">{line.name}</span>
          {deltaBadge}
        </span>
        <span className="text-right text-xs text-muted">{quantity}</span>
        <span className="text-right text-xs text-muted">{unitPriceLabel ?? ''}</span>
        <span className="text-right font-semibold">{formatCurrency(line.lineTotal, currency)}</span>
        {historyButton ?? <span />}
      </div>

      {open && history ? (
        <ol className="mt-2 space-y-1 rounded-xl bg-surface-2/60 px-3 py-2 text-xs">
          {history.points.map((entry) => (
            <li
              key={`${entry.reportId}-${entry.lineIndex}`}
              className="flex items-center justify-between gap-2"
            >
              <span className="text-muted">
                {entry.sessionStart > 0
                  ? dateFormatter.format(new Date(entry.sessionStart))
                  : t('expenses.priceUnknownDate')}
              </span>
              <span className="font-semibold">
                {formatCurrency(entry.unitPrice, entry.currency)}
              </span>
            </li>
          ))}
        </ol>
      ) : null}
    </li>
  );
}
