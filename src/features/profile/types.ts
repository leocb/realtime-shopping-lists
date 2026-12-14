export type UserProfile = {
  displayName: string;
  photoUrl: string | null;
  photoPath: string | null;
  locale: string | null;
  theme: string | null;
  hasBarcodeReportKey: boolean;
  hasGoUpcKey: boolean;
  nfcePricingEnabled: boolean;
  notificationsEnabled: boolean;
  placeModelVersion: number;
};

export function hasCompletedProfile(profile: UserProfile | null): boolean {
  return Boolean(profile?.displayName?.trim());
}
