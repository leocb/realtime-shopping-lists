export type UserProfile = {
  displayName: string;
  photoUrl: string | null;
  photoPath: string | null;
  locale: string | null;
  theme: string | null;
  barcodeProvider: 'openfoodfacts' | 'barcodereport';
  hasOpenRouterKey: boolean;
  hasBarcodeReportKey: boolean;
  notificationsEnabled: boolean;
};

export function hasCompletedProfile(profile: UserProfile | null): boolean {
  return Boolean(profile?.displayName?.trim());
}
