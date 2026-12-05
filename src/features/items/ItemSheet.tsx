import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { LoaderCircle, ScanBarcode, Trash2, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { errorMessageKey, toAppError, type AppErrorCode } from '../../lib/errors';
import type { Place } from '../places/types';
import { lookupBarcodeRemote } from './barcode-service';
import {
  UNITS,
  type Item,
  type ItemDraft,
  type ProductInfo,
  type Quantity,
  type Unit,
} from './types';

type ItemSheetProps = {
  place: Place | null;
  item?: Item | null;
  initialDraft?: ItemDraft;
  onClose: () => void;
  onSubmit: (draft: ItemDraft) => Promise<void>;
  onDelete?: (() => void) | undefined;
};

export function ItemSheet({
  place,
  item,
  initialDraft,
  onClose,
  onSubmit,
  onDelete,
}: ItemSheetProps) {
  const { t, i18n } = useTranslation();
  const [name, setName] = useState(item?.name ?? initialDraft?.name ?? '');
  const [isleId, setIsleId] = useState<string | null>(item?.isleId ?? initialDraft?.isleId ?? null);
  const [quantity, setQuantity] = useState<Quantity>(
    item?.quantity ?? initialDraft?.quantity ?? { value: 1, unit: 'unit' },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppErrorCode | null>(null);
  const [product, setProduct] = useState<ProductInfo | null>(
    item?.product ?? initialDraft?.product ?? null,
  );
  const [lookingUp, setLookingUp] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [ScannerComponent, setScannerComponent] = useState<
    (typeof import('./BarcodeScanner'))['BarcodeScanner'] | null
  >(null);

  const openScanner = async () => {
    const component = (await import('./BarcodeScanner')).BarcodeScanner;
    setScannerComponent(() => component);
  };

  const handleDetected = async (barcode: string) => {
    setScannerComponent(null);
    setNotice(null);
    setLookingUp(true);
    try {
      const nextProduct = await lookupBarcodeRemote(barcode, i18n.language);
      setProduct(nextProduct);
      if (nextProduct?.name) setName(nextProduct.name);
      if (!nextProduct) setNotice(t('scanner.notFound'));
    } catch (lookupError) {
      setNotice(
        toAppError(lookupError).code === 'missing_key'
          ? t('scanner.missingKey')
          : t('scanner.lookupFailed'),
      );
    } finally {
      setLookingUp(false);
    }
  };

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setError(null);

    if (name.trim().length === 0) {
      setError('name_required');
      return;
    }
    if (!Number.isFinite(quantity.value) || quantity.value <= 0) {
      setError('quantity_invalid');
      return;
    }

    setBusy(true);
    try {
      await onSubmit({ name: name.trim(), isleId, quantity, product });
    } catch (submitError) {
      setError(toAppError(submitError).code);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-sheet-title"
      className="fixed inset-0 z-50 grid place-items-end bg-black/40 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="w-full max-w-md rounded-t-[2rem] border border-line bg-surface p-5 shadow-2xl sm:rounded-[2rem] sm:p-6"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="item-sheet-title" className="text-xl font-extrabold tracking-tight">
            {item ? t('items.editTitle') : t('items.addTitle')}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={t('actions.close')}
            className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2"
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="mt-4 space-y-4">
          <div>
            <label htmlFor="item-name" className="text-sm font-semibold">
              {t('items.nameLabel')}
            </label>
            <div className="mt-1.5 flex gap-2">
              <input
                id="item-name"
                type="text"
                autoFocus
                maxLength={120}
                placeholder={t('items.namePlaceholder')}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface-2 px-4 text-sm outline-none transition-colors focus:border-accent"
              />
              <button
                type="button"
                onClick={() => void openScanner()}
                aria-label={t('scanner.title')}
                className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface-2 text-muted transition-colors hover:text-ink"
              >
                {lookingUp ? (
                  <LoaderCircle size={18} className="animate-spin" aria-hidden />
                ) : (
                  <ScanBarcode size={20} aria-hidden />
                )}
              </button>
            </div>
            {notice ? <p className="mt-1.5 text-xs text-muted">{notice}</p> : null}
          </div>

          {product ? (
            <div className="rounded-2xl border border-line bg-surface-2 p-3">
              <div className="flex items-center gap-3">
                {product.imageUrl ? (
                  <img
                    src={product.imageUrl}
                    alt=""
                    className="size-14 rounded-xl bg-surface object-contain"
                  />
                ) : null}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold">{product.name}</p>
                  <p className="truncate text-xs text-muted">
                    {[product.brand, product.quantityLabel].filter(Boolean).join(' · ')}
                  </p>
                </div>
                {product.nutriScore ? (
                  <span className="rounded-lg bg-surface px-2 py-1 text-xs font-bold uppercase">
                    {t('scanner.nutriScore')} {product.nutriScore}
                  </span>
                ) : null}
                {product.novaGroup ? (
                  <span className="rounded-lg bg-surface px-2 py-1 text-xs font-bold">
                    {t('scanner.nova')} {product.novaGroup}
                  </span>
                ) : null}
              </div>

              {product.allergens.length > 0 ? (
                <p className="mt-2 text-xs">
                  <span className="font-bold">{t('scanner.allergens')}: </span>
                  {product.allergens.join(', ')}
                </p>
              ) : null}

              {product.ingredients ? (
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer font-bold">{t('scanner.ingredients')}</summary>
                  <p className="mt-1 text-muted">{product.ingredients}</p>
                </details>
              ) : null}

              {product.nutrition ? (
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer font-bold">{t('scanner.nutrition')}</summary>
                  <ul className="mt-1 grid grid-cols-2 gap-1 text-muted">
                    {Object.entries(product.nutrition).map(([key, value]) => (
                      <li key={key}>
                        {t(`scanner.nutrients.${key}`)}: {value}
                      </li>
                    ))}
                  </ul>
                </details>
              ) : null}
            </div>
          ) : null}

          <div>
            <label htmlFor="item-isle" className="text-sm font-semibold">
              {t('items.isleLabel')}
            </label>
            <select
              id="item-isle"
              value={isleId ?? ''}
              onChange={(event) => setIsleId(event.target.value || null)}
              className="mt-1.5 h-12 w-full rounded-2xl border border-line bg-surface-2 px-3 text-sm font-semibold outline-none focus:border-accent"
            >
              <option value="">{t('items.unsorted')}</option>
              {(place?.isles ?? []).map((isle) => (
                <option key={isle.id} value={isle.id}>
                  {isle.emoji} {isle.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <span className="text-sm font-semibold">{t('items.quantityLabel')}</span>
            <div className="mt-1.5 flex gap-2">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={quantity.value}
                onChange={(event) =>
                  setQuantity((current) => ({ ...current, value: Number(event.target.value) }))
                }
                aria-label={t('items.quantityLabel')}
                className="h-12 w-28 rounded-2xl border border-line bg-surface-2 px-3 text-sm outline-none focus:border-accent"
              />
              <select
                value={quantity.unit}
                onChange={(event) =>
                  setQuantity((current) => ({ ...current, unit: event.target.value as Unit }))
                }
                aria-label={t('items.unitLabel')}
                className="h-12 flex-1 rounded-2xl border border-line bg-surface-2 px-3 text-sm font-semibold outline-none focus:border-accent"
              >
                {UNITS.map((unit) => (
                  <option key={unit} value={unit}>
                    {t(`items.units.${unit}`)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato"
          >
            {error === 'name_required'
              ? t('items.nameRequired')
              : error === 'quantity_invalid'
                ? t('items.quantityInvalid')
                : t(errorMessageKey(error))}
          </p>
        ) : null}

        <div className="mt-6 flex flex-wrap items-center gap-2">
          <Button type="submit" loading={busy}>
            {item ? t('items.save') : t('items.add')}
          </Button>
          <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
            {t('actions.cancel')}
          </Button>
          {item && onDelete ? (
            <Button type="button" variant="ghost" className="text-tomato" onClick={onDelete}>
              <Trash2 size={16} aria-hidden />
              {t('items.delete')}
            </Button>
          ) : null}
        </div>
      </form>

      {ScannerComponent ? (
        <ScannerComponent
          onDetected={(code) => void handleDetected(code)}
          onClose={() => setScannerComponent(null)}
        />
      ) : null}
    </div>
  );
}
