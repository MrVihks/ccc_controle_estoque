import { Suspense } from 'react';
import type { Metadata } from 'next';
import { listProductsWithMetadata } from '@/services/products.service';
import { listBatchesWithContext } from '@/services/batches.service';
import { listMovementsPageData } from '@/services/movements.service';
import { ReportsView } from '@/components/reports/reports-view';
import { PageLoadingSkeleton } from '@/components/shared/page-header';
import { connection } from "next/server"

export const metadata: Metadata = {
  title: 'Relatórios',
};

async function ReportsContent() {
  await connection();
  const [{ products, categories }, { batches, thresholds }, { movements }] =
    await Promise.all([
      listProductsWithMetadata(),
      listBatchesWithContext(),
      listMovementsPageData(),
    ]);

  return (
    <ReportsView
      products={products}
      categories={categories}
      batches={batches}
      movements={movements}
      thresholds={thresholds}
    />
  );
}

export default function ReportsPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <ReportsContent />
    </Suspense>
  );
}
