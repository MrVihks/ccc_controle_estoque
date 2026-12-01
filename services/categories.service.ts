import 'server-only';
import { getAuthenticatedContext } from '@/lib/supabase/auth';
import type { Category } from '@/types/database';
import type { CategoryWithCount } from '@/types/domain';

export async function listCategories(): Promise<CategoryWithCount[]> {
  const { supabase, user } = await getAuthenticatedContext();

  const [{ data: categories, error }, { data: products }] = await Promise.all([
    supabase
      .from('categories')
      .select('*')
      .eq('user_id', user.id)
      .order('name', { ascending: true }),
    supabase
      .from('products')
      .select('id, category_id')
      .eq('user_id', user.id),
  ]);

  if (error) {
    throw new Error(`Erro ao carregar categorias: ${error.message}`);
  }

  const counts = new Map<string, number>();
  for (const prod of products ?? []) {
    counts.set(prod.category_id, (counts.get(prod.category_id) ?? 0) + 1);
  }

  return ((categories ?? []) as Category[]).map((cat) => ({
    ...cat,
    products_count: counts.get(cat.id) ?? 0,
  }));
}
