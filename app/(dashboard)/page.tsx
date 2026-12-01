import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getDashboardData } from '@/services/dashboard.service';
import { DashboardView } from '@/components/dashboard/dashboard-view';
import { PageLoadingSkeleton } from '@/components/shared/page-header';
import { connection } from "next/server"

export const metadata: Metadata = {
  title: 'Dashboard',
};

async function DashboardContent() {
  await connection();

  const data = await getDashboardData();
  return <DashboardView data={data} />;
}

export default function DashboardPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <DashboardContent />
    </Suspense>
  );
}
