import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Fuse from 'fuse.js';
import { Plus, Trash2 } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../components/toast/toast-context';
import { formatCurrency } from '../lists/currency';
import type { Isle } from '../lists/types';
import { QuantityStepper } from '../items/QuantityStepper';
import { stepForUnit, unitFromReceipt } from '../items/quantity';
import { formatQuantity } from '../items/normalize';
import type { CatalogEntry, ProductInfo, Quantity, Unit } from '../items/types';
import { UNITS } from '../items/types';
import { manualReceiptLine, type ManualLine } from './manual';

type ManualPricingBuilderProps = {
  catalog: CatalogEntry[];
  isles: Isle[];
  currency: string;
  lines: ManualLine[];
  onChange: (lines: ManualLine[]) => void;
  onReview: () => void;
};

export function ManualPricingBuilder({
  catalog,
  isles,
  currency,
  lines,
  onChange,
  onReview,
}: ManualPricingBuilderProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [price, setPrice] = useState('');
  const [quantity, setQuantity] = useState<Quantity>({ value: 1, unit: 'unit' });
  const [isleId, setIsleId] = useState<string | null>(null);
  const [product, setProduct] = useState<ProductInfo | null>(null);
  const [showSuggestions, setShowSuggestions] = useState(false);

  const fuse = useMemo(
    () => new Fuse(catalog, { keys: ['name'], threshold: 0.4, ignoreLocation: true }),
    [catalog],
  );
  const suggestions = name.trim() ? fuse.search(name.trim(), { limit: 5 }) : [];

  const select = (entry: CatalogEntry) => {
    setName(entry.name);
    setBrand(entry.brand ?? entry.product?.brand ?? '');
    setQuantity(entry.lastQuantity);
    setIsleId(entry.lastIsleId);
    setProduct(entry.product);
    setShowSuggestions(false);
  };

  const add = () => {
    if (name.trim().length === 0) {
      toast.show(t('items.nameRequired'));
      return;
    }
    const lineTotal = Number(price);
    if (!Number.isFinite(lineTotal) || lineTotal <= 0) {
      toast.show(t('items.quantityInvalid'));
      return;
    }

    const line = manualReceiptLine({
      name,
      quantity,
      lineTotal,
      brand,
      product,
      isleId,
    });
    onChange([...lines, line]);
    setName('');
    setBrand('');
    setPrice('');
    setProduct(null);
    setQuantity({ value: 1, unit: quantity.unit });
    setShowSuggestions(false);
  };

  return (
    <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-5 shadow-sm">
      <h2 className="text-lg font-extrabold tracking-tight">{t('expenses.manualTitle')}</h2>
      <p className="mt-1 text-sm text-muted">{t('expenses.manualBody')}</p>

      <div className="mt-4 space-y-3">
        <div>
          <label htmlFor="manual-name" className="text-sm font-semibold">
            {t('items.nameLabel')}
          </label>
          <input
            id="manual-name"
            type="text"
            maxLength={120}
            value={name}
            onChange={(event) => {
              setName(event.target.value);
              setShowSuggestions(true);
              if (product && event.target.value !== product.name) setProduct(null);
            }}
            placeholder={t('expenses.manualNamePlaceholder')}
            className="mt-1 h-11 w-full rounded-2xl border border-line bg-surface px-4 text-sm outline-none focus:border-accent"
          />
          {suggestions.length > 0 && showSuggestions ? (
            <ul
              aria-label={t('items.suggestions')}
              className="mt-2 space-y-1 rounded-2xl border border-line bg-surface p-1.5"
            >
              {suggestions.map(({ item }) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => select(item)}
                    className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm transition-colors hover:bg-surface-2"
                  >
                    <span className="min-w-0 flex-1 truncate font-semibold">{item.name}</span>
                    {item.brand ? (
                      <span className="shrink-0 text-xs text-muted">{item.brand}</span>
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div>
          <label htmlFor="manual-brand" className="text-sm font-semibold">
            {t('items.brandLabel')}
          </label>
          <input
            id="manual-brand"
            type="text"
            maxLength={80}
            value={brand}
            onChange={(event) => setBrand(event.target.value)}
            className="mt-1 h-11 w-full rounded-2xl border border-line bg-surface px-4 text-sm outline-none focus:border-accent"
          />
        </div>

        <div>
          <span className="text-sm font-semibold">{t('items.quantityLabel')}</span>
          <div className="mt-1 flex items-center gap-2">
            <div className="min-w-0 flex-1">
              <QuantityStepper
                value={quantity.value}
                step={stepForUnit(quantity.unit)}
                onChange={(value) => setQuantity((current) => ({ ...current, value }))}
              />
            </div>
            <Select
              className="w-28 shrink-0"
              value={quantity.unit}
              ariaLabel={t('items.unitLabel')}
              menuPlacement="above"
              menuAlign="right"
              onChange={(unit) => setQuantity((current) => ({ ...current, unit: unit as Unit }))}
              options={UNITS.map((unit) => ({
                value: unit,
                label: t(`items.units.${unit}`),
              }))}
            />
          </div>
        </div>

        <div>
          <span className="text-sm font-semibold">{t('items.isleLabel')}</span>
          <Select
            className="mt-1"
            value={isleId ?? ''}
            ariaLabel={t('items.isleLabel')}
            menuPlacement="above"
            onChange={(value) => setIsleId(value || null)}
            options={[
              { value: '', label: t('items.unsorted') },
              ...isles.map((isle) => ({
                value: isle.id,
                label: isle.name,
                leading: isle.emoji,
              })),
            ]}
          />
        </div>

        <div>
          <label htmlFor="manual-price" className="text-sm font-semibold">
            {t('expenses.manualPrice')}
          </label>
          <input
            id="manual-price"
            type="number"
            step="0.01"
            min="0"
            inputMode="decimal"
            value={price}
            onChange={(event) => setPrice(event.target.value)}
            className="mt-1 h-11 w-full rounded-2xl border border-line bg-surface px-4 text-sm tabular-nums outline-none focus:border-accent"
          />
        </div>

        <div className="flex justify-end">
          <Button type="button" variant="secondary" onClick={add}>
            <Plus size={16} aria-hidden />
            {t('expenses.manualAdd')}
          </Button>
        </div>
      </div>

      <div className="mt-6 border-t border-line pt-4">
        <h3 className="text-sm font-bold">{t('expenses.manualItemsTitle')}</h3>
        {lines.length === 0 ? (
          <p className="mt-2 text-sm text-muted">{t('expenses.manualEmpty')}</p>
        ) : (
          <ul className="mt-2 divide-y divide-line">
            {lines.map((line, index) => {
              const isle = isles.find((candidate) => candidate.id === line.isleId);
              return (
                <li key={`${line.name}-${index}`} className="flex items-center gap-2 py-1.5">
                  <span className="shrink-0 text-sm" aria-hidden>
                    {isle?.emoji ?? '🛒'}
                  </span>
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">{line.name}</span>
                  <span className="shrink-0 text-xs text-muted">
                    {formatQuantity(
                      line.quantity,
                      t(`items.units.${unitFromReceipt(line.unit, 'unit')}`),
                      i18n.language,
                    )}
                  </span>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    inputMode="decimal"
                    value={line.lineTotal === 0 ? '' : line.lineTotal}
                    onChange={(event) => {
                      const lineTotal = Number(event.target.value);
                      onChange(
                        lines.map((candidate, position) =>
                          position === index
                            ? {
                                ...candidate,
                                lineTotal,
                                unitPrice: lineTotal / Math.max(candidate.quantity, 0.001),
                              }
                            : candidate,
                        ),
                      );
                    }}
                    aria-label={t('expenses.manualPriceFor', { name: line.name })}
                    placeholder={t('expenses.manualPricePlaceholder')}
                    className="h-10 w-24 shrink-0 rounded-xl border border-line bg-surface px-2 text-right text-sm tabular-nums outline-none focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={() => onChange(lines.filter((_, position) => position !== index))}
                    aria-label={t('expenses.manualRemove', { name: line.name })}
                    className="grid size-9 shrink-0 place-items-center rounded-xl text-tomato-strong hover:bg-surface-2"
                  >
                    <Trash2 size={15} aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        <div className="mt-4 flex items-center justify-between gap-3">
          <span className="text-sm font-semibold">
            {t('expenses.lineSum')}:{' '}
            {formatCurrency(
              lines.reduce((sum, line) => sum + line.lineTotal, 0),
              currency,
            )}
          </span>
          <Button type="button" disabled={lines.length === 0} onClick={onReview}>
            {t('expenses.manualReview')}
          </Button>
        </div>
      </div>
    </div>
  );
}
