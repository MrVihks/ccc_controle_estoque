import 'server-only';
import { getAuthenticatedContext, getCurrentUserProfile } from '@/lib/supabase/auth';
import type { Supplier } from '@/types/database';
import type { BatchWithProduct } from '@/types/domain';

export async function listBatchesWithContext(): Promise<{
  batches: BatchWithProduct[];
  suppliers: Supplier[];
  thresholds: { criticalDays: number; warningDays: number; noticeDays: number };
}> {
  const [{ supabase, user }, { thresholds }] = await Promise.all([
    getAuthenticatedContext(),
    getCurrentUserProfile(),
  ]);

  const [{ data: batchesData, error }, { data: suppliersData }] = await Promise.all([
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
      .order('expiry_date', { ascending: true, nullsFirst: false }),
    supabase
      .from('suppliers')
      .select('*')
      .eq('user_id', user.id)
      .order('name', { ascending: true }),
  ]);

  if (error) {
    throw new Error(`Erro ao carregar lotes: ${error.message}`);
  }

  const batches = ((batchesData ?? []) as unknown as BatchWithProduct[]).map(
    (b) => ({
      ...b,
      initial_quantity: Number(b.initial_quantity),
      current_quantity: Number(b.current_quantity),
      acquisition_cost:
        b.acquisition_cost !== null ? Number(b.acquisition_cost) : null,
    })
  );

  return {
    batches,
    suppliers: (suppliersData ?? []) as Supplier[],
    thresholds,
  };
}
