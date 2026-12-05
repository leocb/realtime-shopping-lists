import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it } from 'vitest';
import App from './App';
import i18n from './i18n';

afterEach(async () => {
  await i18n.changeLanguage('en-US');
  document.documentElement.dataset['theme'] = 'light';
});

describe('app shell', () => {
  it('renders the localized tagline', () => {
    render(<App />);
    expect(screen.getByText('Plan together. Shop together.')).toBeInTheDocument();
  });

  it('switches language without a reload', async () => {
    const user = userEvent.setup();
    render(<App />);

    await user.selectOptions(screen.getByLabelText('Change language'), 'pt-BR');

    expect(await screen.findByText('Planejem juntos. Comprem juntos.')).toBeInTheDocument();
  });

  it('cycles the theme to dark', async () => {
    const user = userEvent.setup();
    render(<App />);

    const toggle = screen.getByRole('button', { name: 'Change theme' });
    await user.click(toggle);
    await user.click(toggle);

    await waitFor(() => expect(document.documentElement.dataset['theme']).toBe('dark'));
  });
});
