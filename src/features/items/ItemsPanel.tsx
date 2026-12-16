import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, ClipboardList, History, ListPlus, Undo2 } from 'lucide-react';
import { Avatar } from '../../components/Avatar';
import { FullPageLoader } from '../../components/FullPageLoader';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { useToast } from '../../components/toast/toast-context';
import { popSheetEntry, pushSheetEntry } from '../../lib/back-close';
import { useAuth } from '../auth/auth-context';
import { subscribeReports } from '../expenses/expense-service';
import { sessionClosures } from '../expenses/session-range';
import type { ExpenseReport } from '../expenses/types';
import { useListMembers } from '../members/use-list-members';
import type { Isle } from '../lists/types';
import { AddItemBar } from './AddItemBar';
import { draftFromItem } from './drafts';
import { groupPurchaseHistory } from './history';
import { ItemRow } from './ItemRow';
import { ItemSheet } from './ItemSheet';
import {
  addItem,
  buyItem,
  findCatalogEntry,
  removeItem,
  restoreItem,
  undoPurchase,
  updateItem,
  upsertCatalogEntry,
} from './item-service';
import { formatQuantity, normalizeName } from './normalize';
import type { CatalogEntry, Item, ItemDraft, ProductInfo, Unit } from './types';
import { useListCatalog, useListItems } from './use-list-items';
import { setSuppressedName } from '../lists/list-service';

type SheetState = {
  item?: Item;
  draft: ItemDraft;
};

export function ItemsPanel({
  listId,
  isles,
  suppressedNames,
}: {
  listId: string;
  isles: Isle[];
  suppressedNames: string[];
}) {
  const { t, i18n } = useTranslation();
  const { user, profile } = useAuth();
  const toast = useToast();
  const { items, loading } = useListItems(listId);
  const catalog = useListCatalog(listId);
  const members = useListMembers(listId);

  const [collapsed, setCollapsed] = useState<Set<string>>(new Set());
  const [historyOpen, setHistoryOpen] = useState(false);
  const [historyLimit, setHistoryLimit] = useState(10);
  const [sheet, setSheet] = useState<SheetState | null>(null);
  const [deleting, setDeleting] = useState<Item | null>(null);
  const [deletingBusy, setDeletingBusy] = useState(false);
  const [buyingId, setBuyingId] = useState<string | null>(null);
  const [reports, setReports] = useState<ExpenseReport[]>([]);

  useEffect(() => subscribeReports(listId, setReports), [listId]);

  const actorName = profile?.displayName || user?.displayName || user?.email || '';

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

  const historyGroups = groupPurchaseHistory(items, sessionClosures(reports));
  const historyCount = historyGroups.reduce((sum, group) => sum + group.items.length, 0);
  const visibleHistoryGroups = historyGroups.slice(0, historyLimit);
  const hasMoreHistory = historyGroups.length > visibleHistoryGroups.length;

  const toggleSection = (id: string) => {
    setCollapsed((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const openSheet = (next: SheetState) => {
    pushSheetEntry();
    setSheet(next);
  };

  const closeSheet = () => {
    popSheetEntry();
    setSheet(null);
  };

  const openCreate = (name: string, entry: CatalogEntry | null) => {
    const suggestedIsle =
      entry?.lastIsleId && knownIsleIds.has(entry.lastIsleId) ? entry.lastIsleId : null;
    openSheet({
      draft: {
        name,
        isleId: suggestedIsle,
        quantity: entry?.lastQuantity ?? { value: 1, unit: 'unit' as Unit },
        brand: entry?.brand ?? entry?.product?.brand ?? null,
        product: entry?.product ?? null,
      },
    });
  };

  const handleScanned = (name: string, product: ProductInfo | null) => {
    openSheet({
      draft: {
        name,
        isleId: null,
        quantity: { value: 1, unit: 'unit' },
        brand: product?.brand ?? null,
        product,
      },
    });
  };

  const addDraftToActive = async (draft: ItemDraft) => {
    if (!user) return;

    const catalogEntry = findCatalogEntry(catalog, draft);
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
      await upsertCatalogEntry(listId, draft, catalogEntry);
      try {
        await setSuppressedName(listId, normalizeName(draft.name), false);
      } catch {
        // Suppression cleanup never blocks adding an item.
      }
      toast.show(t('items.quantityUpdated'));
      return;
    }

    await addItem(listId, draft, {
      uid: user.uid,
      displayName: actorName,
    });
    await upsertCatalogEntry(listId, draft, catalogEntry);
    try {
      await setSuppressedName(listId, normalizeName(draft.name), false);
    } catch {
      // Suppression cleanup never blocks adding an item.
    }
    toast.show(t('items.added'));
  };

  const handleSubmit = async (draft: ItemDraft) => {
    if (!user) return;

    if (sheet?.item) {
      const catalogEntry = findCatalogEntry(catalog, draft);
      await updateItem(sheet.item.id, draft);
      await upsertCatalogEntry(listId, draft, catalogEntry);
      try {
        await setSuppressedName(listId, normalizeName(draft.name), false);
      } catch {
        // Suppression cleanup never blocks editing an item.
      }
      toast.show(t('items.updated'));
      closeSheet();
      return;
    }

    await addDraftToActive(draft);
    closeSheet();
  };

  const handleUndo = async (item: Item) => {
    try {
      await undoPurchase(item.id);
    } catch {
      toast.show(t('items.undoFailed'));
    }
  };

  const handleBuy = async (item: Item) => {
    if (!user) return;
    setBuyingId(item.id);
    try {
      await buyItem(item.id, { uid: user.uid, displayName: actorName });
      toast.show(t('items.bought'), {
        action: { label: t('items.undo'), onAction: () => void handleUndo(item) },
      });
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

  const handleRestore = async (item: Item) => {
    try {
      await restoreItem(item);
      toast.show(t('items.restored'));
    } catch {
      toast.show(t('items.restoreFailed'));
    }
  };

  const handleAddToList = async (item: Item) => {
    try {
      await addDraftToActive(draftFromItem(item));
    } catch {
      toast.show(t('items.addFailed'));
    }
  };

  const handleDelete = async () => {
    if (!deleting) return;
    const removed = deleting;
    setDeletingBusy(true);
    try {
      await removeItem(removed.id);
      toast.show(t('items.removed'), {
        action: { label: t('items.undo'), onAction: () => void handleRestore(removed) },
      });
      setDeleting(null);
      closeSheet();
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
                className="rounded-[var(--radius-card)] border border-line bg-surface p-2 shadow-sm"
              >
                <button
                  type="button"
                  onClick={() => toggleSection(section.id)}
                  aria-expanded={!sectionCollapsed}
                  className="isle-header flex min-h-12 w-full items-center gap-3 rounded-xl px-2.5 py-1.5 text-left transition-[filter] hover:brightness-105"
                >
                  <span
                    className="grid size-9 place-items-center rounded-xl bg-accent-soft text-lg"
                    aria-hidden
                  >
                    {section.emoji}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[0.95rem] font-extrabold tracking-tight">
                      {section.name}
                    </span>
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
                  <div className="mt-2 space-y-2 px-1 pb-1">
                    {section.items.map((item) => (
                      <ItemRow
                        key={item.id}
                        item={item}
                        busy={buyingId === item.id}
                        onBuy={() => void handleBuy(item)}
                        onEdit={() => openSheet({ item, draft: draftFromItem(item) })}
                        onDelete={() => setDeleting(item)}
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
          <h2 className="text-lg font-extrabold tracking-tight">
            <button
              type="button"
              onClick={() => setHistoryOpen((open) => !open)}
              aria-expanded={historyOpen}
              className="flex min-h-12 w-full items-center gap-2 rounded-xl px-1 text-left transition-colors hover:bg-surface-2"
            >
              <History size={18} aria-hidden />
              <span className="flex-1">{t('items.historyTitle')}</span>
              <span className="text-xs font-semibold text-muted">
                {t('items.count', { count: historyCount })}
              </span>
              <ChevronDown
                size={18}
                aria-hidden
                className={`shrink-0 text-muted transition-transform ${
                  historyOpen ? '' : '-rotate-90'
                }`}
              />
            </button>
          </h2>

          {historyOpen ? (
            historyGroups.length === 0 ? (
              <p className="mt-2 text-sm text-muted">{t('items.historyEmpty')}</p>
            ) : (
              <div className="mt-3 flex flex-col gap-3">
                {visibleHistoryGroups.map((group) => (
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
                      {group.items.map((item) => {
                        const buyer = members.find((member) => member.uid === item.boughtBy);
                        const buyerName =
                          buyer?.displayName || item.boughtByName || t('members.unknown');
                        return (
                          <div
                            key={item.id}
                            className="flex items-center gap-1 rounded-xl px-2 py-1.5"
                          >
                            <button
                              type="button"
                              onClick={() => openSheet({ item, draft: draftFromItem(item) })}
                              className="flex min-w-0 flex-1 items-center gap-2 rounded-xl px-1 py-1 text-left transition-colors hover:bg-surface-2"
                            >
                              <span className="relative shrink-0">
                                <Avatar
                                  name={buyerName}
                                  photoUrl={buyer?.photoUrl ?? null}
                                  size="sm"
                                />
                                <span
                                  className="absolute -right-1 -bottom-1 grid size-4 place-items-center rounded-full bg-accent text-on-accent ring-2 ring-surface"
                                  aria-hidden
                                >
                                  <Check size={10} />
                                </span>
                              </span>
                              <span className="min-w-0 flex-1">
                                <span className="block truncate text-sm font-semibold text-muted">
                                  {item.name}
                                </span>
                                <span className="block truncate text-xs text-muted">
                                  {(item.brand ?? item.product?.brand)
                                    ? `${item.brand ?? item.product?.brand} · `
                                    : ''}
                                  {formatQuantity(
                                    item.quantity.value,
                                    t(`items.units.${item.quantity.unit}`),
                                    i18n.language,
                                  )}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleUndo(item)}
                              aria-label={t('items.undo')}
                              className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-all active:scale-90 hover:border-ink/20 hover:bg-surface-2 hover:text-ink"
                            >
                              <Undo2 size={17} aria-hidden />
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleAddToList(item)}
                              aria-label={t('items.addToList')}
                              className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-surface text-muted transition-all active:scale-90 hover:border-ink/20 hover:bg-surface-2 hover:text-ink"
                            >
                              <ListPlus size={17} aria-hidden />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
                {hasMoreHistory ? (
                  <div className="flex justify-center">
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setHistoryLimit((current) => current + 10)}
                    >
                      {t('items.viewMoreSessions')}
                    </Button>
                  </div>
                ) : null}
              </div>
            )
          ) : null}
        </section>
      ) : null}

      <AddItemBar
        listId={listId}
        catalog={catalog}
        isles={isles}
        suppressedNames={suppressedNames}
        onOpen={openCreate}
        onScanned={handleScanned}
      />

      {sheet ? (
        <ItemSheet
          isles={isles}
          catalog={catalog}
          item={sheet.item ?? null}
          initialDraft={sheet.draft}
          onClose={closeSheet}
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
