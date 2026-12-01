import 'server-only';
import { redirect } from 'next/navigation';
import { createClient } from './server';
import { getSupabaseEnv } from './env';
import type { AppSettings, Profile } from '@/types/database';
import { DEFAULT_EXPIRY_THRESHOLDS } from '@/lib/utils/stock';
import type { ExpiryThresholds } from '@/types/domain';

export async function getAuthenticatedContext() {
  const { isConfigured } = getSupabaseEnv();
  if (!isConfigured) {
    redirect('/login?error=env_not_configured');
  }

  const supabase = await createClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) {
    redirect('/login');
  }

  return { supabase, user };
}

export async function getCurrentUserProfile(): Promise<{
  profile: Profile | null;
  settings: AppSettings | null;
  thresholds: ExpiryThresholds;
  email: string;
  userId: string;
}> {
  const { supabase, user } = await getAuthenticatedContext();

  const [{ data: profile }, { data: settings }] = await Promise.all([
    supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
    supabase
      .from('app_settings')
      .select('*')
      .eq('user_id', user.id)
      .maybeSingle(),
  ]);

  const thresholds: ExpiryThresholds = settings
    ? {
        criticalDays: settings.expiry_alert_days_critical,
        warningDays: settings.expiry_alert_days_warning,
        noticeDays: settings.expiry_alert_days_notice,
      }
    : DEFAULT_EXPIRY_THRESHOLDS;

  return {
    profile: profile as Profile | null,
    settings: settings as AppSettings | null,
    thresholds,
    email: user.email ?? '',
    userId: user.id,
  };
}
