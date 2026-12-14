import { describe, expect, it } from 'vitest';
import type { ReviewLine } from './reconcile';
import type { ReceiptExtraction } from './types';
import { buildReportPayload } from './report-payload';

function line(overrides: Partial<ReviewLine> = {}): ReviewLine {
  return {
    name: 'Milk',
    sourceName: 'LEITE 1L',
    quantity: 2,
    unit: 'unit',
    unitPrice: 5,
    lineTotal: 10,
    brand: 'Dairy Co',
    barcode: '123',
    itemId: 'milk',
    isleId: 'dairy',
    matched: true,
    product: null,
    ...overrides,
  };
}

function extraction(overrides: Partial<ReceiptExtraction> = {}): ReceiptExtraction {
  return {
    currency: 'BRL',
    total: 10,
    tax: 0,
    tip: 0,
    lines: [],
    photosDeleted: true,
    source: 'nfce',
    ...overrides,
  };
}

const base = {
  listId: 'list',
  fallbackCurrency: 'USD',
  sessionStart: 1000,
  sessionEnd: 2000,
  isles: [{ id: 'dairy', name: 'Dairy', emoji: '🥛' }],
  place: { id: 'place', name: 'Store', cnpj: '47508411008300' },
};

describe('buildReportPayload', () => {
  it('derives the line sum and keeps the receipt dates passed by the caller', () => {
    const payload = buildReportPayload({
      ...base,
      extraction: extraction(),
      lines: [line(), line({ name: 'Rice', lineTotal: 4, unitPrice: 4, itemId: null })],
    });

    expect(payload.sessionStart).toBe(1000);
    expect(payload.sessionEnd).toBe(2000);
    expect(payload.lines.map((entry) => entry.lineTotal)).toEqual([10, 4]);
    expect(payload.mismatch).toBe(true);
  });

  it('keeps the matched item id and the printed receipt name', () => {
    const payload = buildReportPayload({
      ...base,
      extraction: extraction(),
      lines: [line()],
    });

    expect(payload.lines[0]).toMatchObject({
      name: 'Milk',
      sourceName: 'LEITE 1L',
      itemId: 'milk',
      matched: true,
    });
  });

  it('falls back to the list currency and treats a missing report total as no mismatch', () => {
    const payload = buildReportPayload({
      ...base,
      extraction: null,
      lines: [line()],
    });

    expect(payload.currency).toBe('USD');
    expect(payload.receiptTotal).toBe(0);
    expect(payload.mismatch).toBe(false);
    expect(payload.source).toBe('nfce');
  });

  it('snapshots the place and the isle names into the report', () => {
    const payload = buildReportPayload({
      ...base,
      extraction: extraction(),
      lines: [line()],
    });

    expect(payload.placeId).toBe('place');
    expect(payload.placeName).toBe('Store');
    expect(payload.placeCnpj).toBe('47508411008300');
    expect(payload.lines[0]).toMatchObject({ isleName: 'Dairy', isleEmoji: '🥛' });
  });

  it('sums repeated lines before writing the report', () => {
    const payload = buildReportPayload({
      ...base,
      extraction: extraction({ total: 20 }),
      lines: [line(), line({ quantity: 1, lineTotal: 10, unitPrice: 10 })],
    });

    expect(payload.lines).toHaveLength(1);
    expect(payload.lines[0]).toMatchObject({ quantity: 3, lineTotal: 20, unitPrice: 20 / 3 });
  });
});
