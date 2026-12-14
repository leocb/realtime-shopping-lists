import { describe, expect, it } from 'vitest';
import { mapProfile } from './map-profile';

describe('mapProfile', () => {
  it('enables NFCe pricing only when the stored flag is true', () => {
    expect(mapProfile({ nfcePricingEnabled: true }).nfcePricingEnabled).toBe(true);
    expect(mapProfile({}).nfcePricingEnabled).toBe(false);
    expect(mapProfile({ nfcePricingEnabled: 'true' }).nfcePricingEnabled).toBe(false);
  });

  it('mirrors each saved integration key independently', () => {
    const both = mapProfile({ hasBarcodeReportKey: true, hasGoUpcKey: true });
    expect(both.hasBarcodeReportKey).toBe(true);
    expect(both.hasGoUpcKey).toBe(true);

    const goUpcOnly = mapProfile({ hasGoUpcKey: true });
    expect(goUpcOnly.hasBarcodeReportKey).toBe(false);
    expect(goUpcOnly.hasGoUpcKey).toBe(true);
  });
});
