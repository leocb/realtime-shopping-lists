import type { DocumentData } from 'firebase/firestore';
import type { UserProfile } from './types';

export function mapProfile(data: DocumentData): UserProfile {
  return {
    displayName: typeof data.displayName === 'string' ? data.displayName : '',
    photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : null,
    photoPath: typeof data.photoPath === 'string' ? data.photoPath : null,
    locale: typeof data.locale === 'string' ? data.locale : null,
    theme: typeof data.theme === 'string' ? data.theme : null,
    hasBarcodeReportKey: data.hasBarcodeReportKey === true,
    hasGoUpcKey: data.hasGoUpcKey === true,
    nfcePricingEnabled: data.nfcePricingEnabled === true,
    notificationsEnabled: data.notificationsEnabled !== false,
    placeModelVersion: typeof data.placeModelVersion === 'number' ? data.placeModelVersion : 0,
  };
}
