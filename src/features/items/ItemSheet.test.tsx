import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../components/toast/ToastProvider';
import '../../i18n';
import { ItemSheet } from './ItemSheet';
import type { Item, ProductInfo } from './types';

const mocks = vi.hoisted(() => ({
  lookupBarcodeRemote: vi.fn(),
}));

vi.mock('./barcode-service', () => ({
  lookupBarcodeRemote: mocks.lookupBarcodeRemote,
}));

const product = (overrides: Partial<ProductInfo> = {}): ProductInfo => ({
  barcode: '7500435141819',
  name: 'Deodorant',
  brand: 'Old brand',
  imageUrl: null,
  nutriScore: null,
  novaGroup: null,
  allergens: [],
  ingredients: null,
  quantityLabel: null,
  nutrition: null,
  ...overrides,
});

const item = (overrides: Partial<Item> = {}): Item => ({
  id: 'item-1',
  listId: 'list-1',
  isleId: null,
  name: 'Deodorant',
  normalizedName: 'deodorant',
  brand: 'Typed brand',
  quantity: { value: 1, unit: 'unit' },
  status: 'active',
  boughtAt: null,
  boughtBy: null,
  boughtByName: null,
  createdBy: 'u',
  createdByName: 'Ana',
  product: product(),
  createdAt: null,
  updatedAt: null,
  ...overrides,
});

function renderSheet(nextItem: Item) {
  return render(
    <ToastProvider>
      <ItemSheet
        isles={[]}
        catalog={[]}
        item={nextItem}
        onClose={() => undefined}
        onSubmit={async () => undefined}
      />
    </ToastProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('ItemSheet barcode', () => {
  it('shows the barcode above the product card with a refresh action', async () => {
    mocks.lookupBarcodeRemote.mockResolvedValue(product({ brand: 'New brand' }));
    renderSheet(item());

    expect(screen.getByText('7500435141819')).toBeInTheDocument();
    expect(screen.getByText('Old brand')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Refresh' }));

    await waitFor(() =>
      expect(mocks.lookupBarcodeRemote).toHaveBeenCalledWith('7500435141819', 'en-US'),
    );
    expect(await screen.findByText('New brand')).toBeInTheDocument();
  });

  it('hides the barcode row when the product has no barcode', () => {
    renderSheet(item({ product: product({ barcode: '' }) }));

    expect(screen.queryByText('Barcode')).not.toBeInTheDocument();
  });
});
