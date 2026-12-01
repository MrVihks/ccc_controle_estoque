'use server';

import { revalidatePath } from 'next/cache';
import { getAuthenticatedContext } from '@/lib/supabase/auth';
import { categorySchema, type CategoryInput } from '@/lib/validations/category';
import type { ActionResult } from '@/types/domain';

function revalidateAll() {
  revalidatePath('/');
  revalidatePath('/categorias');
  revalidatePath('/produtos');
  revalidatePath('/estoque');
  revalidatePath('/relatorios');
}

export async function createCategoryAction(
  input: CategoryInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados inválidos.',
    };
  }

  const { supabase, user } = await getAuthenticatedContext();
  const { data, error } = await supabase
    .from('categories')
    .insert({
      user_id: user.id,
      name: parsed.data.name,
      description: parsed.data.description || null,
      color: parsed.data.color,
      is_active: parsed.data.is_active,
    })
    .select('id')
    .single();

  if (error) {
    if (error.code === '23505') {
      return { success: false, error: 'Já existe uma categoria com este nome.' };
    }
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true, data: { id: data.id } };
}

export async function updateCategoryAction(
  id: string,
  input: CategoryInput
): Promise<ActionResult> {
  const parsed = categorySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados inválidos.',
    };
  }

  const { supabase, user } = await getAuthenticatedContext();
  const { error } = await supabase
    .from('categories')
    .update({
      name: parsed.data.name,
      description: parsed.data.description || null,
      color: parsed.data.color,
      is_active: parsed.data.is_active,
    })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    if (error.code === '23505') {
      return { success: false, error: 'Já existe uma categoria com este nome.' };
    }
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true };
}

export async function toggleCategoryStatusAction(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  const { supabase, user } = await getAuthenticatedContext();
  const { error } = await supabase
    .from('categories')
    .update({ is_active: isActive })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true };
}

export async function deleteCategoryAction(id: string): Promise<ActionResult> {
  const { supabase, user } = await getAuthenticatedContext();

  const { count } = await supabase
    .from('products')
    .select('id', { count: 'exact', head: true })
    .eq('category_id', id)
    .eq('user_id', user.id);

  if ((count ?? 0) > 0) {
    return {
      success: false,
      error: `Esta categoria possui ${count} produto(s) vinculado(s). Desative-a ou altere a categoria dos produtos antes de excluir.`,
    };
  }

  const { error } = await supabase
    .from('categories')
    .delete()
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll();
  return { success: true };
}
