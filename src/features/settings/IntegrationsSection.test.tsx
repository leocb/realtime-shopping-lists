import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { ToastProvider } from '../../components/toast/ToastProvider';
import '../../i18n';
import { IntegrationsSection } from './IntegrationsSection';

const mocks = vi.hoisted(() => ({
  profile: {
    hasBarcodeReportKey: false,
    hasGoUpcKey: false,
    nfcePricingEnabled: false,
  },
  saveIntegrationKeys: vi.fn(),
  removeBarcodeReportKey: vi.fn(),
  removeGoUpcKey: vi.fn(),
  saveNfcePricing: vi.fn(),
}));

vi.mock('../auth/auth-context', () => ({
  useAuth: () => ({ user: { uid: 'u' }, profile: mocks.profile }),
}));

vi.mock('./integration-service', () => ({
  saveIntegrationKeys: mocks.saveIntegrationKeys,
  removeBarcodeReportKey: mocks.removeBarcodeReportKey,
  removeGoUpcKey: mocks.removeGoUpcKey,
  saveNfcePricing: mocks.saveNfcePricing,
}));

function renderSection() {
  return render(
    <ToastProvider>
      <IntegrationsSection />
    </ToastProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.profile.hasBarcodeReportKey = false;
  mocks.profile.hasGoUpcKey = false;
  mocks.profile.nfcePricingEnabled = false;
});

describe('IntegrationsSection', () => {
  it('links each key description to the page that issues the key', () => {
    renderSection();

    expect(screen.getByRole('heading', { name: 'Barcode Scan Integrations' })).toBeInTheDocument();
    const barcodeLink = screen.getByRole('link', {
      name: 'Get a key for BarcodeReport API key',
    });
    const goUpcLink = screen.getByRole('link', { name: 'Get a key for Go-UPC API key' });
    expect(screen.getByText(/The API keys below are optional/)).toBeInTheDocument();
    expect(barcodeLink).toHaveAttribute('href', 'https://barcodereport.com/register');
    expect(goUpcLink).toHaveAttribute('href', 'https://go-upc.com/account/sign-up');
  });

  it('hides the input of a saved key and only offers delete', () => {
    mocks.profile.hasBarcodeReportKey = true;
    mocks.removeBarcodeReportKey.mockResolvedValue(undefined);
    renderSection();

    expect(screen.queryByLabelText('BarcodeReport API key')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Delete the BarcodeReport API key' }));

    expect(mocks.removeBarcodeReportKey).toHaveBeenCalledWith('u');
  });

  it('saves a pasted key when the field loses focus', async () => {
    mocks.saveIntegrationKeys.mockResolvedValue(undefined);
    renderSection();

    fireEvent.change(screen.getByLabelText('BarcodeReport API key'), {
      target: { value: 'br-key' },
    });
    fireEvent.blur(screen.getByLabelText('BarcodeReport API key'));

    await waitFor(() =>
      expect(mocks.saveIntegrationKeys).toHaveBeenCalledWith('u', { barcodeReportKey: 'br-key' }),
    );
  });

  it('turns NFCe pricing on through the switch', async () => {
    mocks.saveNfcePricing.mockResolvedValue(undefined);
    renderSection();

    const toggle = screen.getByRole('switch', { name: 'Use São Paulo NFCe for pricing' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    fireEvent.click(toggle);

    await waitFor(() => expect(mocks.saveNfcePricing).toHaveBeenCalledWith('u', true));
    expect(toggle).toHaveAttribute('aria-checked', 'true');
  });
});
