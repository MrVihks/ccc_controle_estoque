import 'server-only';
import { getAuthenticatedContext, getCurrentUserProfile } from '@/lib/supabase/auth';
import type { StockBatch, Supplier } from '@/types/database';
import type { MovementWithRelations, ProductWithRelations } from '@/types/domain';

export async function listMovementsPageData(): Promise<{
  movements: MovementWithRelations[];
  products: ProductWithRelations[];
  batches: StockBatch[];
  suppliers: Supplier[];
  allowNegativeStock: boolean;
  allowExpiredConsumption: boolean;
}> {
  const [{ supabase, user }, { settings, profile }] = await Promise.all([
    getAuthenticatedContext(),
    getCurrentUserProfile(),
  ]);

  const [
    { data: movementsData, error: movError },
    { data: productsData },
    { data: batchesData },
    { data: suppliersData },
  ] = await Promise.all([
    supabase
      .from('stock_movements')
      .select(
        `
        *,
        product:products(
          id, name, sku,
          unit:units(id, code, name),
          category:categories(id, name, color)
        ),
        batch_movements(
          id,
          quantity_delta,
          batch:stock_batches(id, batch_code, expiry_date)
        )
      `
      )
      .eq('user_id', user.id)
      .order('movement_date', { ascending: false })
      .limit(300),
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
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .gt('current_quantity', 0)
      .order('expiry_date', { ascending: true, nullsFirst: false }),
    supabase
      .from('suppliers')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('name', { ascending: true }),
  ]);

  if (movError) {
    throw new Error(`Erro ao carregar movimentações: ${movError.message}`);
  }

  const movements = (
    (movementsData ?? []) as unknown as MovementWithRelations[]
  ).map((m) => ({
    ...m,
    quantity: Number(m.quantity),
    quantity_delta: Number(m.quantity_delta),
    previous_quantity: Number(m.previous_quantity),
    new_quantity: Number(m.new_quantity),
    unit_cost: m.unit_cost !== null ? Number(m.unit_cost) : null,
    creator: profile
      ? { full_name: profile.full_name, email: profile.email }
      : { full_name: user.email ?? 'Usuário', email: user.email ?? '' },
  }));

  return {
    movements,
    products: (productsData ?? []) as unknown as ProductWithRelations[],
    batches: ((batchesData ?? []) as StockBatch[]).map((b) => ({
      ...b,
      initial_quantity: Number(b.initial_quantity),
      current_quantity: Number(b.current_quantity),
    })),
    suppliers: (suppliersData ?? []) as Supplier[],
    allowNegativeStock: settings?.allow_negative_stock ?? false,
    allowExpiredConsumption: settings?.allow_expired_consumption ?? false,
  };
}
