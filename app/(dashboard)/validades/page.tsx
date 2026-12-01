import { Suspense } from 'react';
import type { Metadata } from 'next';
import { listBatchesWithContext } from '@/services/batches.service';
import { BatchesView } from '@/components/batches/batches-view';
import { PageLoadingSkeleton } from '@/components/shared/page-header';
import { connection } from "next/server"

export const metadata: Metadata = {
  title: 'Validades e Lotes',
};

async function BatchesContent() {
  await connection();
  const { batches, suppliers, thresholds } = await listBatchesWithContext();
  return (
    <BatchesView
      batches={batches}
      suppliers={suppliers}
      thresholds={thresholds}
    />
  );
}

export default function BatchesPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <BatchesContent />
    </Suspense>
  );
}
