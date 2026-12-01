import { describe, expect, it } from 'vitest';
import {
  allocateFefoBatches,
  calculateEstimatedStockValue,
  DEFAULT_EXPIRY_THRESHOLDS,
  getExpiryStatus,
  getStockStatus,
} from '@/lib/utils/stock';

describe('Cálculo de status de estoque', () => {
  it('retorna "zero" quando a quantidade é 0 ou negativa', () => {
    expect(getStockStatus(0, 5)).toBe('zero');
    expect(getStockStatus(-2, 5)).toBe('zero');
  });

  it('retorna "low" quando a quantidade é maior que 0 e menor ou igual ao mínimo', () => {
    expect(getStockStatus(5, 5)).toBe('low');
    expect(getStockStatus(2.5, 5)).toBe('low');
  });

  it('retorna "normal" quando a quantidade está acima do mínimo', () => {
    expect(getStockStatus(5.001, 5)).toBe('normal');
    expect(getStockStatus(12, 4)).toBe('normal');
  });
});

describe('Alertas de validade', () => {
  const refToday = '2026-06-15';

  it('identifica lote vencido', () => {
    const res = getExpiryStatus('2026-06-14', DEFAULT_EXPIRY_THRESHOLDS, refToday);
    expect(res.status).toBe('expired');
    expect(res.daysRemaining).toBe(-1);
  });

  it('identifica vencimento crítico em até 7 dias (incluindo hoje)', () => {
    expect(
      getExpiryStatus('2026-06-15', DEFAULT_EXPIRY_THRESHOLDS, refToday).status
    ).toBe('critical');
    expect(
      getExpiryStatus('2026-06-22', DEFAULT_EXPIRY_THRESHOLDS, refToday).status
    ).toBe('critical');
  });

  it('identifica vencimento de atenção em até 15 dias', () => {
    expect(
      getExpiryStatus('2026-06-23', DEFAULT_EXPIRY_THRESHOLDS, refToday).status
    ).toBe('warning');
    expect(
      getExpiryStatus('2026-06-30', DEFAULT_EXPIRY_THRESHOLDS, refToday).status
    ).toBe('warning');
  });

  it('identifica aviso em até 30 dias e válido acima de 30 dias', () => {
    expect(
      getExpiryStatus('2026-07-15', DEFAULT_EXPIRY_THRESHOLDS, refToday).status
    ).toBe('notice');
    expect(
      getExpiryStatus('2026-07-16', DEFAULT_EXPIRY_THRESHOLDS, refToday).status
    ).toBe('valid');
  });

  it('respeita limites customizados', () => {
    const custom = { criticalDays: 3, warningDays: 10, noticeDays: 20 };
    expect(getExpiryStatus('2026-06-20', custom, refToday).status).toBe(
      'warning'
    );
  });

  it('retorna "none" para lote sem data de validade', () => {
    expect(
      getExpiryStatus(null, DEFAULT_EXPIRY_THRESHOLDS, refToday).status
    ).toBe('none');
  });
});

describe('Regra FEFO (First Expired, First Out)', () => {
  const refToday = '2026-06-15';
  const batches = [
    {
      id: 'b-expired',
      batch_code: 'L-VENCIDO',
      current_quantity: 5,
      expiry_date: '2026-06-01',
      entry_date: '2026-01-01',
      is_active: true,
    },
    {
      id: 'b-later',
      batch_code: 'L-LONGO',
      current_quantity: 10,
      expiry_date: '2026-10-01',
      entry_date: '2026-05-01',
      is_active: true,
    },
    {
      id: 'b-soon',
      batch_code: 'L-PROXIMO',
      current_quantity: 3,
      expiry_date: '2026-06-25',
      entry_date: '2026-04-01',
      is_active: true,
    },
    {
      id: 'b-nodate',
      batch_code: 'L-SEM-VAL',
      current_quantity: 4,
      expiry_date: null,
      entry_date: '2026-03-01',
      is_active: true,
    },
  ];

  it('prioriza lote com vencimento mais próximo e ignora lote vencido por padrão', () => {
    const result = allocateFefoBatches(batches, 5, {
      referenceTodayStr: refToday,
    });

    expect(result.skippedExpiredCount).toBe(1);
    expect(result.totalAllocated).toBe(5);
    expect(result.remainingUnallocated).toBe(0);
    expect(result.allocations).toEqual([
      {
        batchId: 'b-soon',
        batchCode: 'L-PROXIMO',
        expiryDate: '2026-06-25',
        availableQuantity: 3,
        allocatedQuantity: 3,
      },
      {
        batchId: 'b-later',
        batchCode: 'L-LONGO',
        expiryDate: '2026-10-01',
        availableQuantity: 10,
        allocatedQuantity: 2,
      },
    ]);
  });

  it('aloca lotes sem validade somente após os lotes com validade', () => {
    const result = allocateFefoBatches(batches, 15, {
      referenceTodayStr: refToday,
    });

    expect(result.allocations.map((a) => a.batchCode)).toEqual([
      'L-PROXIMO',
      'L-LONGO',
      'L-SEM-VAL',
    ]);
    expect(result.totalAllocated).toBe(15);
  });

  it('reporta saldo não alocado quando quantidade solicitada excede lotes válidos', () => {
    const result = allocateFefoBatches(batches, 20, {
      referenceTodayStr: refToday,
    });
    expect(result.totalAllocated).toBe(17);
    expect(result.remainingUnallocated).toBe(3);
  });

  it('permite consumir lote vencido somente com override explícito', () => {
    const result = allocateFefoBatches(batches, 4, {
      referenceTodayStr: refToday,
      allowExpired: true,
    });
    expect(result.skippedExpiredCount).toBe(0);
    expect(result.allocations[0]?.batchCode).toBe('L-VENCIDO');
    expect(result.allocations[0]?.allocatedQuantity).toBe(4);
  });
});

describe('Cálculo do valor estimado do estoque', () => {
  it('soma apenas produtos com custo unitário e ignora quantidades negativas', () => {
    const total = calculateEstimatedStockValue([
      { current_quantity: 10, unit_cost: 15.5 },
      { current_quantity: 4, unit_cost: null },
      { current_quantity: -2, unit_cost: 20 },
      { current_quantity: 2.5, unit_cost: 40 },
    ]);
    expect(total).toBeCloseTo(255, 2);
  });
});
