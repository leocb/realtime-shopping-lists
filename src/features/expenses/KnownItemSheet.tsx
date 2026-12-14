import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Barcode, RefreshCw, Trash2, Unlink, X } from 'lucide-react';
import { Button } from '../../components/ui/Button';
import { Select } from '../../components/ui/Select';
import { UnsavedChangesDialog } from '../../components/ui/UnsavedChangesDialog';
import { useToast } from '../../components/toast/toast-context';
import type { Isle } from '../lists/types';
import { ProductCard } from '../items/ProductCard';
import type { CatalogEntry, ProductInfo } from '../items/types';
import type { PlaceAlias } from './types';

type Association = {
  alias: PlaceAlias;
  placeName: string;
};

type KnownItemSheetProps = {
  entry: CatalogEntry;
  isles: Isle[];
  associations: Association[];
  onClose: () => void;
  onSave: (draft: { name: string; brand: string | null; isleId: string | null }) => Promise<void>;
  onUnlink: (aliasId: string) => Promise<void>;
  onDissociateBarcode: () => Promise<void>;
  onRefresh: () => Promise<ProductInfo | null>;
  onDelete: () => void;
};

export function KnownItemSheet({
  entry,
  isles,
  associations,
  onClose,
  onSave,
  onUnlink,
  onDissociateBarcode,
  onRefresh,
  onDelete,
}: KnownItemSheetProps) {
  const { t } = useTranslation();
  const toast = useToast();
  const [name, setName] = useState(entry.name);
  const [brand, setBrand] = useState(entry.brand ?? '');
  const [isleId, setIsleId] = useState(entry.lastIsleId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [product, setProduct] = useState(entry.product);
  const [refreshing, setRefreshing] = useState(false);
  const [confirmCloseOpen, setConfirmCloseOpen] = useState(false);

  const dirty =
    name.trim() !== entry.name.trim() ||
    brand.trim() !== (entry.brand ?? '').trim() ||
    isleId !== entry.lastIsleId;

  const requestClose = useCallback(() => {
    if (dirty) setConfirmCloseOpen(true);
    else onClose();
  }, [dirty, onClose]);

  useEffect(() => {
    const handlePop = () => requestClose();
    window.addEventListener('popstate', handlePop);
    return () => window.removeEventListener('popstate', handlePop);
  }, [requestClose]);

  const commit = async () => {
    if (name.trim().length === 0) {
      setError(t('items.nameRequired'));
      return;
    }
    setError(null);
    setBusy(true);
    try {
      await onSave({ name: name.trim(), brand: brand.trim() || null, isleId });
      toast.show(t('items.updated'));
      onClose();
    } catch {
      setError(t('items.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    void commit();
  };

  const unlink = async (aliasId: string) => {
    setBusy(true);
    try {
      await onUnlink(aliasId);
      toast.show(t('expenses.associationRemoved'));
    } catch {
      setError(t('expenses.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const dissociate = async () => {
    setBusy(true);
    try {
      await onDissociateBarcode();
      toast.show(t('expenses.barcodeDissociated'));
      onClose();
    } catch {
      setError(t('expenses.saveFailed'));
    } finally {
      setBusy(false);
    }
  };

  const refresh = async () => {
    setError(null);
    setRefreshing(true);
    try {
      const next = await onRefresh();
      if (!next) {
        toast.show(t('expenses.productNotFound'));
        return;
      }
      setProduct(next);
      if (!entry.brand && !brand.trim() && next.brand) setBrand(next.brand);
      toast.show(t('expenses.productRefreshed'));
    } catch {
      setError(t('scanner.lookupFailed'));
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="known-item-title"
      className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/35 p-3 backdrop-blur-md sm:items-center sm:p-4"
    >
      <form
        onSubmit={(event) => submit(event)}
        className="mt-[max(0.5rem,env(safe-area-inset-top))] max-h-[calc(100dvh-1.5rem)] w-full max-w-2xl overflow-y-auto rounded-[1.5rem] border border-line bg-surface p-4 shadow-2xl shadow-black/20 sm:my-auto sm:p-5"
      >
        <div className="flex items-start justify-between gap-4">
          <h2 id="known-item-title" className="text-lg font-extrabold tracking-tight">
            {t('expenses.knownItemEdit')}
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
            <label htmlFor="known-item-name" className="text-sm font-semibold">
              {t('items.nameLabel')}
            </label>
            <input
              id="known-item-name"
              type="text"
              autoFocus
              maxLength={120}
              value={name}
              onChange={(event) => setName(event.target.value)}
              className="mt-1 h-11 w-full rounded-2xl border border-line bg-surface px-4 text-sm outline-none focus:border-accent"
            />
          </div>

          <div>
            <label htmlFor="known-item-brand" className="text-sm font-semibold">
              {t('items.brandLabel')}
            </label>
            <input
              id="known-item-brand"
              type="text"
              maxLength={80}
              value={brand}
              onChange={(event) => setBrand(event.target.value)}
              className="mt-1 h-11 w-full rounded-2xl border border-line bg-surface px-4 text-sm outline-none focus:border-accent"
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

          <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface-2 px-3 py-2">
            <Barcode size={18} className="shrink-0 text-muted" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="text-[0.65rem] font-bold uppercase tracking-wide text-muted">
                {t('expenses.knownItemBarcode')}
              </p>
              <p className="truncate text-sm font-semibold">
                {entry.barcode ?? t('expenses.knownItemNoBarcode')}
              </p>
            </div>
            {entry.barcode ? (
              <div className="flex shrink-0 items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 px-2 text-xs"
                  loading={refreshing}
                  disabled={busy}
                  onClick={() => void refresh()}
                >
                  <RefreshCw size={14} aria-hidden />
                  {t('expenses.refreshProduct')}
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  className="min-h-11 px-2 text-xs text-tomato-strong"
                  disabled={busy || refreshing}
                  onClick={() => void dissociate()}
                >
                  <Unlink size={14} aria-hidden />
                  {t('expenses.dissociateBarcode')}
                </Button>
              </div>
            ) : null}
          </div>

          {product ? <ProductCard product={product} /> : null}

          <div>
            <p className="text-sm font-semibold">{t('expenses.knownItemAssociations')}</p>
            {associations.length === 0 ? (
              <p className="mt-1 text-xs text-muted">{t('expenses.knownItemNoAssociations')}</p>
            ) : (
              <ul className="mt-1 space-y-1">
                {associations.map(({ alias, placeName }) => (
                  <li
                    key={alias.id}
                    className="flex items-center gap-2 rounded-xl border border-line px-3 py-1.5"
                  >
                    <span className="min-w-0 flex-1 truncate text-sm">
                      <span className="font-semibold">{placeName}</span>
                      <span className="text-muted"> · {alias.receiptName}</span>
                    </span>
                    <button
                      type="button"
                      onClick={() => void unlink(alias.id)}
                      disabled={busy}
                      aria-label={t('expenses.unlinkAssociation', { name: alias.receiptName })}
                      className="grid size-9 shrink-0 place-items-center rounded-xl text-tomato-strong transition-colors hover:bg-tomato/10 disabled:opacity-40"
                    >
                      <Trash2 size={15} aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>

        {error ? (
          <p
            role="alert"
            className="mt-3 rounded-2xl bg-tomato/10 px-4 py-2.5 text-sm font-semibold text-tomato-strong"
          >
            {error}
          </p>
        ) : null}

        <div className="mt-4 flex items-center gap-2">
          <Button type="button" variant="ghost" className="text-tomato-strong" onClick={onDelete}>
            <Trash2 size={16} aria-hidden />
            {t('expenses.deleteKnownItem')}
          </Button>
          <div className="ml-auto flex items-center gap-2">
            <Button type="button" variant="secondary" onClick={requestClose} disabled={busy}>
              {t('actions.cancel')}
            </Button>
            <Button type="submit" loading={busy}>
              {t('items.save')}
            </Button>
          </div>
        </div>
      </form>

      {confirmCloseOpen ? (
        <UnsavedChangesDialog
          busy={busy}
          onSave={() => void commit()}
          onDiscard={onClose}
          onCancel={() => setConfirmCloseOpen(false)}
        />
      ) : null}
    </div>
  );
}
