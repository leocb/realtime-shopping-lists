import { findGtin } from './gtin';

export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function placeAliasKey(receiptName: string): string {
  const gtin = findGtin(receiptName);
  let cleaned = receiptName;
  if (gtin) {
    const pattern = new RegExp(gtin.split('').join('[\\s-]*'), 'g');
    cleaned = cleaned.replace(pattern, ' ');
  }
  const alias = cleaned.replace(/[^\p{L}\p{N}]+/gu, ' ');
  return normalizeName(alias) || normalizeName(receiptName);
}

export function formatQuantity(value: number, unitLabel: string, locale?: string): string {
  const formattedValue = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  return `${formattedValue} ${unitLabel}`;
}

function hashCode(value: string): string {
  let hash = 2166136261;
  for (let index = 0; index < value.length; index += 1) {
    hash ^= value.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(36);
}

export function placeAliasDocId(listId: string, placeId: string, identity: string): string {
  const safe = identity
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 48);
  return `${listId}_${placeId}_alias_${safe || 'name'}_${hashCode(identity)}`;
}
