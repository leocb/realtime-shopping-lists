import type { DocumentData } from 'firebase/firestore';
import type { UserProfile } from './types';

export function mapProfile(data: DocumentData): UserProfile {
  const provider = data.barcodeProvider;
  return {
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : null,
    photoPath: typeof data.photoPath === 'string' ? data.photoPath : null,
    locale: typeof data.locale === 'string' ? data.locale : null,
    theme: typeof data.theme === 'string' ? data.theme : null,
    barcodeProvider: provider === 'barcodereport' ? 'barcodereport' : 'openfoodfacts',
    hasOpenRouterKey: data.hasOpenRouterKey === true,
    hasBarcodeReportKey: data.hasBarcodeReportKey === true,
    notificationsEnabled: data.notificationsEnabled !== false,
  };
}
