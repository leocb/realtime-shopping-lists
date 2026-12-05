import { useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { LoaderCircle, ScanBarcode, Trash2, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { errorMessageKey, toAppError, type AppErrorCode } from '../../lib/errors';
import type { Place } from '../places/types';
import { lookupBarcodeRemote } from './barcode-service';
import { ProductCard } from './ProductCard';
import { QuantityStepper } from './QuantityStepper';
import { stepForUnit } from './quantity';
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

  const isles = place?.isles ?? [];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-sheet-title"
      className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-black/35 p-4 backdrop-blur-md"
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-[1.5rem] border border-line bg-surface p-5 shadow-2xl shadow-black/20 sm:p-6"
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

        <div className="mt-4 space-y-5">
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
                className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-4 text-sm outline-none transition-colors focus:border-accent"
              />
              <button
                type="button"
                onClick={() => void openScanner()}
                aria-label={t('scanner.title')}
                className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-ink"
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

          {product ? <ProductCard product={product} /> : null}

          <div>
            <span className="text-sm font-semibold">{t('items.isleLabel')}</span>
            <Select
              className="mt-1.5"
              value={isleId ?? ''}
              ariaLabel={t('items.isleLabel')}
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
            <span className="text-sm font-semibold">{t('items.quantityLabel')}</span>
            <div className="mt-1.5 flex items-center gap-2">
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
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-4 rounded-2xl bg-tomato/10 px-4 py-3 text-sm font-semibold text-tomato-strong"
          >
            {error === 'name_required'
              ? t('items.nameRequired')
              : error === 'quantity_invalid'
                ? t('items.quantityInvalid')
                : t(errorMessageKey(error))}
          </p>
        ) : null}

        <div className="mt-6 flex items-center gap-2">
          {item && onDelete ? (
            <Button type="button" variant="ghost" className="text-tomato-strong" onClick={onDelete}>
              <Trash2 size={16} aria-hidden />
              {t('items.delete')}
            </Button>
          ) : null}
          <div className="ml-auto flex items-center gap-2">
            <Button type="button" variant="secondary" onClick={onClose} disabled={busy}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" loading={busy}>
              {item ? t('items.save') : t('items.add')}
            </Button>
          </div>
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
