import { Suspense } from 'react';
import type { Metadata } from 'next';
import { listMovementsPageData } from '@/services/movements.service';
import { MovementsView } from '@/components/movements/movements-view';
import { PageLoadingSkeleton } from '@/components/shared/page-header';
import { connection } from "next/server"

export const metadata: Metadata = {
  title: 'Movimentações',
};

async function MovementsContent() {
  await connection();

  const {
    movements,
    products,
    batches,
    suppliers,
    allowExpiredConsumption,
  } = await listMovementsPageData();

  return (
    <MovementsView
      movements={movements}
      products={products}
      batches={batches}
      suppliers={suppliers}
      allowExpiredConsumption={allowExpiredConsumption}
    />
  );
}

export default function MovementsPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <MovementsContent />
    </Suspense>
  );
}
