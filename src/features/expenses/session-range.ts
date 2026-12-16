import type { ExpenseReport } from './types';

export type SessionRange = {
  start: number;
  end: number;
};

export type PurchaseWindow = {
  startAt: Date;
  endAt: Date;
};

/**
 * A session counts as priced when a saved report starts inside its window.
 * Priced sessions cannot be priced again; the user edits that report instead.
 */
export function sessionHasReport(report: ExpenseReport, session: PurchaseWindow): boolean {
  const start = report.sessionStart?.toMillis();
  if (start === undefined) return false;
  const end = report.sessionEnd?.toMillis() ?? start;
  const from = Math.min(start, end);
  return from >= session.startAt.getTime() && from <= session.endAt.getTime();
}

/**
 * A report closes its session at the moment it was saved. Purchases made after
 * that belong to a new session, even when they fall inside the one hour window.
 */
export function sessionClosures(reports: ExpenseReport[]): number[] {
  return reports
    .map(
      (report) =>
        report.createdAt?.toMillis() ??
        report.sessionEnd?.toMillis() ??
        report.sessionStart?.toMillis() ??
        null,
    )
    .filter((value): value is number => value !== null);
}

/**
 * Reports written before the grouping fix stored the newest purchase as the
 * start and the oldest as the end. Read them in order without rewriting data.
 */
export function orderSession(start: number, end: number): SessionRange {
  return start <= end ? { start, end } : { start: end, end: start };
}

function datePart(date: Date, locale: string, currentYear: number): string {
  return new Intl.DateTimeFormat(locale, {
    day: 'numeric',
    month: 'long',
    ...(date.getFullYear() !== currentYear ? { year: 'numeric' } : {}),
  }).format(date);
}

function timePart(date: Date, locale: string): string {
  return new Intl.DateTimeFormat(locale, { timeStyle: 'short' }).format(date);
}

export function formatSessionTitle(
  start: Date,
  end: Date,
  sessionsSameDay: number,
  locale: string,
  now: Date = new Date(),
): string {
  const currentYear = now.getFullYear();
  const sameDay =
    start.getFullYear() === end.getFullYear() &&
    start.getMonth() === end.getMonth() &&
    start.getDate() === end.getDate();

  if (!sameDay) {
    return `${datePart(start, locale, currentYear)} - ${datePart(end, locale, currentYear)}`;
  }

  const base = datePart(start, locale, currentYear);
  return sessionsSameDay > 1 ? `${base} ${timePart(start, locale)}` : base;
}
