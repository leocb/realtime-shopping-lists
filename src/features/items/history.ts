import type { Item } from './types';

export type PurchaseGroup = {
  key: string;
  date: Date;
  startAt: Date;
  endAt: Date;
  items: Item[];
};

const HOUR = 60 * 60 * 1000;

function sameLocalDay(left: Date, right: Date): boolean {
  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function dayKey(date: Date): string {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export function groupPurchaseHistory(items: Item[], closures: number[] = []): PurchaseGroup[] {
  const purchased = items
    .filter((item) => item.status === 'bought' && item.boughtAt)
    .sort((a, b) => {
      const left = a.boughtAt?.toMillis() ?? 0;
      const right = b.boughtAt?.toMillis() ?? 0;
      return right - left;
    });

  const groups: PurchaseGroup[] = [];

  for (const item of purchased) {
    const boughtAt = item.boughtAt?.toDate();
    if (!boughtAt) continue;

    const current = groups.at(-1);
    if (current) {
      const gap = current.endAt.getTime() - boughtAt.getTime();
      const closedByReport = closures.some(
        (closedAt) => boughtAt.getTime() <= closedAt && closedAt < current.endAt.getTime(),
      );
      if (sameLocalDay(current.date, boughtAt) && gap < HOUR && !closedByReport) {
        current.items.push(item);
        current.startAt = boughtAt;
        continue;
      }
    }

    groups.push({
      key: `${dayKey(boughtAt)}-${boughtAt.getTime()}`,
      date: new Date(boughtAt.getFullYear(), boughtAt.getMonth(), boughtAt.getDate()),
      startAt: boughtAt,
      endAt: boughtAt,
      items: [item],
    });
  }

  return groups;
}
