import { Suspense } from 'react';
import { getCurrentUserProfile } from '@/lib/supabase/auth';
import { AppShell } from '@/components/layout/app-sidebar';
import { UserMenuClient } from '@/components/layout/user-menu';
import { Skeleton } from '@/components/ui/skeleton';

async function UserMenuServer() {
  const { profile, email } = await getCurrentUserProfile();
  return (
    <UserMenuClient
      fullName={profile?.full_name || email}
      email={email}
      crn={profile?.crn}
    />
  );
}

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AppShell
      userSlot={
        <Suspense fallback={<Skeleton className="h-8 w-28 rounded-lg" />}>
          <UserMenuServer />
        </Suspense>
      }
    >
      {children}
    </AppShell>
  );
}
