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
