'use server';

import { revalidatePath } from 'next/cache';
import { getAuthenticatedContext } from '@/lib/supabase/auth';
import {
  productCreateSchema,
  productUpdateSchema,
  type ProductCreateInput,
  type ProductUpdateInput,
} from '@/lib/validations/product';
import type { ActionResult } from '@/types/domain';

function revalidateAll(productId?: string) {
  revalidatePath('/');
  revalidatePath('/produtos');
  revalidatePath('/estoque');
  revalidatePath('/movimentacoes');
  revalidatePath('/validades');
  revalidatePath('/relatorios');
  if (productId) {
    revalidatePath(`/produtos/${productId}`);
  }
}

export async function createProductAction(
  input: ProductCreateInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = productCreateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados do produto inválidos.',
    };
  }

  const d = parsed.data;
  const { supabase } = await getAuthenticatedContext();

  const { data, error } = await supabase.rpc('create_product_with_initial_stock', {
    p_name: d.name,
    p_description: d.description || null,
    p_sku: d.sku || null,
    p_barcode: d.barcode || null,
    p_category_id: d.category_id,
    p_unit_id: d.unit_id,
    p_initial_quantity: d.initial_quantity,
    p_min_stock: d.min_stock,
    p_unit_cost: d.unit_cost ?? null,
    p_supplier_id: d.supplier_id || null,
    p_storage_location: d.storage_location || null,
    p_track_batches: d.track_batches,
    p_is_active: d.is_active,
    p_initial_batch_code: d.initial_batch_code || null,
    p_initial_expiry_date: d.initial_expiry_date || null,
  });

  if (error) {
    if (error.message.includes('idx_products_user_sku_unique')) {
      return { success: false, error: 'Já existe um produto com este SKU.' };
    }
    if (error.message.includes('idx_products_user_barcode_unique')) {
      return {
        success: false,
        error: 'Já existe um produto com este código de barras.',
      };
    }
    return { success: false, error: error.message };
  }

  revalidateAll(data as string);
  return { success: true, data: { id: data as string } };
}

export async function updateProductAction(
  id: string,
  input: ProductUpdateInput
): Promise<ActionResult> {
  const parsed = productUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados do produto inválidos.',
    };
  }

  const d = parsed.data;
  const { supabase, user } = await getAuthenticatedContext();

  const { error } = await supabase
    .from('products')
    .update({
      name: d.name,
      description: d.description || null,
      sku: d.sku || null,
      barcode: d.barcode || null,
      category_id: d.category_id,
      unit_id: d.unit_id,
      min_stock: d.min_stock,
      unit_cost: d.unit_cost ?? null,
      supplier_id: d.supplier_id || null,
      storage_location: d.storage_location || null,
      track_batches: d.track_batches,
      is_active: d.is_active,
    })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    if (error.message.includes('idx_products_user_sku_unique')) {
      return { success: false, error: 'Já existe um produto com este SKU.' };
    }
    if (error.message.includes('idx_products_user_barcode_unique')) {
      return {
        success: false,
        error: 'Já existe um produto com este código de barras.',
      };
    }
    return { success: false, error: error.message };
  }

  revalidateAll(id);
  return { success: true };
}

export async function toggleProductStatusAction(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  const { supabase, user } = await getAuthenticatedContext();
  const { error } = await supabase
    .from('products')
    .update({ is_active: isActive })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll(id);
  return { success: true };
}

export async function deleteProductAction(id: string): Promise<ActionResult> {
  const { supabase, user } = await getAuthenticatedContext();

  const { count } = await supabase
    .from('stock_movements')
    .select('id', { count: 'exact', head: true })
    .eq('product_id', id)
    .eq('user_id', user.id);

  if ((count ?? 0) > 0) {
    return {
      success: false,
      error:
        'Este produto já possui histórico de movimentações e não pode ser excluído para preservar a rastreabilidade. Você pode desativá-lo.',
    };
  }

  const { error } = await supabase
    .from('products')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true };
}
