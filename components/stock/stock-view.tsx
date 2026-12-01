'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Boxes,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { Category, StockBatch, Supplier } from '@/types/database';
import type { ProductWithRelations, StockStatus } from '@/types/domain';
import { formatCurrency, formatQuantity } from '@/lib/utils/format';
import { getStockStatus } from '@/lib/utils/stock';
import { PageHeader } from '@/components/shared/page-header';
import { StockStatusBadge } from '@/components/shared/status-badges';
import { DataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  StockAdjustmentForm,
  StockEntryForm,
  StockExitForm,
} from '@/components/movements/movement-forms';

type StatusFilter = 'all' | 'critico' | StockStatus;

export function StockView({
  products,
  categories,
  suppliers,
  batches,
  allowExpiredConsumption,
}: {
  products: ProductWithRelations[];
  categories: Category[];
  suppliers: Supplier[];
  batches: StockBatch[];
  allowExpiredConsumption: boolean;
}) {
  const searchParams = useSearchParams();
  const initialStatus = (searchParams.get('status') as StatusFilter) || 'all';

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(initialStatus);
  const [categoryFilter, setCategoryFilter] = useState('all');

  const [quickAction, setQuickAction] = useState<{
    type: 'entry' | 'exit' | 'adjustment';
    product: ProductWithRelations;
  } | null>(null);

  const activeProducts = useMemo(
    () => products.filter((p) => p.is_active),
    [products]
  );

  const counts = useMemo(() => {
    let normal = 0;
    let low = 0;
    let zero = 0;
    for (const p of activeProducts) {
      const s = getStockStatus(p.current_quantity, p.min_stock);
      if (s === 'normal') normal += 1;
      else if (s === 'low') low += 1;
      else zero += 1;
    }
    return { normal, low, zero, critical: low + zero, total: activeProducts.length };
  }, [activeProducts]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return activeProducts.filter((p) => {
      const status = getStockStatus(p.current_quantity, p.min_stock);
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'critico'
          ? status === 'low' || status === 'zero'
          : status === statusFilter);
      const matchesCategory =
        categoryFilter === 'all' || p.category_id === categoryFilter;
      const matchesSearch =
        !term ||
        p.name.toLowerCase().includes(term) ||
        (p.sku ?? '').toLowerCase().includes(term) ||
        (p.storage_location ?? '').toLowerCase().includes(term);

      return matchesStatus && matchesCategory && matchesSearch;
    });
  }, [activeProducts, search, statusFilter, categoryFilter]);

  const columns: ColumnDef<ProductWithRelations>[] = [
    {
      accessorKey: 'name',
      header: 'Produto',
      cell: ({ row }) => {
        const p = row.original;
        return (
          <div className="min-w-[180px]">
            <Link
              href={`/produtos/${p.id}`}
              className="font-medium text-foreground hover:text-primary"
            >
              {p.name}
            </Link>
            <div className="text-xs text-muted-foreground">
              {p.category?.name}
              {p.storage_location ? ` · ${p.storage_location}` : ''}
            </div>
          </div>
        );
      },
    },
    {
      accessorKey: 'current_quantity',
      header: 'Disponível',
      cell: ({ row }) => {
        const p = row.original;
        return (
          <span className="font-semibold tabular-nums">
            {formatQuantity(p.current_quantity, p.unit?.code)}
          </span>
        );
      },
    },
    {
      accessorKey: 'min_stock',
      header: 'Est. Mínimo',
      cell: ({ row }) => {
        const p = row.original;
        return (
          <span className="tabular-nums text-muted-foreground">
            {formatQuantity(p.min_stock, p.unit?.code)}
          </span>
        );
      },
    },
    {
      id: 'status',
      header: 'Status',
      accessorFn: (row) => getStockStatus(row.current_quantity, row.min_stock),
      cell: ({ row }) => {
        const p = row.original;
        return (
          <StockStatusBadge
            status={getStockStatus(p.current_quantity, p.min_stock)}
          />
        );
      },
    },
    {
      id: 'estimated_value',
      header: 'Valor Est.',
      accessorFn: (row) =>
        row.unit_cost !== null ? row.current_quantity * row.unit_cost : 0,
      cell: ({ row }) => {
        const p = row.original;
        if (p.unit_cost === null) {
          return <span className="text-xs text-muted-foreground">—</span>;
        }
        return (
          <span className="tabular-nums text-sm">
            {formatCurrency(Math.max(0, p.current_quantity) * p.unit_cost)}
          </span>
        );
      },
    },
    {
      id: 'actions',
      header: () => <span className="block text-right">Ações rápidas</span>,
      enableSorting: false,
      cell: ({ row }) => {
        const p = row.original;
        return (
          <div className="flex items-center justify-end gap-1">
            <Button
              size="sm"
              variant="outline"
              onClick={() => setQuickAction({ type: 'entry', product: p })}
            >
              <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-700" />
              Entrada
            </Button>
            <Button
              size="sm"
              variant="outline"
              onClick={() => setQuickAction({ type: 'exit', product: p })}
              disabled={p.current_quantity <= 0}
            >
              <ArrowUpRight className="h-3.5 w-3.5 text-amber-600" />
              Saída
            </Button>
            <Button
              size="icon"
              variant="ghost"
              title="Ajuste de inventário"
              aria-label={`Ajustar estoque de ${p.name}`}
              onClick={() => setQuickAction({ type: 'adjustment', product: p })}
            >
              <SlidersHorizontal className="h-4 w-4" />
            </Button>
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Controle de Estoque"
        description="Acompanhe saldos disponíveis, limites mínimos e faça movimentações rápidas."
        actions={
          <Button asChild>
            <Link href="/movimentacoes?nova=entrada">Nova movimentação</Link>
          </Button>
        }
      />

      {/* Filtros rápidos de status */}
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={statusFilter === 'all' ? 'default' : 'outline'}
          onClick={() => setStatusFilter('all')}
        >
          Todos ({counts.total})
        </Button>
        <Button
          size="sm"
          variant={statusFilter === 'critico' ? 'default' : 'outline'}
          onClick={() => setStatusFilter('critico')}
        >
          Críticos ({counts.critical})
        </Button>
        <Button
          size="sm"
          variant={statusFilter === 'low' ? 'default' : 'outline'}
          onClick={() => setStatusFilter('low')}
        >
          Estoque baixo ({counts.low})
        </Button>
        <Button
          size="sm"
          variant={statusFilter === 'zero' ? 'default' : 'outline'}
          onClick={() => setStatusFilter('zero')}
        >
          Zerado ({counts.zero})
        </Button>
        <Button
          size="sm"
          variant={statusFilter === 'normal' ? 'default' : 'outline'}
          onClick={() => setStatusFilter('normal')}
        >
          Normal ({counts.normal})
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Filtrar por produto, SKU ou local..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger className="sm:w-64">
            <SelectValue placeholder="Categoria" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todas as categorias</SelectItem>
            {categories.map((c) => (
              <SelectItem key={c.id} value={c.id}>
                {c.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        pageSize={12}
        emptyState={
          <EmptyState
            icon={Boxes}
            title="Nenhum item encontrado no estoque"
            description="Cadastre produtos ou ajuste os filtros para visualizar os saldos."
            action={
              <Button asChild>
                <Link href="/produtos?novo=1">Cadastrar produto</Link>
              </Button>
            }
          />
        }
      />

      {/* Modal de Ação Rápida */}
      <Dialog
        open={Boolean(quickAction)}
        onOpenChange={(open) => !open && setQuickAction(null)}
      >
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {quickAction?.type === 'entry'
                ? 'Entrada rápida de estoque'
                : quickAction?.type === 'exit'
                  ? 'Saída rápida de estoque (FEFO)'
                  : 'Ajuste de inventário'}
            </DialogTitle>
            <DialogDescription>
              Produto: <strong>{quickAction?.product.name}</strong>
            </DialogDescription>
          </DialogHeader>

          {quickAction?.type === 'entry' && (
            <StockEntryForm
              products={products}
              suppliers={suppliers}
              defaultProductId={quickAction.product.id}
              onSuccess={() => setQuickAction(null)}
            />
          )}

          {quickAction?.type === 'exit' && (
            <StockExitForm
              products={products}
              batches={batches}
              defaultProductId={quickAction.product.id}
              allowExpiredConsumption={allowExpiredConsumption}
              onSuccess={() => setQuickAction(null)}
            />
          )}

          {quickAction?.type === 'adjustment' && (
            <StockAdjustmentForm
              products={products}
              batches={batches.filter(
                (b) => b.product_id === quickAction.product.id
              )}
              defaultProductId={quickAction.product.id}
              onSuccess={() => setQuickAction(null)}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
