import { orderSession } from './session-range';
import type { ExpenseReport } from './types';

export type MonthlyReportGroup = {
  key: string;
  month: Date | null;
  reports: ExpenseReport[];
  total: number;
};

function reportDate(report: ExpenseReport): Date | null {
  const start = report.sessionStart?.toDate();
  const end = report.sessionEnd?.toDate();
  if (start && end) {
    return new Date(orderSession(start.getTime(), end.getTime()).start);
  }
  return start ?? report.createdAt?.toDate() ?? null;
}

export function groupReportsByMonth(reports: ExpenseReport[]): MonthlyReportGroup[] {
  const groups = new Map<string, MonthlyReportGroup>();

  for (const report of reports) {
    const date = reportDate(report);
    const month = date ? new Date(date.getFullYear(), date.getMonth(), 1) : null;
    const key = month ? `${month.getFullYear()}-${month.getMonth()}` : 'unknown';
    const group = groups.get(key) ?? { key, month, reports: [], total: 0 };
    group.reports.push(report);
    group.total = Math.round((group.total + (report.receiptTotal || report.lineSum)) * 100) / 100;
    groups.set(key, group);
  }

  return [...groups.values()].sort((left, right) => {
    if (!left.month) return 1;
    if (!right.month) return -1;
    return right.month.getTime() - left.month.getTime();
  });
}

export function monthLabel(date: Date, locale: string): string {
  return dateLabel(date, locale, 'long');
}

export function monthYearLabel(date: Date, locale: string): string {
  const month = new Intl.DateTimeFormat(locale, { month: 'long' }).format(date);
  const year =
    new Intl.DateTimeFormat(locale, { year: 'numeric' })
      .formatToParts(date)
      .find((part) => part.type === 'year')?.value ?? String(date.getFullYear());
  return `${month} / ${year}`;
}

export function shortMonthLabel(date: Date, locale: string): string {
  return dateLabel(date, locale, 'short');
}

export type MonthlySpendPoint = {
  key: string;
  month: Date;
  total: number;
};

export function rollingMonthlySpend(
  months: MonthlyReportGroup[],
  reference: Date = new Date(),
): MonthlySpendPoint[] {
  const totalByKey = new Map(months.map((month) => [month.key, month.total]));
  const points: MonthlySpendPoint[] = [];
  for (let offset = 11; offset >= 0; offset -= 1) {
    const month = new Date(reference.getFullYear(), reference.getMonth() - offset, 1);
    const key = `${month.getFullYear()}-${month.getMonth()}`;
    points.push({ key, month, total: totalByKey.get(key) ?? 0 });
  }
  return points;
}

function dateLabel(date: Date, locale: string, monthStyle: 'long' | 'short'): string {
  const month = new Intl.DateTimeFormat(locale, { month: monthStyle }).format(date);
  const year =
    new Intl.DateTimeFormat(locale, { year: '2-digit' })
      .formatToParts(date)
      .find((part) => part.type === 'year')?.value ?? String(date.getFullYear()).slice(-2);
  return `${month}/${year}`;
}
