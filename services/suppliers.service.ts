import 'server-only';
import { getAuthenticatedContext } from '@/lib/supabase/auth';
import type { Supplier } from '@/types/database';
import type { SupplierWithCount } from '@/types/domain';

export async function listSuppliers(): Promise<SupplierWithCount[]> {
  const { supabase, user } = await getAuthenticatedContext();

  const [{ data: suppliers, error }, { data: products }] = await Promise.all([
    supabase
      .from('suppliers')
      .select('*')
      .eq('user_id', user.id)
      .order('name', { ascending: true }),
    supabase
      .from('products')
      .select('id, supplier_id')
      .eq('user_id', user.id)
      .not('supplier_id', 'is', null),
  ]);

  if (error) {
    throw new Error(`Erro ao carregar fornecedores: ${error.message}`);
  }

  const counts = new Map<string, number>();
  for (const prod of products ?? []) {
    if (prod.supplier_id) {
      counts.set(prod.supplier_id, (counts.get(prod.supplier_id) ?? 0) + 1);
    }
  }

  return ((suppliers ?? []) as Supplier[]).map((sup) => ({
    ...sup,
    products_count: counts.get(sup.id) ?? 0,
  }));
}
