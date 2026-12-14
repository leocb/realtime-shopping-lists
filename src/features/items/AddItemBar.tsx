import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Fuse from 'fuse.js';
import { Plus, ScanBarcode, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../components/toast/toast-context';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { deletePlaceAliasesForItem } from '../expenses/alias-service';
import { setSuppressedName } from '../lists/list-service';
import type { Isle } from '../lists/types';
import { lookupBarcodeRemote } from './barcode-service';
import { cachedProductForBarcode } from './catalog-lookup';
import { removeCatalogEntry } from './item-service';
import { LookupOverlay } from './LookupOverlay';
import { formatQuantity } from './normalize';
import type { CatalogEntry, ProductInfo } from './types';

type AddItemBarProps = {
  listId: string;
  catalog: CatalogEntry[];
  isles: Isle[];
  suppressedNames: string[];
  onOpen: (name: string, entry: CatalogEntry | null) => void;
  onScanned: (name: string, product: ProductInfo | null) => void;
};

export function AddItemBar({
  listId,
  catalog,
  isles,
  suppressedNames,
  onOpen,
  onScanned,
}: AddItemBarProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [confirming, setConfirming] = useState<CatalogEntry | null>(null);
  const [hiding, setHiding] = useState(false);
  const [ScannerComponent, setScannerComponent] = useState<
    (typeof import('./BarcodeScanner'))['BarcodeScanner'] | null
  >(null);

  const visibleCatalog = catalog.filter((entry) => !suppressedNames.includes(entry.normalizedName));
  const fuse = useMemo(
    () => new Fuse(visibleCatalog, { keys: ['name'], threshold: 0.4, ignoreLocation: true }),
    [visibleCatalog],
  );
  const results = query.trim() ? fuse.search(query.trim(), { limit: 6 }) : [];

  const open = (name: string, entry: CatalogEntry | null) => {
    const trimmed = name.trim();
    if (trimmed.length === 0) return;
    onOpen(trimmed, entry);
    setQuery('');
  };

  const openScanner = async () => {
    const component = (await import('./BarcodeScanner')).BarcodeScanner;
    setScannerComponent(() => component);
  };

  const handleDetected = async (barcode: string) => {
    setScannerComponent(null);
    const cached = cachedProductForBarcode(catalog, barcode);
    if (cached) {
      onScanned(cached.name, cached);
      setQuery('');
      return;
    }
    setLookingUp(true);
    try {
      const product = await lookupBarcodeRemote(barcode, i18n.language);
      if (product?.name) {
        onScanned(product.name, product);
      } else {
        onScanned(barcode, null);
        toast.show(t('scanner.notFound'));
      }
      setQuery('');
    } catch {
      toast.show(t('scanner.lookupFailed'));
    } finally {
      setLookingUp(false);
    }
  };

  const hideSuggestion = async (entry: CatalogEntry) => {
    setHiding(true);
    try {
      await removeCatalogEntry(entry.id);
      await Promise.all([
        setSuppressedName(listId, entry.normalizedName, true),
        deletePlaceAliasesForItem(listId, entry.id),
      ]);
      setConfirming(null);
    } catch {
      toast.show(t('items.hideSuggestionFailed'));
    } finally {
      setHiding(false);
    }
  };

  return (
    <div className="pwa-safe-bottom fixed inset-x-0 bottom-0 z-40 px-4 pt-3">
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 border-t border-line bg-surface/80 backdrop-blur-2xl"
      />
      <div className="relative mx-auto w-full max-w-3xl" inert={lookingUp}>
        {results.length > 0 ? (
          <ul
            aria-label={t('items.suggestions')}
            className="absolute bottom-full left-0 mb-2 w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-xl shadow-black/10 backdrop-blur-2xl"
          >
            {results.map(({ item }) => {
              const isle = isles.find((candidate) => candidate.id === item.lastIsleId);
              return (
                <li key={item.id} className="flex items-center">
                  <button
                    type="button"
                    onClick={() => open(item.name, item)}
                    className="flex min-w-0 flex-1 items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
                  >
                    <span className="text-lg" aria-hidden>
                      {isle?.emoji ?? '🛒'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{item.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {(item.brand ?? item.product?.brand)
                          ? `${item.brand ?? item.product?.brand} · `
                          : ''}
                        {formatQuantity(
                          item.lastQuantity.value,
                          t(`items.units.${item.lastQuantity.unit}`),
                          i18n.language,
                        )}
                        {isle ? ` · ${isle.name}` : ''}
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirming(item)}
                    aria-label={t('items.hideSuggestion', { name: item.name })}
                    className="mr-1 grid size-11 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-surface-2 hover:text-ink"
                  >
                    <X size={16} aria-hidden />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            open(query, null);
          }}
          className="flex items-center gap-2"
        >
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('items.addPlaceholder')}
            aria-label={t('items.addPlaceholder')}
            className="h-12 min-w-0 flex-1 rounded-2xl border border-line bg-surface px-4 text-sm outline-none transition-colors focus:border-accent"
          />
          <button
            type="button"
            onClick={() => void openScanner()}
            disabled={lookingUp}
            aria-label={t('scanner.title')}
            className="grid size-12 shrink-0 place-items-center rounded-2xl border border-line bg-surface text-muted transition-colors hover:bg-surface-2 hover:text-ink disabled:opacity-50"
          >
            <ScanBarcode size={20} aria-hidden />
          </button>
          <button
            type="submit"
            aria-label={t('items.add')}
            className="btn-primary grid size-12 shrink-0 place-items-center rounded-2xl text-on-accent transition-transform active:scale-90 hover:brightness-110"
          >
            <Plus size={22} aria-hidden />
          </button>
        </form>
      </div>

      {lookingUp ? <LookupOverlay /> : null}

      {confirming
        ? createPortal(
            <ConfirmDialog
              title={t('items.hideSuggestionTitle')}
              body={t('items.hideSuggestionBody')}
              confirmLabel={t('items.hideSuggestionConfirm')}
              cancelLabel={t('items.hideSuggestionKeep')}
              danger
              loading={hiding}
              onConfirm={() => void hideSuggestion(confirming)}
              onClose={() => setConfirming(null)}
            />,
            document.body,
          )
        : null}

      {ScannerComponent
        ? createPortal(
            <ScannerComponent
              onDetected={(code) => void handleDetected(code)}
              onClose={() => setScannerComponent(null)}
            />,
            document.body,
          )
        : null}
    </div>
  );
}
