import type { Unit } from './types';

const DECIMAL_UNITS: ReadonlySet<Unit> = new Set(['l', 'kg']);

const UNIT_ALIASES: Record<string, Unit> = {
  un: 'unit',
  und: 'unit',
  unit: 'unit',
  units: 'unit',
  each: 'unit',
  pc: 'unit',
  pcs: 'unit',
  piece: 'unit',
  pieces: 'unit',
  pack: 'pack',
  package: 'pack',
  pkg: 'pack',
  dozen: 'dozen',
  dz: 'dozen',
  ml: 'ml',
  l: 'l',
  lt: 'l',
  liter: 'l',
  litre: 'l',
  g: 'g',
  gr: 'g',
  gram: 'g',
  grams: 'g',
  kg: 'kg',
  kilo: 'kg',
  kilogram: 'kg',
  kilograms: 'kg',
};

export function stepForUnit(unit: Unit): number {
  return DECIMAL_UNITS.has(unit) ? 0.1 : 1;
}

export function unitFromReceipt(value: string | null | undefined, fallback: Unit): Unit {
  if (!value) return fallback;
  const normalized = value.trim().toLowerCase().replace(/\.$/, '');
  return UNIT_ALIASES[normalized] ?? fallback;
}
