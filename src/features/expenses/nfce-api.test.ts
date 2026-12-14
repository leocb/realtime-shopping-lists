import { describe, expect, it } from 'vitest';
import { mapNfcePayload } from './nfce-api';

describe('mapNfcePayload', () => {
  it('maps items and adds the discount line so the lines match the paid total', () => {
    const extraction = mapNfcePayload({
      status: 'ok',
      lancamento: { valor_total_nota: 91.94, valor_desconto: 6, qtd_itens: 2 },
      itens: [
        {
          descricao_padrao: 'ARROZ',
          quantidade: 2,
          unidade: 'UN',
          valor_unitario: 25,
          valor_total_item: 50,
        },
        {
          descricao_padrao: 'FEIJAO',
          quantidade: 1.653,
          unidade: 'KG',
          valor_unitario: 29,
          valor_total_item: 47.94,
        },
      ],
    });

    expect(extraction?.currency).toBe('BRL');
    expect(extraction?.total).toBe(91.94);
    expect(extraction?.source).toBe('nfce');
    expect(extraction?.lines).toHaveLength(3);
    expect(extraction?.lines[1]).toMatchObject({
      name: 'FEIJAO',
      quantity: 1.653,
      unit: 'KG',
      unitPrice: 29,
      lineTotal: 47.94,
    });
    expect(extraction?.lines[2]).toMatchObject({
      name: 'Desconto',
      quantity: 1,
      unitPrice: -6,
      lineTotal: -6,
    });

    if (!extraction) throw new Error('expected an extraction');
    const sum =
      Math.round(extraction.lines.reduce((total, line) => total + line.lineTotal, 0) * 100) / 100;
    expect(sum).toBe(extraction.total);
  });

  it('uses the captured description when the normalized one is missing', () => {
    const extraction = mapNfcePayload({
      lancamento: { valor_total_nota: 10 },
      itens: [
        {
          descricao_capturada: 'CAFE',
          quantidade: 1,
          unidade: 'UN',
          valor_unitario: 10,
          valor_total_item: 10,
        },
      ],
    });

    expect(extraction?.lines[0]?.name).toBe('CAFE');
  });

  it('rejects an empty extraction', () => {
    expect(mapNfcePayload({ status: 'error', itens: [] })).toBe(null);
    expect(mapNfcePayload({})).toBe(null);
  });
});
