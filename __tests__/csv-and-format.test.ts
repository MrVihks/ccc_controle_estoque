import { describe, expect, it } from 'vitest';
import { buildCsv } from '@/lib/utils/csv';
import {
  formatCurrency,
  formatDateBR,
  formatQuantity,
} from '@/lib/utils/format';

describe('Exportação CSV e Formatação pt-BR', () => {
  it('gera CSV com BOM UTF-8, separador ponto-e-vírgula e escape adequado', () => {
    const csv = buildCsv(
      ['Produto', 'Observação'],
      [['Aveia; Orgânica', 'Pacote "500g"']]
    );

    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('"Aveia; Orgânica";"Pacote ""500g"""');
  });

  it('formata datas YYYY-MM-DD sem deslocamento de fuso horário', () => {
    expect(formatDateBR('2026-12-25')).toBe('25/12/2026');
    expect(formatDateBR(null)).toBe('—');
  });

  it('formata quantidades e moeda em pt-BR', () => {
    expect(formatQuantity(2.5, 'KG')).toBe('2,5 KG');
    expect(formatCurrency(189.9)).toContain('189,90');
  });
});
