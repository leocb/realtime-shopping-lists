import { afterEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { ToastProvider } from './ToastProvider';
import { useToast } from './toast-context';

function Trigger() {
  const toast = useToast();
  return (
    <button
      type="button"
      onClick={() => {
        toast.show('Item added.');
        toast.show('Item added.');
      }}
    >
      Show toast
    </button>
  );
}

afterEach(() => {
  if (vi.isFakeTimers()) vi.runOnlyPendingTimers();
  vi.useRealTimers();
});

describe('ToastProvider', () => {
  it('does not stack the same message twice', () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Show toast' }));

    expect(screen.getAllByText('Item added.')).toHaveLength(1);
  });

  it('runs the action and dismisses the toast', () => {
    const onAction = vi.fn();

    function ActionTrigger() {
      const toast = useToast();
      return (
        <button
          type="button"
          onClick={() => toast.show('Item removed.', { action: { label: 'Undo', onAction } })}
        >
          Remove
        </button>
      );
    }

    render(
      <ToastProvider>
        <ActionTrigger />
      </ToastProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
    expect(screen.getByText('Item removed.').parentElement).toHaveClass('pointer-events-auto');
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    expect(onAction).toHaveBeenCalledTimes(1);
    expect(screen.queryByText('Item removed.')).not.toBeInTheDocument();
  });
});
