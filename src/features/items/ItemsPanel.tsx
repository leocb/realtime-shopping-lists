import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, ClipboardList, History, Undo2 } from 'lucide-react';
import { FullPageLoader } from '../../components/FullPageLoader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/toast/toast-context';
import { useAuth } from '../auth/auth-context';
import { subscribeMembers } from '../members/member-service';
import type { Place } from '../places/types';
import { AddItemBar } from './AddItemBar';
import { groupPurchaseHistory } from './history';
import { ItemRow } from './ItemRow';
import { ItemSheet } from './ItemSheet';
import {
  addItem,
  buyItem,
  removeItem,
  undoPurchase,
  updateItem,
  upsertCatalogEntry,
} from './item-service';
import { formatQuantity, normalizeName } from './normalize';
import type { CatalogEntry, Item, ItemDraft, ProductInfo, Unit } from './types';
import { useListCatalog, useListItems } from './use-list-items';

type SheetState = {
  item?: Item;
  draft: ItemDraft;
};

export function ItemsPanel({ listId, place }: { listId: string; place: Place | null }) {
  const { t, i18n } = useTranslation();
  const { user, profile } = useAuth();
  const toast = useToast();
  const { items, loading } = useListItems(listId);
  const catalog = useListCatalog(listId);

  const [memberPhotos, setMemberPhotos] = useState<Map<string, string | null>>(new Map());
  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [buyingId, setBuyingId] = useState<string | null>(null);

  const actorName = profile?.displayName || user?.displayName || user?.email || '';

  useEffect(() => {
    return subscribeMembers(listId, (members) => {
      setMemberPhotos(new Map(members.map((member) => [member.uid, member.photoUrl])));
    });
  }, [listId]);

  const isles = place?.isles ?? [];
  const knownIsleIds = new Set(isles.map((isle) => isle.id));
  const active = items.filter((item) => item.status === 'active');

  const sections = isles
    .map((isle) => {
      const sectionItems = active
        .filter((item) => item.isleId === isle.id)
        .sort((left, right) => left.normalizedName.localeCompare(right.normalizedName));
      return { id: isle.id, name: isle.name, emoji: isle.emoji, items: sectionItems };
    })
    .filter((section) => section.items.length > 0);

  const unsorted = active
    .filter((item) => !item.isleId || !knownIsleIds.has(item.isleId))
    .sort((left, right) => left.normalizedName.localeCompare(right.normalizedName));
  if (unsorted.length > 0) {
    sections.push({
      id: 'unsorted',
      name: t('items.unsorted'),
      emoji: '🛒',
      items: unsorted,
    });
  }

  const historyGroups = groupPurchaseHistory(items);

  const toggleSection = (id: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openCreate = (name: string, entry: CatalogEntry | null) => {
    const suggestedIsle =
      entry?.lastIsleId && knownIsleIds.has(entry.lastIsleId) ? entry.lastIsleId : null;
    setSheet({
      draft: {
        name,
        isleId: suggestedIsle,
        quantity: entry?.lastQuantity ?? { value: 1, unit: 'unit' as Unit },
        product: entry?.product ?? null,
      },
    });
  };

  const handleScanned = (name: string, product: ProductInfo | null) => {
    setSheet({
      draft: {
        name,
        isleId: null,
        quantity: { value: 1, unit: 'unit' },
        product,
      },
    });
  };

  const handleSubmit = async (draft: ItemDraft) => {
    if (!user) return;

    const catalogEntry = catalog.find(
      (entry) => entry.normalizedName === normalizeName(draft.name),
    );

    if (sheet?.item) {
      await updateItem(sheet.item.id, draft);
      await upsertCatalogEntry(
        listId,
        draft,
        normalizeName(draft.name),
        catalogEntry?.useCount ?? 0,
      );
      toast.show(t('items.updated'));
      setSheet(null);
      return;
    }

    const existing = active.find(
      (item) =>
        item.normalizedName === normalizeName(draft.name) &&
        item.quantity.unit === draft.quantity.unit,
    );

    if (existing) {
      await updateItem(existing.id, {
        ...draft,
        quantity: {
          unit: draft.quantity.unit,
          value: existing.quantity.value + draft.quantity.value,
        },
        product: existing.product ?? draft.product ?? null,
      });
      await upsertCatalogEntry(
        listId,
        draft,
        normalizeName(draft.name),
        catalogEntry?.useCount ?? 0,
      );
      toast.show(t('items.quantityUpdated'));
      setSheet(null);
      return;
    }

    await addItem(listId, draft, {
      uid: user.uid,
      displayName: actorName,
      photoUrl: profile?.photoUrl ?? null,
    });
    await upsertCatalogEntry(listId, draft, normalizeName(draft.name), catalogEntry?.useCount ?? 0);
    toast.show(t('items.added'));
    setSheet(null);
  };

  const handleBuy = async (item: Item) => {
    if (!user) return;
    setBuyingId(item.id);
    try {
      await buyItem(item.id, { uid: user.uid, displayName: actorName });
      if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const confetti = (await import('canvas-confetti')).default;
        confetti({
          particleCount: 18,
          spread: 55,
          startVelocity: 22,
          origin: { x: 0.5, y: 0.85 },
          colors: ['#136290', '#3EA38B', '#82C4BD', '#F6F5F4'],
        });
      }
    } catch {
      toast.show(t('items.buyFailed'));
    } finally {
      setBuyingId(null);
    }
  };

  const handleUndo = async (item: Item) => {
    try {
      await undoPurchase(item.id);
    } catch {
      toast.show(t('items.undoFailed'));
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    setDeletingBusy(true);
    try {
      await removeItem(deleting.id);
      toast.show(t('items.deleted'));
      setDeleting(null);
      setSheet(null);
    } catch {
      toast.show(t('items.deleteFailed'));
    } finally {
      setDeletingBusy(false);
    }
  };

  const dayFormatter = new Intl.DateTimeFormat(i18n.language, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
  const timeFormatter = new Intl.DateTimeFormat(i18n.language, {
    hour: 'numeric',
    minute: '2-digit',
  });

  return (
    <div className="flex flex-col gap-5">
      {loading ? <FullPageLoader /> : null}

      {!loading && items.length === 0 ? (
        <div className="rounded-[var(--radius-card)] border border-line bg-surface p-10 text-center shadow-sm">
          <ClipboardList size={36} className="mx-auto text-accent" aria-hidden />
          <p className="mt-4 text-lg font-bold">{t('items.noItems')}</p>
          <p className="mt-2 text-sm text-muted">{t('items.noItemsBody')}</p>
        </div>
      ) : null}

      {!loading && sections.length > 0 ? (
        <div className="flex flex-col gap-4">
          {sections.map((section) => {
            const sectionCollapsed = collapsed.has(section.id);
            return (
              <section
                key={section.id}
                className="rounded-[var(--radius-card)] border border-line bg-surface p-3 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(section.id)}
                  aria-expanded={!sectionCollapsed}
                  className="flex min-h-11 w-full items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-surface-2"
                >
                  <span
                    className="grid size-10 place-items-center rounded-xl bg-accent-soft text-xl"
                    aria-hidden
                  >
                    {section.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-extrabold">{section.name}</span>
                    <span className="block text-xs text-muted">
                      {t('items.count', { count: section.items.length })}
                    </span>
                  </span>
                  <ChevronDown
                    size={18}
                    aria-hidden
                    className={`shrink-0 text-muted transition-transform ${
                      sectionCollapsed ? '-rotate-90' : ''
                    }`}
                  />
                </button>

                {!sectionCollapsed ? (
                  <div className="mt-2 space-y-2">
                    {section.items.map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        creatorPhotoUrl={memberPhotos.get(item.createdBy) ?? item.createdByPhotoUrl}
                        busy={buyingId === item.id}
                        onBuy={() => void handleBuy(item)}
                        onEdit={() => setSheet({ item, draft: toDraft(item) })}
                      />
                    ))}
                  </div>
                ) : null}
              </section>
            );
          })}
        </div>
      ) : null}

      {!loading ? (
        <section className="mt-2">
          <h2 className="flex items-center gap-2 text-lg font-extrabold tracking-tight">
            <History size={18} aria-hidden />
            {t('items.historyTitle')}
          </h2>

          {historyGroups.length === 0 ? (
            <p className="mt-2 text-sm text-muted">{t('items.historyEmpty')}</p>
          ) : (
            <div className="mt-3 flex flex-col gap-3">
              {historyGroups.map((group) => (
                <div key={group.key} className="rounded-2xl border border-line bg-surface p-2">
                  <div className="flex flex-wrap items-baseline gap-2 px-2 py-1">
                    <span className="text-sm font-bold">{dayFormatter.format(group.date)}</span>
                    <span className="text-xs text-muted">
                      {t('items.session', {
                        start: timeFormatter.format(group.startAt),
                        end: timeFormatter.format(group.endAt),
                      })}
                    </span>
                  </div>
                  <div className="mt-1 space-y-1">
                    {group.items.map((item) => (
                      <div key={item.id} className="flex items-center gap-2 rounded-xl px-2 py-2">
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-accent-soft text-accent-strong">
                          <Check size={14} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold text-muted">
                            {item.name}
                          </span>
                          <span className="block truncate text-xs text-muted">
                            {formatQuantity(
                              item.quantity.value,
                              t(`items.units.${item.quantity.unit}`),
                              i18n.language,
                            )}
                            {item.boughtByName
                              ? ` · ${t('items.boughtBy', { name: item.boughtByName })}`
                              : ''}
                          </span>
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          className="shrink-0 px-2"
                          onClick={() => void handleUndo(item)}
                        >
                          <Undo2 size={14} aria-hidden />
                          {t('items.undo')}
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <AddItemBar catalog={catalog} place={place} onOpen={openCreate} onScanned={handleScanned} />

      {sheet ? (
        <ItemSheet
          place={place}
          item={sheet.item ?? null}
          initialDraft={sheet.draft}
          onClose={() => setSheet(null)}
          onSubmit={handleSubmit}
          onDelete={sheet.item ? () => setDeleting(sheet.item ?? null) : undefined}
        />
      ) : null}

      {deleting ? (
        <ConfirmDialog
          title={t('items.deleteTitle')}
          body={t('items.deleteBody')}
          confirmLabel={t('items.deleteConfirm')}
          danger
          loading={deletingBusy}
          onConfirm={() => void handleDelete()}
          onClose={() => setDeleting(null)}
        />
      ) : null}
    </div>
  );
}

function toDraft(item: Item): ItemDraft {
  return {
    name: item.name,
    isleId: item.isleId,
    quantity: item.quantity,
    product: item.product,
  };
}
