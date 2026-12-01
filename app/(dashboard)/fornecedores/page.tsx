import { Suspense } from 'react';
import type { Metadata } from 'next';
import { listSuppliers } from '@/services/suppliers.service';
import { SuppliersView } from '@/components/suppliers/suppliers-view';
import { PageLoadingSkeleton } from '@/components/shared/page-header';

export const metadata: Metadata = {
  title: 'Fornecedores',
};

async function SuppliersContent() {
  const suppliers = await listSuppliers();
  return <SuppliersView suppliers={suppliers} />;
}

export default function SuppliersPage() {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <SuppliersContent />
    </Suspense>
  );
}
