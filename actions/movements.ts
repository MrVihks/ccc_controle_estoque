'use server';

import { revalidatePath } from 'next/cache';
import { getAuthenticatedContext } from '@/lib/supabase/auth';
import {
  stockAdjustmentSchema,
  stockEntrySchema,
  stockExitSchema,
  type StockAdjustmentInput,
  type StockEntryInput,
  type StockExitInput,
} from '@/lib/validations/movement';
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

function parseMovementTimestamp(value?: string): string {
  if (!value) return new Date().toISOString();
  // datetime-local sem offset representa horário de Brasília (-03:00)
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) {
    return `${value}:00-03:00`;
  }
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime())
    ? new Date().toISOString()
    : parsed.toISOString();
}

export async function registerStockEntryAction(
  input: StockEntryInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = stockEntrySchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados de entrada inválidos.',
    };
  }

  const d = parsed.data;
  const { supabase } = await getAuthenticatedContext();

  const { data, error } = await supabase.rpc('register_stock_entry', {
    p_product_id: d.product_id,
    p_quantity: d.quantity,
    p_reason: d.reason,
    p_notes: d.notes || null,
    p_movement_date: parseMovementTimestamp(d.movement_date),
    p_unit_cost: d.unit_cost ?? null,
    p_batch_code: d.batch_code || null,
    p_expiry_date: d.expiry_date || null,
    p_supplier_id: d.supplier_id || null,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll(d.product_id);
  return { success: true, data: { id: data as string } };
}

export async function registerStockExitAction(
  input: StockExitInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = stockExitSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados de saída inválidos.',
    };
  }

  const d = parsed.data;
  const { supabase } = await getAuthenticatedContext();

  const { data, error } = await supabase.rpc('register_stock_exit', {
    p_product_id: d.product_id,
    p_quantity: d.quantity,
    p_reason: d.reason,
    p_notes: d.notes || null,
    p_movement_date: parseMovementTimestamp(d.movement_date),
    p_batch_id: d.batch_id || null,
    p_allow_expired_override: d.allow_expired_override,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll(d.product_id);
  return { success: true, data: { id: data as string } };
}

export async function registerStockAdjustmentAction(
  input: StockAdjustmentInput
): Promise<ActionResult<{ id: string }>> {
  const parsed = stockAdjustmentSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados de ajuste inválidos.',
    };
  }

  const d = parsed.data;
  const { supabase } = await getAuthenticatedContext();

  const { data, error } = await supabase.rpc('register_stock_adjustment', {
    p_product_id: d.product_id,
    p_new_quantity: d.new_quantity,
    p_reason: d.reason,
    p_notes: d.notes || null,
    p_movement_date: parseMovementTimestamp(d.movement_date),
    p_batch_id: d.batch_id || null,
    p_reference_movement_id: d.reference_movement_id || null,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidateAll(d.product_id);
  return { success: true, data: { id: data as string } };
}
