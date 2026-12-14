import { describe, expect, it } from 'vitest';
import type { CatalogEntry, Item } from '../items/types';
import type { PlaceAlias, ReceiptLine } from './types';
import { buildReviewLines, planPurchaseChanges, unmatchedPurchases } from './reconcile';

function purchase(id: string, name: string, overrides: Partial<Item> = {}): Item {
  return {
    id,
    listId: 'list',
    isleId: 'dairy',
    name,
    normalizedName: name.toLowerCase(),
    brand: null,
    quantity: { value: 1, unit: 'unit' },
    status: 'bought',
    boughtAt: null,
    boughtBy: 'uid',
    boughtByName: 'Ana',
    createdBy: 'uid',
    createdByName: 'Ana',
    product: null,
    createdAt: null,
    updatedAt: null,
    ...overrides,
  };
}

function line(name: string, overrides: Partial<ReceiptLine> = {}): ReceiptLine {
  return {
    name,
    quantity: 1,
    unit: 'unit',
    unitPrice: 5,
    lineTotal: 5,
    ...overrides,
  };
}

describe('buildReviewLines', () => {
  it('fills brand and product from the matched purchase', () => {
    const review = buildReviewLines(
      [line('Milk')],
      [
        purchase('milk', 'Milk', {
          brand: 'Dairy Co',
          product: {
            barcode: '123',
            name: 'Milk',
            brand: 'Dairy Co',
            imageUrl: 'https://example.test/milk.jpg',
            nutriScore: null,
            novaGroup: null,
            allergens: [],
            ingredients: null,
            quantityLabel: null,
            nutrition: null,
          },
        }),
      ],
    );

    expect(review[0]?.itemId).toBe('milk');
    expect(review[0]?.brand).toBe('Dairy Co');
    expect(review[0]?.product?.imageUrl).toBe('https://example.test/milk.jpg');
  });

  it('shows the matched purchase name but keeps the printed receipt name as the alias source', () => {
    const review = buildReviewLines([line('Milk 1L')], [purchase('milk', 'Milk')]);

    expect(review[0]?.sourceName).toBe('Milk 1L');
    expect(review[0]?.name).toBe('Milk');
  });

  it('lets one known item collect several receipt names from the same place', () => {
    const catalogEntry: CatalogEntry = {
      id: 'coke-item',
      listId: 'list',
      name: 'Coca-Cola',
      normalizedName: 'coca-cola',
      barcode: null,
      brand: 'Coca-Cola',
      imageUrl: null,
      lastIsleId: 'drinks',
      lastQuantity: { value: 2, unit: 'l' },
      product: null,
      useCount: 3,
      lastUsedAt: null,
    };
    const aliases: PlaceAlias[] = ['COCA COLA 2L', 'REFRI COCA 2L'].map((receiptName, index) => ({
      id: `alias-${index}`,
      listId: 'list',
      placeId: 'place',
      receiptName,
      normalizedReceiptName: receiptName.toLowerCase(),
      itemId: 'coke-item',
      useCount: 1,
      lastUsedAt: null,
    }));
    const review = buildReviewLines([line('COCA COLA 2L'), line('REFRI COCA 2L')], [], aliases, [
      catalogEntry,
    ]);

    expect(review.map((entry) => entry.name)).toEqual(['Coca-Cola', 'Coca-Cola']);
  });

  it('groups repeated receipt rows before matching', () => {
    const review = buildReviewLines(
      [line('Milk', { quantity: 1, lineTotal: 5 }), line('MILK', { quantity: 2, lineTotal: 9 })],
      [purchase('milk', 'Milk')],
    );

    expect(review).toHaveLength(1);
    expect(review[0]).toMatchObject({
      quantity: 3,
      lineTotal: 14,
      itemId: 'milk',
      matched: true,
    });
  });

  it('never matches a discount line', () => {
    const review = buildReviewLines(
      [line('Desconto', { quantity: 1, unitPrice: -5, lineTotal: -5 })],
      [purchase('discount', 'Desconto')],
    );

    expect(review[0]).toMatchObject({ itemId: null, matched: false, lineTotal: -5 });
  });

  it('uses a saved place alias to match a differently printed receipt name', () => {
    const alias: PlaceAlias = {
      id: 'alias',
      listId: 'list',
      placeId: 'place',
      receiptName: 'COCA COLA 2L',
      normalizedReceiptName: 'coca cola 2l',
      itemId: 'coke-item',
      useCount: 2,
      lastUsedAt: null,
    };
    const catalogEntry: CatalogEntry = {
      id: 'coke-item',
      listId: 'list',
      name: 'Coca-Cola',
      normalizedName: 'coca-cola',
      barcode: null,
      brand: 'Coca-Cola',
      imageUrl: null,
      lastIsleId: 'drinks',
      lastQuantity: { value: 2, unit: 'l' },
      product: null,
      useCount: 2,
      lastUsedAt: null,
    };
    const review = buildReviewLines(
      [line('COCA COLA 2L')],
      [purchase('coke', 'Coca-Cola', { isleId: 'drinks' })],
      [alias],
      [catalogEntry],
    );

    expect(review[0]).toMatchObject({
      itemId: 'coke',
      name: 'Coca-Cola',
      sourceName: 'COCA COLA 2L',
      brand: 'Coca-Cola',
      isleId: 'drinks',
    });
  });

  it('applies an alias to an unmatched line so the next receipt is prefilled', () => {
    const alias: PlaceAlias = {
      id: 'alias',
      listId: 'list',
      placeId: 'place',
      receiptName: 'COCA COLA 2L',
      normalizedReceiptName: 'coca cola 2l',
      itemId: 'coke-item',
      useCount: 1,
      lastUsedAt: null,
    };
    const catalogEntry: CatalogEntry = {
      id: 'coke-item',
      listId: 'list',
      name: 'Coca-Cola',
      normalizedName: 'coca-cola',
      barcode: null,
      brand: 'Coca-Cola',
      imageUrl: null,
      lastIsleId: 'drinks',
      lastQuantity: { value: 2, unit: 'l' },
      product: null,
      useCount: 1,
      lastUsedAt: null,
    };
    const review = buildReviewLines([line('COCA COLA 2L')], [], [alias], [catalogEntry]);

    expect(review[0]).toMatchObject({
      itemId: null,
      name: 'Coca-Cola',
      sourceName: 'COCA COLA 2L',
      brand: 'Coca-Cola',
      isleId: 'drinks',
    });
  });

  it('fills missing details from the list history when the receipt has none', () => {
    const history: CatalogEntry = {
      id: 'bread',
      listId: 'list',
      name: 'Bread',
      normalizedName: 'bread',
      barcode: '4006381333931',
      brand: 'Bakery',
      imageUrl: 'https://example.test/bread.jpg',
      lastIsleId: 'bakery',
      lastQuantity: { value: 2, unit: 'unit' },
      product: {
        barcode: '4006381333931',
        name: 'Bread',
        brand: 'Bakery',
        imageUrl: 'https://example.test/bread.jpg',
        nutriScore: null,
        novaGroup: null,
        allergens: [],
        ingredients: null,
        quantityLabel: null,
        nutrition: null,
      },
      useCount: 3,
      lastUsedAt: null,
    };

    const review = buildReviewLines([line('Bread')], [], [], [history]);

    expect(review[0]).toMatchObject({
      name: 'Bread',
      brand: 'Bakery',
      isleId: 'bakery',
    });
    expect(review[0]?.product?.imageUrl).toBe('https://example.test/bread.jpg');
  });
});

describe('planPurchaseChanges', () => {
  it('updates a matched purchase when its quantity or unit differs', () => {
    const milk = purchase('milk', 'Milk');
    const review = buildReviewLines([line('Milk 1L', { quantity: 2, unit: 'L' })], [milk]);

    expect(planPurchaseChanges(review, [milk], {})).toEqual([
      {
        kind: 'update',
        itemId: 'milk',
        draft: {
          name: 'Milk',
          isleId: 'dairy',
          quantity: { value: 2, unit: 'l' },
          brand: null,
          product: null,
        },
      },
    ]);
  });

  it('adds unmatched receipt lines as bought items and skips discounts', () => {
    const review = buildReviewLines(
      [line('Bread', { brand: 'Bakery', lineTotal: 7 }), line('Discount', { lineTotal: -2 })],
      [],
    );

    expect(planPurchaseChanges(review, [], {})).toEqual([
      {
        kind: 'add',
        draft: {
          name: 'Bread',
          isleId: null,
          quantity: { value: 1, unit: 'unit' },
          brand: 'Bakery',
          product: null,
        },
      },
    ]);
  });

  it('reverts a missing purchase only when the user says it was not bought', () => {
    const eggs = purchase('eggs', 'Eggs');
    const review = buildReviewLines([line('Milk')], [purchase('milk', 'Milk'), eggs]);

    expect(unmatchedPurchases([purchase('milk', 'Milk'), eggs], review)).toEqual([eggs]);
    expect(planPurchaseChanges(review, [purchase('milk', 'Milk'), eggs], { eggs: false })).toEqual([
      { kind: 'revert', itemId: 'eggs' },
    ]);
    expect(planPurchaseChanges(review, [purchase('milk', 'Milk'), eggs], { eggs: true })).toEqual(
      [],
    );
  });

  it('leaves a purchase untouched when the receipt matches it exactly', () => {
    const milk = purchase('milk', 'Milk');
    const review = buildReviewLines([line('Milk')], [milk]);

    expect(planPurchaseChanges(review, [milk], {})).toEqual([]);
  });
});
