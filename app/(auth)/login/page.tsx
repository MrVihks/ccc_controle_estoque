import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getSupabaseEnv } from '@/lib/supabase/env';
import { LoginForm } from '@/components/auth/login-form';
import { Skeleton } from '@/components/ui/skeleton';

export const metadata: Metadata = {
  title: 'Login',
};

export default function LoginPage() {
  const { isConfigured } = getSupabaseEnv();

  return (
    <Suspense fallback={<Skeleton className="h-96 w-full rounded-xl" />}>
      <LoginForm isSupabaseConfigured={isConfigured} />
    </Suspense>
  );
}
