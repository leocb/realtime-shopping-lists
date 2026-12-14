import { normalizeName, placeAliasKey } from '../items/normalize';
import { unitFromReceipt } from '../items/quantity';
import type { CatalogEntry, Item, ItemDraft, ProductInfo } from '../items/types';
import { groupReceiptLines } from './group-lines';
import { matchReceiptLines } from './matching';
import type { ExpenseLine, PlaceAlias, ReceiptLine } from './types';

export type ReviewLine = ExpenseLine & {
  product: ProductInfo | null;
  sourceName: string;
};

export type PurchaseChange =
  | { kind: 'update'; itemId: string; draft: ItemDraft }
  | { kind: 'add'; draft: ItemDraft }
  | { kind: 'revert'; itemId: string };

export function buildReviewLines(
  lines: ReceiptLine[],
  purchases: Item[],
  aliases: PlaceAlias[] = [],
  catalog: CatalogEntry[] = [],
): ReviewLine[] {
  const aliasByReceiptName = new Map(
    aliases.map((alias) => [placeAliasKey(alias.receiptName), alias]),
  );
  const catalogById = new Map(catalog.map((entry) => [entry.id, entry]));
  const catalogByName = new Map(catalog.map((entry) => [entry.normalizedName, entry]));
  const prepared = groupReceiptLines(lines).map((line) => {
    const alias = aliasByReceiptName.get(placeAliasKey(line.name));
    const aliasItem = alias ? (catalogById.get(alias.itemId) ?? null) : null;
    const canonical = aliasItem ?? catalogByName.get(normalizeName(line.name)) ?? null;
    const name = canonical?.name ?? line.name;
    return { source: line, alias, canonical, name };
  });

  return matchReceiptLines(
    prepared.map(({ source, name }) => ({ ...source, name })),
    purchases,
  ).map((line, index) => {
    const entry = prepared[index];
    const source = entry?.source ?? line;
    const canonical = entry?.canonical ?? null;
    const credit = line.lineTotal < 0;
    const sourceIsleId = (source as ReceiptLine & { isleId?: string | null }).isleId;
    const match =
      !credit && line.itemId ? purchases.find((candidate) => candidate.id === line.itemId) : null;
    return {
      ...line,
      name: match?.name ?? line.name,
      itemId: credit ? null : line.itemId,
      isleId: credit
        ? null
        : (match?.isleId ?? sourceIsleId ?? line.isleId ?? canonical?.lastIsleId ?? null),
      matched: credit ? false : line.matched,
      sourceName: source.name,
      brand:
        source.brand ??
        canonical?.brand ??
        canonical?.product?.brand ??
        match?.brand ??
        match?.product?.brand ??
        null,
      product: match?.product ?? canonical?.product ?? null,
    };
  });
}

export function unmatchedPurchases(sessionItems: Item[], reviewLines: ReviewLine[]): Item[] {
  const matched = new Set(
    reviewLines.map((line) => line.itemId).filter((id): id is string => Boolean(id)),
  );
  return sessionItems.filter((item) => !matched.has(item.id));
}

export function planPurchaseChanges(
  reviewLines: ReviewLine[],
  sessionItems: Item[],
  missingDecisions: Record<string, boolean>,
): PurchaseChange[] {
  const matchedItems = new Map(sessionItems.map((item) => [item.id, item]));
  const matchedIds = new Set(
    reviewLines.map((line) => line.itemId).filter((id): id is string => Boolean(id)),
  );
  const changes: PurchaseChange[] = [];

  for (const line of reviewLines) {
    const name = line.name.trim();
    if (!name) continue;

    const quantity = Math.max(0.001, line.quantity);
    const item = line.itemId ? matchedItems.get(line.itemId) : null;

    if (item) {
      const nextBrand = line.brand?.trim() || item.brand || item.product?.brand || null;
      const nextIsle = line.isleId ?? item.isleId;
      const nextUnit = unitFromReceipt(line.unit, item.quantity.unit);
      const nextProduct = line.product ?? item.product;
      const changed =
        name !== item.name ||
        nextBrand !== item.brand ||
        nextIsle !== item.isleId ||
        nextUnit !== item.quantity.unit ||
        quantity !== item.quantity.value ||
        nextProduct !== item.product;
      if (changed) {
        changes.push({
          kind: 'update',
          itemId: item.id,
          draft: {
            name,
            isleId: nextIsle,
            quantity: { value: quantity, unit: nextUnit },
            brand: nextBrand,
            product: nextProduct,
          },
        });
      }
      continue;
    }

    if (line.lineTotal <= 0) continue;
    changes.push({
      kind: 'add',
      draft: {
        name,
        isleId: line.isleId,
        quantity: { value: quantity, unit: unitFromReceipt(line.unit, 'unit') },
        brand: line.brand?.trim() || line.product?.brand || null,
        product: line.product,
      },
    });
  }

  for (const item of sessionItems) {
    if (matchedIds.has(item.id)) continue;
    if (missingDecisions[item.id] === false) changes.push({ kind: 'revert', itemId: item.id });
  }

  return changes;
}
