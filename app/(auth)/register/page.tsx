import type { Metadata } from 'next';
import { getSupabaseEnv } from '@/lib/supabase/env';
import { RegisterForm } from '@/components/auth/register-form';

export const metadata: Metadata = {
  title: 'Criar Conta',
};

export default function RegisterPage() {
  const { isConfigured } = getSupabaseEnv();
  return <RegisterForm isSupabaseConfigured={isConfigured} />;
}
