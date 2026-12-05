import type { Unit } from './types';

const DECIMAL_UNITS: ReadonlySet<Unit> = new Set(['l', 'kg']);

export function stepForUnit(unit: Unit): number {
  return DECIMAL_UNITS.has(unit) ? 0.1 : 1;
}
