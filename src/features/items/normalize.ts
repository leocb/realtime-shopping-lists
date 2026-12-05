export function normalizeName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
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

export function productDocId(listId: string, identity: string): string {
  const safe = identity
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 32);
  return `${listId}_${safe || 'item'}_${hashCode(identity)}`;
}
