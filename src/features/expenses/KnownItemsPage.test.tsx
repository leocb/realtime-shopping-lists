import { describe, expect, it, vi } from 'vitest';
import type { ReactNode } from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../components/toast/ToastProvider';
import '../../i18n';
import { KnownItemsPage } from './KnownItemsPage';
import type { ListCard } from '../lists/types';
import type { CatalogEntry } from '../items/types';
import type { PlaceAlias } from './types';

const mocks = vi.hoisted(() => ({
  deleteAlias: vi.fn(),
  deleteAliasesForItem: vi.fn(),
  deleteCatalog: vi.fn(),
  suppress: vi.fn(),
}));

const entry: CatalogEntry = {
  id: 'coke',
  listId: 'list',
  name: 'Coca-Cola',
  normalizedName: 'coca-cola',
  barcode: '4006381333931',
  brand: 'Coca-Cola',
  imageUrl: null,
  lastIsleId: 'drinks',
  lastQuantity: { value: 2, unit: 'l' },
  product: null,
  useCount: 2,
  lastUsedAt: null,
};

const aliases: PlaceAlias[] = [
  {
    id: 'alias-a',
    listId: 'list',
    placeId: 'place-a',
    receiptName: 'COCA COLA 2L',
    normalizedReceiptName: 'coca cola 2l',
    itemId: 'coke',
    useCount: 1,
    lastUsedAt: null,
  },
  {
    id: 'alias-b',
    listId: 'list',
    placeId: 'place-b',
    receiptName: 'COCA COLA',
    normalizedReceiptName: 'coca cola',
    itemId: 'coke',
    useCount: 2,
    lastUsedAt: null,
  },
];

const card: ListCard = {
  list: {
    id: 'list',
    createdBy: 'u',
    name: 'Groceries',
    emoji: '🛒',
    isles: [{ id: 'drinks', name: 'Drinks', emoji: '🥤' }],
    currency: 'BRL',
    suppressedNames: [],
    lastActivityAt: null,
    createdAt: null,
    updatedAt: null,
  },
  membership: {
    uid: 'u',
    listId: 'list',
    displayName: 'Ana',
    photoUrl: null,
    joinedAt: null,
    lastUsedAt: null,
    archivedAt: null,
    muted: false,
  },
  places: [
    {
      id: 'place-a',
      listId: 'list',
      cnpj: '47508411008300',
      name: 'Store A',
      archivedAt: null,
      lastUsedAt: null,
      createdBy: 'u',
      createdAt: null,
      updatedAt: null,
    },
    {
      id: 'place-b',
      listId: 'list',
      cnpj: null,
      name: 'Store B',
      archivedAt: null,
      lastUsedAt: null,
      createdBy: 'u',
      createdAt: null,
      updatedAt: null,
    },
  ],
};

vi.mock('react-router-dom', () => ({
  Link: ({ children }: { children: ReactNode }) => <a>{children}</a>,
  useParams: () => ({ listId: 'list' }),
}));

vi.mock('../auth/auth-context', () => ({
  useAuth: () => ({
    user: { uid: 'u', displayName: 'Ana' },
    profile: { displayName: 'Ana' },
    loading: false,
    profileLoading: false,
  }),
}));

vi.mock('../lists/list-service', () => ({
  fetchListCard: () => Promise.resolve(card),
  setSuppressedName: mocks.suppress,
}));

vi.mock('../items/use-list-items', () => ({
  useListCatalog: () => [entry],
}));

vi.mock('./use-list-aliases', () => ({
  useListAliases: () => aliases,
}));

vi.mock('./alias-service', () => ({
  deletePlaceAlias: mocks.deleteAlias,
  deletePlaceAliasesForItem: mocks.deleteAliasesForItem,
}));

vi.mock('../items/item-service', () => ({
  updateCatalogEntry: vi.fn(),
  removeCatalogEntry: mocks.deleteCatalog,
  dissociateCatalogBarcode: vi.fn(),
}));

describe('KnownItemsPage', () => {
  it('lists every place association and unlinks one directly', async () => {
    render(
      <ToastProvider>
        <KnownItemsPage />
      </ToastProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Coca-Cola/ }));
    expect(screen.getAllByText(/COCA COLA 2L/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/COCA COLA/).length).toBeGreaterThan(0);

    fireEvent.click(screen.getByRole('button', { name: 'Unlink COCA COLA 2L' }));

    await waitFor(() => expect(mocks.deleteAlias).toHaveBeenCalledWith('alias-a'));
  });

  it('deletes the known item without touching items or reports', async () => {
    render(
      <ToastProvider>
        <KnownItemsPage />
      </ToastProvider>,
    );

    fireEvent.click(await screen.findByRole('button', { name: /Coca-Cola/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete known item' }));
    fireEvent.click(screen.getByRole('button', { name: 'Delete known item' }));

    await waitFor(() => expect(mocks.deleteCatalog).toHaveBeenCalledWith('coke'));
    expect(mocks.deleteAliasesForItem).toHaveBeenCalledWith('list', 'coke');
    expect(mocks.suppress).toHaveBeenCalledWith('list', 'coca-cola', true);
  });
});
