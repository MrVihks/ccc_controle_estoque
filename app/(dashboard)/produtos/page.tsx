import { Suspense } from 'react';
import type { Metadata } from 'next';
import { listProductsWithMetadata } from '@/services/products.service';
import { ProductsView } from '@/components/products/products-view';
import { PageLoadingSkeleton } from '@/components/shared/page-header';
import { connection } from "next/server"


export const metadata: Metadata = {
  title: 'Produtos',
};

async function ProductsContent() {
  await connection();

  const { products, categories, units, suppliers, batchesByProduct } =
    await listProductsWithMetadata();

  return (
    <ProductsView
      products={products}
      categories={categories}
      units={units}
      suppliers={suppliers}
      batchesByProduct={batchesByProduct}
    />
  );
}

export default function ProductsPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <ProductsContent />
    </Suspense>
  );
}
