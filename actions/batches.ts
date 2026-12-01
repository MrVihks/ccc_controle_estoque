'use server';

import { revalidatePath } from 'next/cache';
import { getAuthenticatedContext } from '@/lib/supabase/auth';
import { batchUpdateSchema, type BatchUpdateInput } from '@/lib/validations/batch';
import type { ActionResult } from '@/types/domain';

export async function updateBatchAction(
  batchId: string,
  input: BatchUpdateInput
): Promise<ActionResult> {
  const parsed = batchUpdateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados do lote inválidos.',
    };
  }

  const d = parsed.data;
  const { supabase, user } = await getAuthenticatedContext();

  const { error } = await supabase
    .from('stock_batches')
    .update({
      batch_code: d.batch_code,
      expiry_date: d.expiry_date || null,
      supplier_id: d.supplier_id || null,
      acquisition_cost: d.acquisition_cost ?? null,
      notes: d.notes || null,
      is_active: d.is_active,
    })
    .eq('id', batchId)
    .eq('user_id', user.id);

  if (error) {
    if (error.code === '23505') {
      return {
        success: false,
        error: 'Já existe um lote com este código para o produto.',
      };
    }
    return { success: false, error: error.message };
  }

  revalidatePath('/');
  revalidatePath('/validades');
  revalidatePath('/produtos');
  revalidatePath('/relatorios');
  return { success: true };
}
