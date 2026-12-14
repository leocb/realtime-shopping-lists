import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from '../../components/toast/ToastProvider';
import '../../i18n';
import { AddItemBar } from './AddItemBar';
import type { CatalogEntry } from './types';

const catalog: CatalogEntry[] = [
  {
    id: 'milk',
    listId: 'list',
    name: 'Milk',
    normalizedName: 'milk',
    barcode: null,
    brand: 'Dairy Co',
    imageUrl: null,
    lastIsleId: 'dairy',
    lastQuantity: { value: 2, unit: 'l' },
    product: null,
    useCount: 3,
    lastUsedAt: null,
  },
];

describe('AddItemBar', () => {
  it('adds the typed name without picking the first suggestion', () => {
    const onOpen = vi.fn();
    render(
      <ToastProvider>
        <AddItemBar
          listId="list"
          catalog={catalog}
          isles={[]}
          suppressedNames={[]}
          onOpen={onOpen}
          onScanned={vi.fn()}
        />
      </ToastProvider>,
    );

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Mil' } });
    expect(screen.getByRole('list', { name: 'Suggestions' })).toBeInTheDocument();

    fireEvent.submit(input.closest('form') as HTMLFormElement);

    expect(onOpen).toHaveBeenCalledWith('Mil', null);
  });

  it('uses a suggestion only after the user taps it', () => {
    const onOpen = vi.fn();
    render(
      <ToastProvider>
        <AddItemBar
          listId="list"
          catalog={catalog}
          isles={[]}
          suppressedNames={[]}
          onOpen={onOpen}
          onScanned={vi.fn()}
        />
      </ToastProvider>,
    );

    const input = screen.getByRole('textbox');
    fireEvent.change(input, { target: { value: 'Mil' } });
    fireEvent.click(screen.getByRole('button', { name: /^Milk/ }));

    expect(onOpen).toHaveBeenCalledWith('Milk', catalog[0]);
  });
});
