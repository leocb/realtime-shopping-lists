import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../components/toast/ToastProvider';
import '../../i18n';
import { ItemsPanel } from './ItemsPanel';
import type { Item } from './types';

const mocks = vi.hoisted(() => ({
  items: [] as Array<Record<string, unknown>>,
  addItem: vi.fn(),
  buyItem: vi.fn(),
  removeItem: vi.fn(),
  restoreItem: vi.fn(),
  undoPurchase: vi.fn(),
  updateItem: vi.fn(),
  upsertCatalogEntry: vi.fn(),
  pushSheetEntry: vi.fn(),
  popSheetEntry: vi.fn(),
}));

vi.mock('./use-list-items', () => ({
  useListItems: () => ({ items: mocks.items as unknown as Item[], loading: false }),
  useListCatalog: () => [],
}));

vi.mock('../members/use-list-members', () => ({
  useListMembers: () => [],
}));

vi.mock('../auth/auth-context', () => ({
  useAuth: () => ({
    user: { uid: 'u', displayName: 'Ana', email: 'ana@example.com' },
    profile: { displayName: 'Ana' },
    loading: false,
    profileLoading: false,
  }),
}));

vi.mock('./item-service', () => ({
  addItem: mocks.addItem,
  buyItem: mocks.buyItem,
  findCatalogEntry: () => null,
  removeItem: mocks.removeItem,
  restoreItem: mocks.restoreItem,
  undoPurchase: mocks.undoPurchase,
  updateItem: mocks.updateItem,
  upsertCatalogEntry: mocks.upsertCatalogEntry,
}));

vi.mock('./AddItemBar', () => ({
  AddItemBar: () => null,
}));

vi.mock('../expenses/expense-service', () => ({
  subscribeReports: () => () => undefined,
}));

vi.mock('./ItemSheet', () => ({
  ItemSheet: ({ item }: { item?: Item | null }) => (
    <div data-testid="item-sheet">{item?.name ?? 'new'}</div>
  ),
}));

vi.mock('../../lib/back-close', () => ({
  pushSheetEntry: mocks.pushSheetEntry,
  popSheetEntry: mocks.popSheetEntry,
}));

const boughtAtDate = new Date('2026-12-10T12:00:00');
const boughtAt = {
  toDate: () => boughtAtDate,
  toMillis: () => boughtAtDate.getTime(),
} as unknown as NonNullable<Item['boughtAt']>;

const boughtItem: Item = {
  id: 'milk',
  listId: 'list',
  isleId: 'dairy',
  name: 'Milk',
  normalizedName: 'milk',
  brand: 'Dairy Co',
  quantity: { value: 2, unit: 'l' },
  status: 'bought',
  boughtAt,
  boughtBy: 'u',
  boughtByName: 'Ana',
  createdBy: 'u',
  createdByName: 'Ana',
  product: null,
  createdAt: null,
  updatedAt: null,
};

const activeItem: Item = {
  id: 'pasta',
  listId: 'list',
  isleId: 'dairy',
  name: 'Pasta',
  normalizedName: 'pasta',
  brand: null,
  quantity: { value: 1, unit: 'unit' },
  status: 'active',
  boughtAt: null,
  boughtBy: null,
  boughtByName: null,
  createdBy: 'u',
  createdByName: 'Ana',
  product: null,
  createdAt: null,
  updatedAt: null,
};

const isles = [{ id: 'dairy', name: 'Dairy', emoji: '🥛' }];

function renderPanel() {
  return render(
    <ToastProvider>
      <ItemsPanel listId="list" isles={isles} suppressedNames={[]} />
    </ToastProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ItemsPanel history', () => {
  it('starts collapsed and opens the item editor when a bought item is tapped', () => {
    mocks.items = [boughtItem as unknown as Record<string, unknown>];
    renderPanel();

    const header = screen.getByRole('button', { name: /History/ });
    expect(header).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Milk')).not.toBeInTheDocument();

    fireEvent.click(header);
    expect(screen.getByRole('button', { name: /History/ })).toHaveAttribute(
      'aria-expanded',
      'true',
    );

    fireEvent.click(screen.getByText('Milk'));
    expect(screen.getByTestId('item-sheet')).toHaveTextContent('Milk');
  });

  it('opens the delete confirmation from an active row', () => {
    mocks.items = [activeItem as unknown as Record<string, unknown>];
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Delete this item?' })).toBeInTheDocument();
  });

  it('copies a bought item back to the active list', async () => {
    mocks.items = [boughtItem as unknown as Record<string, unknown>];
    mocks.addItem.mockClear();
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: /History/ }));
    fireEvent.click(screen.getByRole('button', { name: /Add to list/i }));

    await waitFor(() => expect(mocks.addItem).toHaveBeenCalledTimes(1));
    expect(mocks.addItem).toHaveBeenCalledWith(
      'list',
      {
        name: 'Milk',
        isleId: 'dairy',
        quantity: { value: 2, unit: 'l' },
        brand: 'Dairy Co',
        product: null,
      },
      { uid: 'u', displayName: 'Ana' },
    );
  });

  it('offers Undo after buying and returns the item to the list', async () => {
    mocks.items = [activeItem as unknown as Record<string, unknown>];
    mocks.buyItem.mockResolvedValue(undefined);
    mocks.undoPurchase.mockResolvedValue(undefined);
    vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Buy Pasta' }));

    await waitFor(() => expect(mocks.buyItem).toHaveBeenCalledWith('pasta', expect.anything()));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(mocks.undoPurchase).toHaveBeenCalledWith('pasta'));
  });

  it('offers Undo after removing and recreates the item', async () => {
    mocks.items = [activeItem as unknown as Record<string, unknown>];
    mocks.removeItem.mockResolvedValue(undefined);
    mocks.restoreItem.mockResolvedValue(undefined);
    renderPanel();

    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete item' }));

    await waitFor(() => expect(mocks.removeItem).toHaveBeenCalledWith('pasta'));
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }));

    await waitFor(() => expect(mocks.restoreItem).toHaveBeenCalledWith(activeItem));
    expect(await screen.findByText('Item restored.')).toBeInTheDocument();
  });
});
