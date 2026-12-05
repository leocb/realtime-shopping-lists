import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import Fuse from 'fuse.js';
import { LoaderCircle, Plus, ScanBarcode } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useToast } from '../../components/toast/toast-context';
import type { Place } from '../places/types';
import { lookupBarcodeRemote } from './barcode-service';
import { formatQuantity } from './normalize';
import type { CatalogEntry, ProductInfo } from './types';

type AddItemBarProps = {
  catalog: CatalogEntry[];
  place: Place | null;
  onOpen: (name: string, entry: CatalogEntry | null) => void;
  onScanned: (name: string, product: ProductInfo | null) => void;
};

export function AddItemBar({ catalog, place, onOpen, onScanned }: AddItemBarProps) {
  const { t, i18n } = useTranslation();
  const toast = useToast();
  const [query, setQuery] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [ScannerComponent, setScannerComponent] = useState<
    (typeof import('./BarcodeScanner'))['BarcodeScanner'] | null
  >(null);

  const fuse = useMemo(
    () => new Fuse(catalog, { keys: ['name'], threshold: 0.4, ignoreLocation: true }),
    [catalog],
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

  return (
    <div className="pwa-safe-bottom fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/80 px-4 pt-3 backdrop-blur-2xl">
      <div className="relative mx-auto w-full max-w-3xl">
        {results.length > 0 ? (
          <ul
            aria-label={t('items.suggestions')}
            className="absolute bottom-full left-0 mb-2 w-full overflow-hidden rounded-2xl border border-line bg-surface shadow-xl shadow-black/10 backdrop-blur-2xl"
          >
            {results.map(({ item }) => {
              const isle = place?.isles.find((candidate) => candidate.id === item.lastIsleId);
              return (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => open(item.name, item)}
                    className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
                  >
                    <span className="text-lg" aria-hidden>
                      {isle?.emoji ?? '🛒'}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-semibold">{item.name}</span>
                      <span className="block truncate text-xs text-muted">
                        {formatQuantity(
                          item.lastQuantity.value,
                          t(`items.units.${item.lastQuantity.unit}`),
                          i18n.language,
                        )}
                        {isle ? ` · ${isle.name}` : ''}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        ) : null}

        <form
          onSubmit={(event) => {
            event.preventDefault();
            open(query, results[0]?.item ?? null);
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
            {lookingUp ? (
              <LoaderCircle size={18} className="animate-spin" aria-hidden />
            ) : (
              <ScanBarcode size={20} aria-hidden />
            )}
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
