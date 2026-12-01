import type { Metadata } from 'next';
import { getSupabaseEnv } from '@/lib/supabase/env';
import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';

export const metadata: Metadata = {
  title: 'Recuperar Senha',
};

export default function ForgotPasswordPage() {
  const { isConfigured } = getSupabaseEnv();
  return <ForgotPasswordForm isSupabaseConfigured={isConfigured} />;
}
