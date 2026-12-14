import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { Select } from './Select';

const options = [
  { value: 'a', label: 'Option A' },
  { value: 'b', label: 'Option B' },
];

describe('Select', () => {
  it('renders the listbox in a fixed portal outside a clipping container', () => {
    const onChange = vi.fn();
    const { container } = render(
      <div style={{ overflow: 'hidden' }}>
        <Select value="a" options={options} onChange={onChange} ariaLabel="Test" />
      </div>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Test' }));

    const listbox = screen.getByRole('listbox', { name: 'Test' });
    expect(container.contains(listbox)).toBe(false);
    expect(document.body.contains(listbox)).toBe(true);
    expect(listbox).toHaveStyle({ position: 'fixed' });

    fireEvent.click(screen.getByRole('button', { name: 'Option B' }));
    expect(onChange).toHaveBeenCalledWith('b');
    expect(screen.queryByRole('listbox', { name: 'Test' })).not.toBeInTheDocument();
  });
});
