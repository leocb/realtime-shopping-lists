import i18n from '../../i18n';

export function defaultCurrency(): 'USD' | 'BRL' {
  return i18n.language.toLowerCase().startsWith('pt') ? 'BRL' : 'USD';
}

export function formatCurrency(value: number, currency: string): string {
  return new Intl.NumberFormat(i18n.language, { style: 'currency', currency }).format(value);
}
