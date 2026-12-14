import Fuse from 'fuse.js';
import type { Item } from '../items/types';
import type { ExpenseLine, ReceiptLine } from './types';

export function matchReceiptLines(lines: ReceiptLine[], purchases: Item[]): ExpenseLine[] {
  const fuse = new Fuse(purchases, {
    keys: ['name'],
    threshold: 0.45,
    ignoreLocation: true,
  });

  return lines.map((line) => {
    const match = fuse.search(line.name)[0]?.item;
    return {
      ...line,
      itemId: match?.id ?? null,
      isleId: match?.isleId ?? null,
      matched: Boolean(match),
    };
  });
}

export function linesTotal(lines: { lineTotal: number }[]): number {
  return Math.round(lines.reduce((sum, line) => sum + line.lineTotal, 0) * 100) / 100;
}

export function totalsByIsle(
  lines: ExpenseLine[],
  isles: { id: string; name: string; emoji: string }[],
  unsortedLabel: string,
): Array<{ id: string; name: string; emoji: string; total: number }> {
  const totals = new Map<string, number>();
  for (const line of lines) {
    if (line.lineTotal < 0) continue;
    const key = line.isleId ?? 'unsorted';
    totals.set(key, (totals.get(key) ?? 0) + line.lineTotal);
  }

  const result = isles
    .filter((isle) => totals.has(isle.id))
    .map((isle) => ({ ...isle, total: totals.get(isle.id) ?? 0 }));
  const unsorted = totals.get('unsorted') ?? 0;
  if (unsorted > 0) {
    result.push({ id: 'unsorted', name: unsortedLabel, emoji: '🛒', total: unsorted });
  }
  return result;
}

export type IsleLineGroup = {
  id: string;
  name: string;
  emoji: string;
  total: number;
  lines: ExpenseLine[];
};

export function groupLinesByIsle(
  lines: ExpenseLine[],
  isles: { id: string; name: string; emoji: string }[],
  unsortedLabel: string,
): IsleLineGroup[] {
  const byId = new Map(isles.map((isle) => [isle.id, isle]));
  const groups = new Map<string, IsleLineGroup>();

  for (const line of lines) {
    if (line.lineTotal < 0) continue;
    const known = line.isleId ? byId.get(line.isleId) : undefined;
    const id = known?.id ?? 'unsorted';
    const group = groups.get(id) ?? {
      id,
      name: known?.name ?? unsortedLabel,
      emoji: known?.emoji ?? '🛒',
      total: 0,
      lines: [],
    };
    group.lines.push(line);
    group.total = Math.round((group.total + line.lineTotal) * 100) / 100;
    groups.set(id, group);
  }

  return [...groups.values()]
    .map((group) => ({
      ...group,
      lines: [...group.lines].sort(
        (left, right) => right.lineTotal - left.lineTotal || left.name.localeCompare(right.name),
      ),
    }))
    .sort((left, right) => right.total - left.total || left.name.localeCompare(right.name));
}
