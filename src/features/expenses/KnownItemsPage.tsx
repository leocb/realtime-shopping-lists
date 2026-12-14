import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import Fuse from 'fuse.js';
import { ArrowLeft, Search, Tags } from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Select } from '../../components/ui/Select';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { fetchListCard } from '../lists/list-service';
import type { ListCard } from '../lists/types';
import { useListCatalog } from '../items/use-list-items';
import {
  dissociateCatalogBarcode,
  refreshCatalogProduct,
  removeCatalogEntry,
  updateCatalogEntry,
} from '../items/item-service';
import type { CatalogEntry } from '../items/types';
import { deletePlaceAlias, deletePlaceAliasesForItem } from './alias-service';
import { setSuppressedName } from '../lists/list-service';
import { KnownItemSheet } from './KnownItemSheet';
import { useListAliases } from './use-list-aliases';

export function KnownItemsPage() {
  const { t, i18n } = useTranslation();
  const { user } = useAuth();
  const { listId } = useParams();
  const toast = useToast();

  const [card, setCard] = useState<ListCard | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<CatalogEntry | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<CatalogEntry | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState('');
  const [sortBy, setSortBy] = useState<'name' | 'lastBought' | 'brand' | 'isle'>('name');
  const catalog = useListCatalog(listId ?? '');
  const aliases = useListAliases(listId ?? '');
  const isles = useMemo(() => card?.list.isles ?? [], [card]);
  const places = useMemo(() => card?.places ?? [], [card]);

  const searchable = useMemo(
    () =>
      catalog.map((entry) => {
        const associations = aliases
          .filter((alias) => alias.itemId === entry.id)
          .map((alias) => ({
            alias,
            placeName: places.find((place) => place.id === alias.placeId)?.name ?? '',
          }));
        const isleIndex = isles.findIndex((isle) => isle.id === entry.lastIsleId);
        return {
          entry,
          associations,
          receiptNames: associations.map((association) => association.alias.receiptName),
          placeNames: associations.map((association) => association.placeName),
          isleName: isleIndex >= 0 ? (isles[isleIndex]?.name ?? '') : '',
          isleIndex,
        };
      }),
    [aliases, catalog, isles, places],
  );

  const filtered = useMemo(() => {
    let rows = searchable;
    if (query.trim()) {
      const fuse = new Fuse(searchable, {
        keys: ['entry.name', 'entry.brand', 'entry.barcode', 'receiptNames', 'placeNames'],
        threshold: 0.35,
        ignoreLocation: true,
      });
      rows = fuse.search(query.trim()).map((result) => result.item);
    }

    return [...rows].sort((left, right) => {
      if (sortBy === 'lastBought') {
        const leftUsed = left.entry.lastUsedAt?.toMillis() ?? 0;
        const rightUsed = right.entry.lastUsedAt?.toMillis() ?? 0;
        return rightUsed - leftUsed || left.entry.name.localeCompare(right.entry.name);
      }
      if (sortBy === 'brand') {
        return (
          (left.entry.brand ?? '').localeCompare(right.entry.brand ?? '') ||
          left.entry.name.localeCompare(right.entry.name)
        );
      }
      if (sortBy === 'isle') {
        const leftIndex = left.isleIndex < 0 ? isles.length : left.isleIndex;
        const rightIndex = right.isleIndex < 0 ? isles.length : right.isleIndex;
        return leftIndex - rightIndex || left.entry.name.localeCompare(right.entry.name);
      }
      return left.entry.name.localeCompare(right.entry.name);
    });
  }, [isles.length, query, searchable, sortBy]);

  useEffect(() => {
    if (!user || !listId) return;
    let cancelled = false;
    void fetchListCard(user.uid, listId)
      .then((nextCard) => {
        if (!cancelled) {
          setCard(nextCard);
          setLoading(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [user, listId]);

  if (!user) return null;
  if (loading) return <FullPageLoader />;

  if (!card) {
    return (
      <section className="flex flex-1 flex-col items-center justify-center gap-4 py-16 text-center">
        <p className="text-xl font-bold">{t('lists.notFoundTitle')}</p>
        <Link to="/" className="text-sm font-semibold text-accent-strong">
          {t('lists.backHome')}
        </Link>
      </section>
    );
  }

  const save = async (
    entry: CatalogEntry,
    draft: { name: string; brand: string | null; isleId: string | null },
  ) => {
    await updateCatalogEntry(entry.id, draft);
  };

  const unlink = async (aliasId: string) => {
    await deletePlaceAlias(aliasId);
  };

  const dissociate = async (entry: CatalogEntry) => {
    await dissociateCatalogBarcode(entry);
  };

  const refresh = async (entry: CatalogEntry) => refreshCatalogProduct(entry, i18n.language);

  const remove = async () => {
    if (!deleteTarget || !listId) return;
    setBusy(true);
    try {
      await Promise.all([
        removeCatalogEntry(deleteTarget.id),
        deletePlaceAliasesForItem(listId, deleteTarget.id),
        setSuppressedName(listId, deleteTarget.normalizedName, true),
      ]);
      toast.show(t('expenses.knownItemDeleted'));
      setDeleteTarget(null);
      setEditing(null);
    } catch {
      toast.show(t('items.deleteFailed'));
    } finally {
      setBusy(false);
    }
  };

  const associationsFor = (entry: CatalogEntry) =>
    aliases
      .filter((alias) => alias.itemId === entry.id)
      .map((alias) => ({
        alias,
        placeName: places.find((place) => place.id === alias.placeId)?.name ?? t('places.unknown'),
      }));

  return (
    <section className="mx-auto w-full max-w-3xl py-8">
      <Link
        to={`/lists/${card.list.id}`}
        className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-muted hover:text-ink"
      >
        <ArrowLeft size={16} aria-hidden />
        {t('expenses.back')}
      </Link>

      <h1 className="mt-3 flex items-center gap-2 text-2xl font-extrabold tracking-tight sm:text-3xl">
        <Tags size={22} aria-hidden />
        {t('expenses.knownItems')}
      </h1>

      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label className="relative min-w-0 flex-1">
          <Search
            size={16}
            aria-hidden
            className="pointer-events-none absolute left-3 top-1/2 z-10 -translate-y-1/2 text-muted"
          />
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={t('expenses.searchKnownItems')}
            aria-label={t('expenses.searchKnownItems')}
            className="h-11 w-full rounded-2xl border border-line bg-surface px-3 pl-10 text-sm outline-none transition-colors focus:border-accent"
          />
        </label>
        <div className="w-40 shrink-0">
          <Select
            value={sortBy}
            ariaLabel={t('expenses.sortBy')}
            onChange={(value) => setSortBy(value as 'name' | 'lastBought' | 'brand' | 'isle')}
            options={[
              { value: 'name', label: t('expenses.sortName') },
              { value: 'lastBought', label: t('expenses.sortLastBought') },
              { value: 'brand', label: t('expenses.sortBrand') },
              { value: 'isle', label: t('expenses.sortIsle') },
            ]}
          />
        </div>
      </div>

      {catalog.length === 0 ? (
        <div className="mt-6 rounded-[var(--radius-card)] border border-line bg-surface p-10 text-center shadow-sm">
          <Tags size={36} className="mx-auto text-accent" aria-hidden />
          <p className="mt-4 text-lg font-bold">{t('expenses.knownItemsEmpty')}</p>
          <p className="mt-2 text-sm text-muted">{t('expenses.knownItemsEmptyBody')}</p>
        </div>
      ) : filtered.length === 0 ? (
        <p className="mt-6 text-sm text-muted">{t('expenses.knownItemsNoResults')}</p>
      ) : (
        <div className="mt-4 flex flex-col gap-2">
          {filtered.map((row) => {
            const isle = isles[row.isleIndex];
            return (
              <button
                key={row.entry.id}
                type="button"
                onClick={() => setEditing(row.entry)}
                className="flex min-h-11 items-center gap-3 rounded-2xl border border-line bg-surface px-4 py-3 text-left transition-colors hover:bg-surface-2"
              >
                <span className="text-lg" aria-hidden>
                  {isle?.emoji ?? '🛒'}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm font-bold">{row.entry.name}</span>
                  {row.entry.brand ? (
                    <span className="block truncate text-xs text-muted">{row.entry.brand}</span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {editing ? (
        <KnownItemSheet
          entry={editing}
          isles={isles}
          associations={associationsFor(editing)}
          onClose={() => setEditing(null)}
          onSave={(draft) => save(editing, draft)}
          onUnlink={unlink}
          onDissociateBarcode={() => dissociate(editing)}
          onRefresh={() => refresh(editing)}
          onDelete={() => {
            setDeleteTarget(editing);
            setEditing(null);
          }}
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmDialog
          title={t('expenses.deleteKnownItemTitle', { name: deleteTarget.name })}
          body={t('expenses.deleteKnownItemBody', { name: deleteTarget.name })}
          confirmLabel={t('expenses.deleteKnownItem')}
          danger
          loading={busy}
          onConfirm={() => void remove()}
          onClose={() => setDeleteTarget(null)}
        />
      ) : null}
    </section>
  );
}
