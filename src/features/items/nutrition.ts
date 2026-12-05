export const DAILY_VALUES: Record<string, number> = {
  energyKcal: 2000,
  fat: 78,
  saturatedFat: 20,
  carbohydrates: 275,
  sugars: 50,
  proteins: 50,
  salt: 5,
};

export function dailyValuePercent(key: string, value: number): number | null {
  const reference = DAILY_VALUES[key];
  if (!reference || !Number.isFinite(value)) return null;
  return Math.round((value / reference) * 100);
}
