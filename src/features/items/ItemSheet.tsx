import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { ScanBarcode, Trash2, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { UnsavedChangesDialog } from '../../components/ui/UnsavedChangesDialog';
import { useToast } from '../../components/toast/toast-context';
import { errorMessageKey, toAppError, type AppErrorCode } from '../../lib/errors';
import type { Isle } from '../lists/types';
import { BarcodeRow } from './BarcodeRow';
import { lookupBarcodeRemote } from './barcode-service';
import { cachedProductForBarcode } from './catalog-lookup';
import { LookupOverlay } from './LookupOverlay';
import { ProductCard } from './ProductCard';
import { QuantityStepper } from './QuantityStepper';
import { stepForUnit } from './quantity';
import {
  UNITS,
  type CatalogEntry,
  type Item,
  type ItemDraft,
  type ProductInfo,
  type Quantity,
  type Unit,
} from './types';

type ItemSheetProps = {
  isles: Isle[];
  catalog: CatalogEntry[];
  item?: Item | null;
  initialDraft?: ItemDraft;
  title?: string;
  submitLabel?: string;
  onClose: () => void;
  onSubmit: (draft: ItemDraft) => Promise<void>;
  onDelete?: (() => void) | undefined;
};

export function ItemSheet({
  isles,
  catalog,
  item,
  initialDraft,
  title,
  submitLabel,
  onClose,
  onSubmit,
  onDelete,
}: ItemSheetProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const initialName = item?.name ?? initialDraft?.name ?? '';
  const initialBrand =
    item?.brand ??
    initialDraft?.brand ??
    item?.product?.brand ??
    initialDraft?.product?.brand ??
    '';
  const initialIsleId = item?.isleId ?? initialDraft?.isleId ?? null;
  const initialQuantity = item?.quantity ?? initialDraft?.quantity ?? { value: 1, unit: 'unit' };
  const [name, setName] = useState(initialName);
  const [brand, setBrand] = useState(initialBrand);
  const [isleId, setIsleId] = useState<string | null>(initialIsleId);
  const [quantity, setQuantity] = useState<Quantity>(initialQuantity);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<AppErrorCode | null>(null);
  const [product, setProduct] = useState<ProductInfo | null>(
    item?.product ?? initialDraft?.product ?? null,
  );
  const [lookingUp, setLookingUp] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);
  const [ScannerComponent, setScannerComponent] = useState<
    (typeof import('./BarcodeScanner'))['BarcodeScanner'] | null
  >(null);

  const dirty =
    name.trim() !== initialName.trim() ||
    brand.trim() !== initialBrand.trim() ||
    isleId !== initialIsleId ||
    quantity.value !== initialQuantity.value ||
    quantity.unit !== initialQuantity.unit;

  const requestClose = useCallback(() => {
    if (dirty) setConfirmCloseOpen(true);
    else onClose();
  }, [dirty, onClose]);

  useEffect(() => {
    const handlePop = () => requestClose();
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, [requestClose]);

  const openScanner = async () => {
    const component = (await import('./BarcodeScanner')).BarcodeScanner;
    setScannerComponent(() => component);
  };

  const handleDetected = async (barcode: string) => {
    setScannerComponent(null);
    setNotice(null);
    const cached = cachedProductForBarcode(catalog, barcode);
    if (cached) {
      setProduct(cached);
      if (cached.name) setName(cached.name);
      if (cached.brand) setBrand(cached.brand);
      return;
    }
    setLookingUp(true);
    try {
      const nextProduct = await lookupBarcodeRemote(barcode, i18n.language);
      setProduct(nextProduct);
      if (nextProduct?.name) setName(nextProduct.name);
      if (nextProduct?.brand) setBrand(nextProduct.brand);
      if (!nextProduct) setNotice(t('scanner.notFound'));
    } catch {
      setNotice(t('scanner.lookupFailed'));
    } finally {
      setLookingUp(false);
    }
  };

  const refreshProduct = async () => {
    const barcode = product?.barcode;
    if (!barcode) return;
    setRefreshing(true);
    try {
      const next = await lookupBarcodeRemote(barcode, i18n.language);
      if (!next) {
        toast.show(t('scanner.productNotFound'));
        return;
      }
      setProduct(next);
      toast.show(t('scanner.productRefreshed'));
    } catch {
      toast.show(t('scanner.lookupFailed'));
    } finally {
      setRefreshing(false);
    }
  };

  const commit = async () => {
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
      await onSubmit({
        name: name.trim(),
        isleId,
        quantity,
        brand: brand.trim() || null,
        product,
      });
    } catch (submitError) {
      setError(toAppError(submitError).code);
    } finally {
      setBusy(false);
    }
  };

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    void commit();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-sheet-title"
      className="modal-backdrop fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-3 sm:items-center sm:p-4"
    >
      <form
        onSubmit={(event) => void handleSubmit(event)}
        inert={lookingUp}
        className="mt-[max(0.5rem,env(safe-area-inset-top))] max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-[1.5rem] border border-line bg-surface p-4 shadow-2xl shadow-black/20 sm:my-auto sm:p-5"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="item-sheet-title" className="text-lg font-extrabold tracking-tight">
            {title ?? (item ? t('items.editTitle') : t('items.addTitle'))}
          </h2>
          <button
            type="button"
            onClick={requestClose}
            aria-label={t('actions.close')}
            className="grid size-9 place-items-center rounded-xl text-muted hover:bg-surface-2"
          >
            <X size={18} aria-hidden />
          </button>
        </div>

        <div className="mt-3 space-y-3">
          <div>
            <label htmlFor="item-name" className="text-sm font-semibold">
              {t('items.nameLabel')}
            </label>
            <div className="mt-1 flex gap-2">
              <input
                id="item-name"
                type="text"
                autoFocus
                maxLength={120}
                placeholder={t('items.namePlaceholder')}
                value={name}
                onChange={(event) => setName(event.target.value)}
                className="h-11 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-4 text-sm outline-none transition-colors focus:border-accent"
              />
              <button
                type="button"
                onClick={() => void openScanner()}
                aria-label={t('scanner.title')}
                className="grid size-11 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-ink"
              >
                <ScanBarcode size={19} aria-hidden />
              </button>
            </div>
            {notice ? <p className="mt-1 text-xs text-muted">{notice}</p> : null}
          </div>

          <div>
            <label htmlFor="item-brand" className="text-sm font-semibold">
              {t('items.brandLabel')}
            </label>
            <input
              id="item-brand"
              type="text"
              maxLength={80}
              placeholder={t('items.brandPlaceholder')}
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
              className="mt-1 h-11 w-full rounded-2xl border border-line bg-surface px-4 text-sm outline-none transition-colors focus:border-accent"
            />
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

          {product?.barcode ? (
            <BarcodeRow
              label={t('items.barcode')}
              barcode={product.barcode}
              refreshLabel={t('scanner.refreshProduct')}
              refreshing={refreshing}
              disabled={lookingUp || busy}
              onRefresh={() => void refreshProduct()}
            />
          ) : null}

          {product ? <ProductCard product={product} /> : null}
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-2xl bg-tomato/10 px-4 py-2.5 text-sm font-semibold text-tomato-strong"
          >
            {error === 'name_required'
              ? t('items.nameRequired')
              : error === 'quantity_invalid'
                ? t('items.quantityInvalid')
                : t(errorMessageKey(error))}
          </p>
        ) : null}

        <div className="mt-4 flex items-center gap-2">
          {item && onDelete ? (
            <Button type="button" variant="ghost" className="text-tomato-strong" onClick={onDelete}>
              <Trash2 size={16} aria-hidden />
              {t('items.delete')}
            </Button>
          ) : null}
          <div className="ml-auto flex items-center gap-2">
            <Button type="button" variant="secondary" onClick={requestClose} disabled={busy}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" loading={busy}>
              {submitLabel ?? (item ? t('items.save') : t('items.add'))}
            </Button>
          </div>
        </div>
      </form>

      {lookingUp ? <LookupOverlay /> : null}

      {confirmCloseOpen ? (
        <UnsavedChangesDialog
          busy={busy}
          onSave={() => void commit()}
          onDiscard={onClose}
          onCancel={() => setConfirmCloseOpen(false)}
        />
      ) : null}

      {ScannerComponent ? (
        <ScannerComponent
          onDetected={(code) => void handleDetected(code)}
          onClose={() => setScannerComponent(null)}
        />
      ) : null}
    </div>
  );
}
