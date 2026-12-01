import 'server-only';
import { getAuthenticatedContext, getCurrentUserProfile } from '@/lib/supabase/auth';
import {
  APP_TIMEZONE,
  getTodayInSaoPaulo,
} from '@/lib/utils/format';
import {
  calculateEstimatedStockValue,
  getExpiryStatus,
  getStockStatus,
} from '@/lib/utils/stock';
import type {
  BatchWithProduct,
  MovementWithRelations,
  ProductWithRelations,
} from '@/types/domain';

export interface DashboardData {
  metrics: {
    totalProducts: number;
    activeProducts: number;
    totalItemsInStock: number;
    lowStockCount: number;
    zeroStockCount: number;
    expiredBatchesCount: number;
    expiringSoonCount: number;
    estimatedTotalValue: number;
  };
  movementsChart: Array<{
    date: string;
    label: string;
    entradas: number;
    saidas: number;
    ajustes: number;
  }>;
  categoryDistribution: Array<{
    name: string;
    color: string;
    count: number;
    quantity: number;
  }>;
  criticalProducts: ProductWithRelations[];
  expiringBatches: BatchWithProduct[];
  recentMovements: MovementWithRelations[];
  thresholds: {
    criticalDays: number;
    warningDays: number;
    noticeDays: number;
  };
}

export async function getDashboardData(): Promise<DashboardData> {
  const [{ supabase, user }, { thresholds }] = await Promise.all([
    getAuthenticatedContext(),
    getCurrentUserProfile(),
  ]);

  const [
    { data: productsData, error: prodError },
    { data: batchesData, error: batchError },
    { data: movementsData, error: movError },
  ] = await Promise.all([
    supabase
      .from('products')
      .select(
        `
        *,
        category:categories(id, name, color),
        unit:units(id, code, name),
        supplier:suppliers(id, name, trade_name)
      `
      )
      .eq('user_id', user.id)
      .order('name', { ascending: true }),
    supabase
      .from('stock_batches')
      .select(
        `
        *,
        product:products(
          id, name, sku, is_active,
          unit:units(id, code, name),
          category:categories(id, name, color)
        ),
        supplier:suppliers(id, name, trade_name)
      `
      )
      .eq('user_id', user.id)
      .eq('is_active', true)
      .gt('current_quantity', 0)
      .order('expiry_date', { ascending: true, nullsFirst: false }),
    supabase
      .from('stock_movements')
      .select(
        `
        *,
        product:products(
          id, name, sku,
          unit:units(id, code, name),
          category:categories(id, name, color)
        )
      `
      )
      .eq('user_id', user.id)
      .order('movement_date', { ascending: false })
      .limit(200),
  ]);

  if (prodError) throw new Error(prodError.message);
  if (batchError) throw new Error(batchError.message);
  if (movError) throw new Error(movError.message);

  const products = (
    (productsData ?? []) as unknown as ProductWithRelations[]
  ).map((p) => ({
    ...p,
    current_quantity: Number(p.current_quantity),
    min_stock: Number(p.min_stock),
    unit_cost: p.unit_cost !== null ? Number(p.unit_cost) : null,
  }));

  const batches = ((batchesData ?? []) as unknown as BatchWithProduct[]).map(
    (b) => ({
      ...b,
      initial_quantity: Number(b.initial_quantity),
      current_quantity: Number(b.current_quantity),
    })
  );

  const movements = (
    (movementsData ?? []) as unknown as MovementWithRelations[]
  ).map((m) => ({
    ...m,
    quantity: Number(m.quantity),
    quantity_delta: Number(m.quantity_delta),
    previous_quantity: Number(m.previous_quantity),
    new_quantity: Number(m.new_quantity),
  }));

  const activeProducts = products.filter((p) => p.is_active);
  const totalItemsInStock = activeProducts.reduce(
    (sum, p) => sum + Math.max(0, p.current_quantity),
    0
  );

  const criticalProducts = activeProducts
    .filter((p) => {
      const status = getStockStatus(p.current_quantity, p.min_stock);
      return status === 'low' || status === 'zero';
    })
    .sort((a, b) => a.current_quantity - b.current_quantity);

  const lowStockCount = activeProducts.filter(
    (p) => getStockStatus(p.current_quantity, p.min_stock) === 'low'
  ).length;
  const zeroStockCount = activeProducts.filter(
    (p) => getStockStatus(p.current_quantity, p.min_stock) === 'zero'
  ).length;

  const todayStr = getTodayInSaoPaulo();
  let expiredBatchesCount = 0;
  let expiringSoonCount = 0;
  const expiringBatches: BatchWithProduct[] = [];

  for (const batch of batches) {
    if (!batch.expiry_date) continue;
    const { status } = getExpiryStatus(batch.expiry_date, thresholds, todayStr);
    if (status === 'expired') {
      expiredBatchesCount += 1;
      expiringBatches.push(batch);
    } else if (
      status === 'critical' ||
      status === 'warning' ||
      status === 'notice'
    ) {
      expiringSoonCount += 1;
      expiringBatches.push(batch);
    }
  }

  const estimatedTotalValue = calculateEstimatedStockValue(activeProducts);

  // Distribuição por categoria
  const categoryMap = new Map<
    string,
    { name: string; color: string; count: number; quantity: number }
  >();

  for (const p of activeProducts) {
    const catName = p.category?.name ?? 'Sem categoria';
    const catColor = p.category?.color ?? '#16a34a';
    const existing = categoryMap.get(catName) ?? {
      name: catName,
      color: catColor,
      count: 0,
      quantity: 0,
    };
    existing.count += 1;
    existing.quantity += Math.max(0, p.current_quantity);
    categoryMap.set(catName, existing);
  }

  // Gráfico dos últimos 14 dias (em America/Sao_Paulo)
  const dayBuckets = new Map<
    string,
    { date: string; label: string; entradas: number; saidas: number; ajustes: number }
  >();

  const now = new Date();
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = getTodayInSaoPaulo(d);
    const label = new Intl.DateTimeFormat('pt-BR', {
      timeZone: APP_TIMEZONE,
      day: '2-digit',
      month: '2-digit',
    }).format(d);
    dayBuckets.set(key, {
      date: key,
      label,
      entradas: 0,
      saidas: 0,
      ajustes: 0,
    });
  }

  for (const mov of movements) {
    const movDateKey = getTodayInSaoPaulo(new Date(mov.movement_date));
    const bucket = dayBuckets.get(movDateKey);
    if (!bucket) continue;
    if (mov.movement_type === 'entry') {
      bucket.entradas += mov.quantity;
    } else if (mov.movement_type === 'exit') {
      bucket.saidas += mov.quantity;
    } else {
      bucket.ajustes += mov.quantity;
    }
  }

  return {
    metrics: {
      totalProducts: products.length,
      activeProducts: activeProducts.length,
      totalItemsInStock: Number(totalItemsInStock.toFixed(3)),
      lowStockCount,
      zeroStockCount,
      expiredBatchesCount,
      expiringSoonCount,
      estimatedTotalValue,
    },
    movementsChart: Array.from(dayBuckets.values()),
    categoryDistribution: Array.from(categoryMap.values()).sort(
      (a, b) => b.count - a.count
    ),
    criticalProducts: criticalProducts.slice(0, 8),
    expiringBatches: expiringBatches.slice(0, 8),
    recentMovements: movements.slice(0, 8),
    thresholds,
  };
}
