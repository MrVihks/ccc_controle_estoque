import type {
  ExpiryStatus,
  ExpiryThresholds,
  FefoAllocationItem,
  FefoAllocationResult,
  StockStatus,
} from '@/types/domain';
import { getTodayInSaoPaulo } from './format';

export const DEFAULT_EXPIRY_THRESHOLDS: ExpiryThresholds = {
  criticalDays: 7,
  warningDays: 15,
  noticeDays: 30,
};

/**
 * Calcula o status de estoque conforme regras de negócio:
 * - zero: <= 0
 * - low: > 0 e <= minStock
 * - normal: > minStock
 */
export function getStockStatus(
  currentQuantity: number,
  minStock: number
): StockStatus {
  const qty = Number(currentQuantity);
  const min = Number(minStock);

  if (qty <= 0) {
    return 'zero';
  }
  if (qty <= min) {
    return 'low';
  }
  return 'normal';
}

export function getStockStatusLabel(status: StockStatus): string {
  switch (status) {
    case 'zero':
      return 'Zerado';
    case 'low':
      return 'Estoque baixo';
    case 'normal':
      return 'Normal';
  }
}

/**
 * Calcula diferença em dias entre duas datas YYYY-MM-DD sem problemas de DST/fuso.
 */
export function diffDaysBetweenDates(
  targetDateStr: string,
  referenceDateStr: string
): number {
  const [ty, tm, td] = targetDateStr.split('-').map(Number);
  const [ry, rm, rd] = referenceDateStr.split('-').map(Number);

  const targetUtc = Date.UTC(ty, tm - 1, td);
  const referenceUtc = Date.UTC(ry, rm - 1, rd);

  return Math.round((targetUtc - referenceUtc) / (1000 * 60 * 60 * 24));
}

/**
 * Avalia o status de validade de um lote ou data de vencimento.
 */
export function getExpiryStatus(
  expiryDate: string | null | undefined,
  thresholds: ExpiryThresholds = DEFAULT_EXPIRY_THRESHOLDS,
  referenceTodayStr?: string
): { status: ExpiryStatus; daysRemaining: number | null } {
  if (!expiryDate) {
    return { status: 'none', daysRemaining: null };
  }

  const normalizedExpiry = expiryDate.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizedExpiry)) {
    return { status: 'none', daysRemaining: null };
  }

  const todayStr = referenceTodayStr ?? getTodayInSaoPaulo();
  const daysRemaining = diffDaysBetweenDates(normalizedExpiry, todayStr);

  if (daysRemaining < 0) {
    return { status: 'expired', daysRemaining };
  }
  if (daysRemaining <= thresholds.criticalDays) {
    return { status: 'critical', daysRemaining };
  }
  if (daysRemaining <= thresholds.warningDays) {
    return { status: 'warning', daysRemaining };
  }
  if (daysRemaining <= thresholds.noticeDays) {
    return { status: 'notice', daysRemaining };
  }
  return { status: 'valid', daysRemaining };
}

export function getExpiryStatusLabel(
  status: ExpiryStatus,
  daysRemaining: number | null,
  thresholds: ExpiryThresholds = DEFAULT_EXPIRY_THRESHOLDS
): string {
  switch (status) {
    case 'expired':
      if (daysRemaining !== null && daysRemaining < 0) {
        const absDays = Math.abs(daysRemaining);
        return `Vencido há ${absDays} ${absDays === 1 ? 'dia' : 'dias'}`;
      }
      return 'Vencido';
    case 'critical':
      if (daysRemaining === 0) return 'Vence hoje';
      return `Vence em até ${thresholds.criticalDays} dias`;
    case 'warning':
      return `Vence em até ${thresholds.warningDays} dias`;
    case 'notice':
      return `Vence em até ${thresholds.noticeDays} dias`;
    case 'valid':
      return 'Dentro da validade';
    case 'none':
      return 'Sem validade';
  }
}

export interface BatchCandidate {
  id: string;
  batch_code: string;
  current_quantity: number;
  expiry_date: string | null;
  entry_date: string;
  is_active: boolean;
}

/**
 * Simula e ordena a alocação de lotes pelo critério FEFO (First Expired, First Out).
 * Lotes vencidos são ignorados por padrão, salvo se `allowExpired` for true.
 */
export function allocateFefoBatches(
  batches: BatchCandidate[],
  requestedQuantity: number,
  options?: {
    allowExpired?: boolean;
    referenceTodayStr?: string;
  }
): FefoAllocationResult {
  if (requestedQuantity <= 0) {
    return {
      allocations: [],
      totalAllocated: 0,
      remainingUnallocated: 0,
      skippedExpiredCount: 0,
    };
  }

  const todayStr = options?.referenceTodayStr ?? getTodayInSaoPaulo();
  const allowExpired = options?.allowExpired ?? false;

  let skippedExpiredCount = 0;

  const eligible = batches
    .filter((b) => b.is_active && Number(b.current_quantity) > 0)
    .filter((b) => {
      if (!b.expiry_date) return true;
      const isExpired = diffDaysBetweenDates(b.expiry_date.slice(0, 10), todayStr) < 0;
      if (isExpired && !allowExpired) {
        skippedExpiredCount += 1;
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.expiry_date && b.expiry_date) {
        const cmp = a.expiry_date.localeCompare(b.expiry_date);
        if (cmp !== 0) return cmp;
      } else if (a.expiry_date && !b.expiry_date) {
        return -1;
      } else if (!a.expiry_date && b.expiry_date) {
        return 1;
      }

      const entryCmp = a.entry_date.localeCompare(b.entry_date);
      if (entryCmp !== 0) return entryCmp;
      return a.batch_code.localeCompare(b.batch_code);
    });

  let remaining = Number(requestedQuantity);
  const allocations: FefoAllocationItem[] = [];

  for (const batch of eligible) {
    if (remaining <= 0) break;
    const available = Number(batch.current_quantity);
    const allocated = Math.min(available, remaining);
    if (allocated > 0) {
      allocations.push({
        batchId: batch.id,
        batchCode: batch.batch_code,
        expiryDate: batch.expiry_date,
        availableQuantity: available,
        allocatedQuantity: Number(allocated.toFixed(3)),
      });
      remaining = Number((remaining - allocated).toFixed(3));
    }
  }

  const totalAllocated = Number(
    allocations.reduce((acc, item) => acc + item.allocatedQuantity, 0).toFixed(3)
  );

  return {
    allocations,
    totalAllocated,
    remainingUnallocated: Math.max(0, remaining),
    skippedExpiredCount,
  };
}

/**
 * Calcula o valor estimado total de uma lista de produtos com custo unitário cadastrado.
 */
export function calculateEstimatedStockValue(
  items: Array<{ current_quantity: number; unit_cost: number | null }>
): number {
  return items.reduce((total, item) => {
    if (item.unit_cost === null || item.unit_cost === undefined) return total;
    const qty = Math.max(0, Number(item.current_quantity));
    return total + qty * Number(item.unit_cost);
  }, 0);
}
