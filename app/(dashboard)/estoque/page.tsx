import { Suspense } from 'react';
import type { Metadata } from 'next';
import { listProductsWithMetadata } from '@/services/products.service';
import { getCurrentUserProfile } from '@/lib/supabase/auth';
import { StockView } from '@/components/stock/stock-view';
import { PageLoadingSkeleton } from '@/components/shared/page-header';
import { connection } from "next/server"


export const metadata: Metadata = {
  title: 'Estoque',
};

async function StockContent() {
  await connection();

  const [{ products, categories, suppliers, batchesByProduct }, { settings }] =
    await Promise.all([listProductsWithMetadata(), getCurrentUserProfile()]);

  const allBatches = Object.values(batchesByProduct).flat();

  return (
    <StockView
      products={products}
      categories={categories}
      suppliers={suppliers}
      batches={allBatches}
      allowExpiredConsumption={settings?.allow_expired_consumption ?? false}
    />
  );
}

export default function StockPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <StockContent />
    </Suspense>
  );
}
