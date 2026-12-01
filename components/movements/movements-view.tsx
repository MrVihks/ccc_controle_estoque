'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import type { ColumnDef } from '@tanstack/react-table';
import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import type { MovementType, StockBatch, Supplier } from '@/types/database';
import type { MovementWithRelations, ProductWithRelations } from '@/types/domain';
import {
  formatDateBR,
  formatDateTimeBR,
  formatQuantity,
} from '@/lib/utils/format';
import { PageHeader } from '@/components/shared/page-header';
import { MovementTypeBadge } from '@/components/shared/status-badges';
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
} from './movement-forms';

type MovementTab = 'entrada' | 'saida' | 'ajuste';

function resolveTab(param: string | null): MovementTab | null {
  if (param === 'entrada' || param === 'saida' || param === 'ajuste') {
    return param;
  }
  return null;
}

export function MovementsView({
  movements,
  products,
  batches,
  suppliers,
  allowExpiredConsumption,
}: {
  movements: MovementWithRelations[];
  products: ProductWithRelations[];
  batches: StockBatch[];
  suppliers: Supplier[];
  allowExpiredConsumption: boolean;
}) {
  const searchParams = useSearchParams();
  const initialTab = resolveTab(searchParams.get('nova'));
  const initialProductId = searchParams.get('produto') ?? undefined;

  const [dialogOpen, setDialogOpen] = useState(Boolean(initialTab));
  const [activeTab, setActiveTab] = useState<MovementTab>(
    initialTab ?? 'entrada'
  );
  const [correctionRef, setCorrectionRef] = useState<{
    productId: string;
    movementId: string;
  } | null>(null);

  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | MovementType>('all');
  const [productFilter, setProductFilter] = useState('all');

  function openNewMovement(tab: MovementTab) {
    setCorrectionRef(null);
    setActiveTab(tab);
    setDialogOpen(true);
  }

  function openCorrection(mov: MovementWithRelations) {
    setCorrectionRef({ productId: mov.product_id, movementId: mov.id });
    setActiveTab('ajuste');
    setDialogOpen(true);
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return movements.filter((m) => {
      const matchesType = typeFilter === 'all' || m.movement_type === typeFilter;
      const matchesProd =
        productFilter === 'all' || m.product_id === productFilter;
      const batchesText = (m.batch_movements ?? [])
        .map((bm) => bm.batch?.batch_code ?? '')
        .join(' ')
        .toLowerCase();
      const matchesSearch =
        !term ||
        (m.product?.name ?? '').toLowerCase().includes(term) ||
        m.reason.toLowerCase().includes(term) ||
        (m.notes ?? '').toLowerCase().includes(term) ||
        batchesText.includes(term);
      return matchesType && matchesProd && matchesSearch;
    });
  }, [movements, typeFilter, productFilter, search]);

  const columns: ColumnDef<MovementWithRelations>[] = [
    {
      accessorKey: 'movement_date',
      header: 'Data / Hora',
      cell: ({ row }) => (
        <span className="whitespace-nowrap text-xs text-foreground">
          {formatDateTimeBR(row.original.movement_date)}
        </span>
      ),
    },
    {
      accessorKey: 'movement_type',
      header: 'Tipo',
      cell: ({ row }) => (
        <MovementTypeBadge type={row.original.movement_type} />
      ),
    },
    {
      id: 'product',
      header: 'Produto',
      accessorFn: (row) => row.product?.name ?? '',
      cell: ({ row }) => {
        const m = row.original;
        return m.product ? (
          <Link
            href={`/produtos/${m.product.id}`}
            className="font-medium text-foreground hover:text-primary"
          >
            {m.product.name}
          </Link>
        ) : (
          '—'
        );
      },
    },
    {
      accessorKey: 'quantity_delta',
      header: 'Movimentação',
      cell: ({ row }) => {
        const m = row.original;
        const unit = m.product?.unit?.code;
        return (
          <div className="tabular-nums">
            <span
              className={`font-semibold ${
                m.quantity_delta >= 0 ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {m.quantity_delta >= 0 ? '+' : ''}
              {formatQuantity(m.quantity_delta, unit)}
            </span>
            <p className="text-[11px] text-muted-foreground">
              {formatQuantity(m.previous_quantity, unit)} →{' '}
              {formatQuantity(m.new_quantity, unit)}
            </p>
          </div>
        );
      },
    },
    {
      id: 'batches',
      header: 'Lote(s)',
      enableSorting: false,
      cell: ({ row }) => {
        const bms = row.original.batch_movements ?? [];
        if (bms.length === 0) {
          return <span className="text-xs text-muted-foreground">—</span>;
        }
        return (
          <div className="space-y-0.5 text-xs">
            {bms.map((bm) => (
              <div key={bm.id} className="font-mono">
                {bm.batch?.batch_code}
                {bm.batch?.expiry_date
                  ? ` (${formatDateBR(bm.batch.expiry_date)})`
                  : ''}
              </div>
            ))}
          </div>
        );
      },
    },
    {
      accessorKey: 'reason',
      header: 'Motivo / Observações',
      cell: ({ row }) => {
        const m = row.original;
        return (
          <div className="max-w-[260px]">
            <p className="text-sm text-foreground">{m.reason}</p>
            {m.notes && (
              <p className="text-xs text-muted-foreground line-clamp-2">
                {m.notes}
              </p>
            )}
            {m.reference_movement_id && (
              <p className="text-[11px] text-primary">
                Correção vinculada a lançamento anterior
              </p>
            )}
          </div>
        );
      },
    },
    {
      id: 'creator',
      header: 'Responsável',
      cell: ({ row }) => (
        <span className="text-xs text-muted-foreground">
          {row.original.creator?.full_name ||
            row.original.creator?.email ||
            '—'}
        </span>
      ),
    },
    {
      id: 'actions',
      header: () => <span className="block text-right">Rastreabilidade</span>,
      enableSorting: false,
      cell: ({ row }) => (
        <div className="text-right">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openCorrection(row.original)}
            title="Registrar ajuste corretivo mantendo histórico imutável"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Corrigir
          </Button>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Movimentações de Estoque"
        description="Histórico imutável de entradas, saídas (FEFO) e ajustes de inventário."
        actions={
          <>
            <Button
              variant="outline"
              size="sm"
              onClick={() => openNewMovement('ajuste')}
            >
              <SlidersHorizontal className="h-4 w-4" />
              Ajuste
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => openNewMovement('saida')}
            >
              <ArrowUpRight className="h-4 w-4 text-amber-600" />
              Registrar saída
            </Button>
            <Button size="sm" onClick={() => openNewMovement('entrada')}>
              <ArrowDownLeft className="h-4 w-4" />
              Registrar entrada
            </Button>
          </>
        }
      />

      {/* Filtros */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar produto, lote ou motivo..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select
          value={typeFilter}
          onValueChange={(v) => setTypeFilter(v as 'all' | MovementType)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Tipo" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os tipos</SelectItem>
            <SelectItem value="entry">Somente Entradas</SelectItem>
            <SelectItem value="exit">Somente Saídas</SelectItem>
            <SelectItem value="adjustment">Somente Ajustes</SelectItem>
          </SelectContent>
        </Select>

        <Select value={productFilter} onValueChange={setProductFilter}>
          <SelectTrigger>
            <SelectValue placeholder="Produto" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os produtos</SelectItem>
            {products.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <DataTable
        columns={columns}
        data={filtered}
        pageSize={15}
        emptyState={
          <EmptyState
            icon={ArrowLeftRight}
            title="Nenhuma movimentação registrada"
            description="Registre entradas, saídas ou ajustes para acompanhar toda a rastreabilidade do estoque."
            action={
              <Button onClick={() => openNewMovement('entrada')}>
                <ArrowDownLeft className="h-4 w-4" />
                Registrar primeira entrada
              </Button>
            }
          />
        }
      />

      {/* Modal de Nova Movimentação */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Nova movimentação de estoque</DialogTitle>
            <DialogDescription>
              Todas as operações são atômicas e ficam registradas permanentemente no histórico.
            </DialogDescription>
          </DialogHeader>

          <Tabs
            value={activeTab}
            onValueChange={(v) => setActiveTab(v as MovementTab)}
          >
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="entrada">Entrada</TabsTrigger>
              <TabsTrigger value="saida">Saída (FEFO)</TabsTrigger>
              <TabsTrigger value="ajuste">Ajuste</TabsTrigger>
            </TabsList>

            <TabsContent value="entrada">
              <StockEntryForm
                products={products}
                suppliers={suppliers}
                defaultProductId={initialProductId}
                onSuccess={() => setDialogOpen(false)}
              />
            </TabsContent>

            <TabsContent value="saida">
              <StockExitForm
                products={products}
                batches={batches}
                defaultProductId={initialProductId}
                allowExpiredConsumption={allowExpiredConsumption}
                onSuccess={() => setDialogOpen(false)}
              />
            </TabsContent>

            <TabsContent value="ajuste">
              <StockAdjustmentForm
                products={products}
                batches={batches}
                defaultProductId={
                  correctionRef?.productId ?? initialProductId
                }
                defaultReferenceMovementId={correctionRef?.movementId}
                onSuccess={() => setDialogOpen(false)}
              />
            </TabsContent>
          </Tabs>
        </DialogContent>
      </Dialog>
    </div>
  );
}
