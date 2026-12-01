import 'server-only';
import { getAuthenticatedContext } from '@/lib/supabase/auth';
import type { Category, StockBatch, Supplier, Unit } from '@/types/database';
import type { MovementWithRelations, ProductWithRelations } from '@/types/domain';

export async function listUnits(): Promise<Unit[]> {
  const { supabase, user } = await getAuthenticatedContext();
  const { data, error } = await supabase
    .from('units')
    .select('*')
    .eq('user_id', user.id)
    .order('code', { ascending: true });

  if (error) {
    throw new Error(`Erro ao carregar unidades: ${error.message}`);
  }
  return (data ?? []) as Unit[];
}

export async function listProductsWithMetadata(): Promise<{
  products: ProductWithRelations[];
  categories: Category[];
  units: Unit[];
  suppliers: Supplier[];
  batchesByProduct: Record<string, StockBatch[]>;
}> {
  const { supabase, user } = await getAuthenticatedContext();

  const [
    { data: productsData, error: prodError },
    { data: categoriesData },
    { data: unitsData },
    { data: suppliersData },
    { data: batchesData },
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
      .from('categories')
      .select('*')
      .eq('user_id', user.id)
      .order('name', { ascending: true }),
    supabase
      .from('units')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .order('code', { ascending: true }),
    supabase
      .from('suppliers')
      .select('*')
      .eq('user_id', user.id)
      .order('name', { ascending: true }),
    supabase
      .from('stock_batches')
      .select('*')
      .eq('user_id', user.id)
      .eq('is_active', true)
      .gt('current_quantity', 0)
      .order('expiry_date', { ascending: true, nullsFirst: false }),
  ]);

  if (prodError) {
    throw new Error(`Erro ao carregar produtos: ${prodError.message}`);
  }

  const batchesByProduct: Record<string, StockBatch[]> = {};
  for (const batch of (batchesData ?? []) as StockBatch[]) {
    if (!batchesByProduct[batch.product_id]) {
      batchesByProduct[batch.product_id] = [];
    }
    batchesByProduct[batch.product_id].push(batch);
  }

  const products = ((productsData ?? []) as unknown as ProductWithRelations[]).map(
    (product) => {
      const productBatches = batchesByProduct[product.id] ?? [];
      const nearest = productBatches.find((b) => Boolean(b.expiry_date))?.expiry_date ?? null;
      return {
        ...product,
        current_quantity: Number(product.current_quantity),
        min_stock: Number(product.min_stock),
        unit_cost: product.unit_cost !== null ? Number(product.unit_cost) : null,
        nearest_expiry_date: nearest,
        batches_count: productBatches.length,
      };
    }
  );

  return {
    products,
    categories: (categoriesData ?? []) as Category[],
    units: (unitsData ?? []) as Unit[],
    suppliers: (suppliersData ?? []) as Supplier[],
    batchesByProduct,
  };
}

export async function getProductDetails(productId: string): Promise<{
  product: ProductWithRelations | null;
  batches: StockBatch[];
  movements: MovementWithRelations[];
}> {
  const { supabase, user } = await getAuthenticatedContext();

  const [{ data: productData }, { data: batchesData }, { data: movementsData }] =
    await Promise.all([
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
        .eq('id', productId)
        .eq('user_id', user.id)
        .maybeSingle(),
      supabase
        .from('stock_batches')
        .select('*')
        .eq('product_id', productId)
        .eq('user_id', user.id)
        .order('expiry_date', { ascending: true, nullsFirst: false }),
      supabase
        .from('stock_movements')
        .select(
          `
          *,
          batch_movements(
            id,
            quantity_delta,
            batch:stock_batches(id, batch_code, expiry_date)
          )
        `
        )
        .eq('product_id', productId)
        .eq('user_id', user.id)
        .order('movement_date', { ascending: false })
        .limit(50),
    ]);

  return {
    product: productData as unknown as ProductWithRelations | null,
    batches: ((batchesData ?? []) as StockBatch[]).map((b) => ({
      ...b,
      initial_quantity: Number(b.initial_quantity),
      current_quantity: Number(b.current_quantity),
      acquisition_cost:
        b.acquisition_cost !== null ? Number(b.acquisition_cost) : null,
    })),
    movements: (movementsData ?? []) as unknown as MovementWithRelations[],
  };
}
