import { describe, expect, it } from 'vitest';
import type { ExpenseReport } from './types';
import {
  groupReportsByMonth,
  monthLabel,
  monthYearLabel,
  rollingMonthlySpend,
  shortMonthLabel,
} from './monthly-summary';

function report(
  id: string,
  date: Date,
  receiptTotal: number,
  lineSum = receiptTotal,
): ExpenseReport {
  return {
    id,
    listId: 'list',
    sessionStart: {
      toDate: () => date,
      toMillis: () => date.getTime(),
    } as ExpenseReport['sessionStart'],
    sessionEnd: null,
    currency: 'BRL',
    receiptTotal,
    lineSum,
    tax: 0,
    tip: 0,
    mismatch: false,
    lines: [],
    photosDeleted: true,
    source: 'nfce',
    placeId: null,
    placeName: null,
    placeCnpj: null,
    createdBy: 'u',
    createdByName: 'Ana',
    createdAt: null,
    updatedAt: null,
  };
}

describe('groupReportsByMonth', () => {
  it('groups sessions by month, newest month first', () => {
    const groups = groupReportsByMonth([
      report('jan', new Date(2026, 0, 10), 10),
      report('dec-a', new Date(2026, 11, 2), 20),
      report('dec-b', new Date(2026, 11, 20), 30),
    ]);

    expect(groups.map((group) => group.reports.length)).toEqual([2, 1]);
    expect(groups[0]?.reports.map((entry) => entry.id)).toEqual(['dec-a', 'dec-b']);
    expect(groups[0]?.total).toBe(50);
    expect(groups[1]?.total).toBe(10);
  });

  it('falls back to the line sum when the receipt total is missing', () => {
    const groups = groupReportsByMonth([report('r', new Date(2026, 5, 1), 0, 12.5)]);

    expect(groups[0]?.total).toBe(12.5);
  });
});

describe('monthLabel', () => {
  it('formats the localized month and two digit year', () => {
    const date = new Date(2026, 11, 10);

    expect(monthLabel(date, 'en-US')).toBe('December/26');
    expect(monthLabel(date, 'pt-BR')).toBe('dezembro/26');
  });

  it('formats a short localized month for the spend chart', () => {
    const date = new Date(2026, 11, 10);

    expect(shortMonthLabel(date, 'en-US')).toBe('Dec/26');
    expect(shortMonthLabel(date, 'pt-BR')).toBe('dez./26');
  });

  it('formats the month and full year for the month picker', () => {
    const date = new Date(2026, 11, 10);

    expect(monthYearLabel(date, 'en-US')).toBe('December / 2026');
    expect(monthYearLabel(date, 'pt-BR')).toBe('dezembro / 2026');
  });
});

describe('rollingMonthlySpend', () => {
  it('returns the last 12 months with zero for missing months', () => {
    const points = rollingMonthlySpend(
      [
        {
          key: '2026-11',
          month: new Date(2026, 11, 1),
          reports: [],
          total: 100,
        },
        {
          key: '2026-9',
          month: new Date(2026, 9, 1),
          reports: [],
          total: 50,
        },
      ],
      new Date(2026, 11, 10),
    );

    expect(points).toHaveLength(12);
    expect(points.at(-1)).toMatchObject({ key: '2026-11', total: 100 });
    expect(points.find((point) => point.key === '2026-9')?.total).toBe(50);
    expect(points[0]?.key).toBe('2026-0');
    expect(points.filter((point) => point.total === 0)).toHaveLength(10);
  });
});
