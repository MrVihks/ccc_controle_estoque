import 'server-only';
import { getAuthenticatedContext, getCurrentUserProfile } from '@/lib/supabase/auth';
import type { Unit } from '@/types/database';

export async function getSettingsPageData() {
  const [{ profile, settings, thresholds, email, userId }, { supabase }] =
    await Promise.all([getCurrentUserProfile(), getAuthenticatedContext()]);

  const { data: units, error } = await supabase
    .from('units')
    .select('*')
    .eq('user_id', userId)
    .order('code', { ascending: true });

  if (error) {
    throw new Error(`Erro ao carregar unidades: ${error.message}`);
  }

  return {
    profile,
    settings,
    thresholds,
    email,
    units: (units ?? []) as Unit[],
  };
}
