import { Suspense } from 'react';
import type { Metadata } from 'next';
import { listCategories } from '@/services/categories.service';
import { CategoriesView } from '@/components/categories/categories-view';
import { PageLoadingSkeleton } from '@/components/shared/page-header';
import { connection } from "next/server"

export const metadata: Metadata = {
  title: 'Categorias',
};

async function CategoriesContent() {
  await connection();
  
  const categories = await listCategories();
  return <CategoriesView categories={categories} />;
}

export default function CategoriesPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <CategoriesContent />
    </Suspense>
  );
}
