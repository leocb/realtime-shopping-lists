import { normalizeCnpj } from '../places/cnpj';
import type { ReceiptExtraction, ReceiptLine } from './types';

export type NfceApiItem = {
  descricao_capturada?: string | null;
  descricao_padrao?: string | null;
  quantidade?: number | null;
  unidade?: string | null;
  valor_unitario?: number | null;
  valor_total_item?: number | null;
};

export type NfceApiPayload = {
  status?: string;
  message?: string;
  lancamento?: {
    valor_total_nota?: number | null;
    valor_desconto?: number | null;
    qtd_itens?: number | null;
    emitente?: string | null;
    cnpj_emitente?: string | null;
    cnpj_emitente_limpo?: string | null;
  } | null;
  itens?: NfceApiItem[] | null;
};

function roundMoney(value: number): number {
  return Math.round(value * 100) / 100;
}

export function mapNfcePayload(payload: NfceApiPayload): ReceiptExtraction | null {
  const items = Array.isArray(payload.itens) ? payload.itens : [];
  const lines: ReceiptLine[] = [];

  for (const item of items) {
    const name = (item.descricao_padrao || item.descricao_capturada || '').trim();
    if (!name) continue;

    const quantity = Math.max(0.001, Number(item.quantidade) || 1);
    const lineTotal = roundMoney(Number(item.valor_total_item) || 0);
    const unitPrice = Number(item.valor_unitario) || (lineTotal > 0 ? lineTotal / quantity : 0);

    lines.push({
      name,
      quantity,
      unit: item.unidade || 'unit',
      unitPrice: roundMoney(unitPrice),
      lineTotal,
      brand: null,
      barcode: null,
    });
  }

  if (lines.length === 0) return null;

  const lineSum = roundMoney(lines.reduce((sum, line) => sum + line.lineTotal, 0));
  const reportedTotal = Number(payload.lancamento?.valor_total_nota);
  const total =
    Number.isFinite(reportedTotal) && reportedTotal > 0 ? roundMoney(reportedTotal) : lineSum;
  const adjustment = roundMoney(total - lineSum);

  if (Math.abs(adjustment) >= 0.01) {
    lines.push({
      name: adjustment < 0 ? 'Desconto' : 'Acréscimo',
      quantity: 1,
      unit: 'unit',
      unitPrice: adjustment,
      lineTotal: adjustment,
      brand: null,
      barcode: null,
    });
  }

  return {
    currency: 'BRL',
    total,
    tax: 0,
    tip: 0,
    lines,
    photosDeleted: true,
    source: 'nfce',
    placeCnpj:
      normalizeCnpj(payload.lancamento?.cnpj_emitente_limpo) ??
      normalizeCnpj(payload.lancamento?.cnpj_emitente),
    placeName: payload.lancamento?.emitente?.trim() || null,
  };
}
