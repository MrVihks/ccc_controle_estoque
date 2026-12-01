'use server';

import { revalidatePath } from 'next/cache';
import { getAuthenticatedContext } from '@/lib/supabase/auth';
import { supplierSchema, type SupplierInput } from '@/lib/validations/supplier';
import type { ActionResult } from '@/types/domain';

function revalidateAll() {
  revalidatePath('/fornecedores');
  revalidatePath('/produtos');
  revalidatePath('/movimentacoes');
  revalidatePath('/validades');
}

export async function createSupplierAction(
  input: SupplierInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = supplierSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados inválidos.',
    };
  }

  const { supabase, user } = await getAuthenticatedContext();
  const { data, error } = await supabase
    .from('suppliers')
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      trade_name: parsed.data.trade_name || null,
      document: parsed.data.document || null,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
      is_active: parsed.data.is_active,
    })
    .select('id')
    .single();

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true, data: { id: data.id } };
}

export async function updateSupplierAction(
  id: string,
  input: SupplierInput
): Promise<ActionResult> {
  const parsed = supplierSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados inválidos.',
    };
  }

  const { supabase, user } = await getAuthenticatedContext();
  const { error } = await supabase
    .from('suppliers')
    .update({
      name: parsed.data.name,
      trade_name: parsed.data.trade_name || null,
      document: parsed.data.document || null,
      phone: parsed.data.phone || null,
      email: parsed.data.email || null,
      address: parsed.data.address || null,
      notes: parsed.data.notes || null,
      is_active: parsed.data.is_active,
    })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true };
}

export async function toggleSupplierStatusAction(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  const { supabase, user } = await getAuthenticatedContext();
  const { error } = await supabase
    .from('suppliers')
    .update({ is_active: isActive })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true };
}

export async function deleteSupplierAction(id: string): Promise<ActionResult> {
  const { supabase, user } = await getAuthenticatedContext();

  const { count } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('supplier_id', id)
    .eq('user_id', user.id);

  if ((count ?? 0) > 0) {
    return {
      success: false,
      error: `Este fornecedor está vinculado a ${count} produto(s). Desative-o ou desvincule os produtos antes de excluir.`,
    };
  }

  const { error } = await supabase
    .from('suppliers')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true };
}
