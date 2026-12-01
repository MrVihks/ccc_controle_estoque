'use server';

import { revalidatePath } from 'next/cache';
import { getAuthenticatedContext } from '@/lib/supabase/auth';
import {
  appSettingsSchema,
  profileSchema,
  unitSchema,
  type AppSettingsInput,
  type ProfileInput,
  type UnitInput,
} from '@/lib/validations/settings';
import type { ActionResult } from '@/types/domain';

export async function updateProfileAction(
  input: ProfileInput
): Promise<ActionResult> {
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Dados inválidos.',
    };
  }

  const { supabase, user } = await getAuthenticatedContext();
  const { error } = await supabase
    .from('profiles')
    .upsert({
      id: user.id,
      email: user.email ?? '',
      full_name: parsed.data.full_name,
      crn: parsed.data.crn || null,
      clinic_name: parsed.data.clinic_name || null,
      phone: parsed.data.phone || null,
    });

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath('/', 'layout');
  revalidatePath('/configuracoes');
  return { success: true };
}

export async function updateAppSettingsAction(
  input: AppSettingsInput
): Promise<ActionResult> {
  const parsed = appSettingsSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Configurações inválidas.',
    };
  }

  const { supabase, user } = await getAuthenticatedContext();
  const { error } = await supabase.from('app_settings').upsert(
    {
      user_id: user.id,
      expiry_alert_days_critical: parsed.data.expiry_alert_days_critical,
      expiry_alert_days_warning: parsed.data.expiry_alert_days_warning,
      expiry_alert_days_notice: parsed.data.expiry_alert_days_notice,
      allow_negative_stock: parsed.data.allow_negative_stock,
      allow_expired_consumption: parsed.data.allow_expired_consumption,
    },
    { onConflict: 'user_id' }
  );

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath('/');
  revalidatePath('/validades');
  revalidatePath('/movimentacoes');
  revalidatePath('/relatorios');
  revalidatePath('/configuracoes');
  return { success: true };
}

export async function createUnitAction(
  input: UnitInput
): Promise<ActionResult> {
  const parsed = unitSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? 'Unidade inválida.',
    };
  }

  const { supabase, user } = await getAuthenticatedContext();
  const { error } = await supabase.from('units').insert({
    user_id: user.id,
    code: parsed.data.code,
    name: parsed.data.name,
  });

  if (error) {
    if (error.code === '23505') {
      return { success: false, error: 'Já existe uma unidade com esta sigla.' };
    }
    return { success: false, error: error.message };
  }

  revalidatePath('/configuracoes');
  revalidatePath('/produtos');
  return { success: true };
}

export async function toggleUnitStatusAction(
  id: string,
  isActive: boolean
): Promise<ActionResult> {
  const { supabase, user } = await getAuthenticatedContext();
  const { error } = await supabase
    .from('units')
    .update({ is_active: isActive })
    .eq('id', id)
    .eq('user_id', user.id);

  if (error) {
    return { success: false, error: error.message };
  }

  revalidatePath('/configuracoes');
  revalidatePath('/produtos');
  return { success: true };
}
