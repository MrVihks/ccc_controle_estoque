'use client';

import { useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  CalendarClock,
  Edit2,
  Loader2,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Supplier } from '@/types/database';
import type { BatchWithProduct, ExpiryThresholds } from '@/types/domain';
import { batchUpdateSchema, type BatchUpdateInput } from '@/lib/validations/batch';
import { updateBatchAction } from '@/actions/batches';
import { registerStockAdjustmentAction } from '@/actions/movements';
import {
  formatCurrency,
  formatDateBR,
  formatQuantity,
} from '@/lib/utils/format';
import { getExpiryStatus } from '@/lib/utils/stock';
import { PageHeader } from '@/components/shared/page-header';
import { ExpiryStatusBadge } from '@/components/shared/status-badges';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type ExpiryFilter =
  | 'all'
  | 'vencidos'
  | 'proximos'
  | 'critical'
  | 'warning'
  | 'notice'
  | 'valid';

export function BatchesView({
  batches,
  suppliers,
  thresholds,
}: {
  batches: BatchWithProduct[];
  suppliers: Supplier[];
  thresholds: ExpiryThresholds;
}) {
  const searchParams = useSearchParams();
  const initialFilter = (searchParams.get('filtro') as ExpiryFilter) || 'all';

  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ExpiryFilter>(initialFilter);
  const [onlyWithStock, setOnlyWithStock] = useState(true);
  const [editing, setEditing] = useState<BatchWithProduct | null>(null);
  const [discarding, setDiscarding] = useState<BatchWithProduct | null>(null);
  const [discardLoading, setDiscardLoading] = useState(false);

  const form = useForm<BatchUpdateInput>({
    resolver: zodResolver(batchUpdateSchema),
  });

  function openEdit(batch: BatchWithProduct) {
    setEditing(batch);
    form.reset({
      batch_code: batch.batch_code,
      expiry_date: batch.expiry_date ?? '',
      supplier_id: batch.supplier_id ?? '',
      acquisition_cost: batch.acquisition_cost,
      notes: batch.notes ?? '',
      is_active: batch.is_active,
    });
  }

  async function onSubmit(values: BatchUpdateInput) {
    if (!editing) return;
    const res = await updateBatchAction(editing.id, values);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao atualizar lote.');
      return;
    }
    toast.success('Lote atualizado com sucesso!');
    setEditing(null);
  }

  async function handleDiscardBatch() {
    if (!discarding) return;
    setDiscardLoading(true);
    const res = await registerStockAdjustmentAction({
      product_id: discarding.product_id,
      batch_id: discarding.id,
      new_quantity: 0,
      reason: 'Descarte por vencimento',
      notes: `Baixa integral do lote ${discarding.batch_code} (Validade: ${formatDateBR(discarding.expiry_date)})`,
    });
    setDiscardLoading(false);

    if (!res.success) {
      toast.error(res.error ?? 'Erro ao registrar baixa do lote.');
      return;
    }
    toast.success('Lote zerado via ajuste de descarte com rastreabilidade!');
    setDiscarding(null);
  }

  const enriched = useMemo(
    () =>
      batches.map((b) => ({
        batch: b,
        expiry: getExpiryStatus(b.expiry_date, thresholds),
      })),
    [batches, thresholds]
  );

  const counts = useMemo(() => {
    const withStock = enriched.filter((x) => x.batch.current_quantity > 0);
    return {
      expired: withStock.filter((x) => x.expiry.status === 'expired').length,
      soon: withStock.filter(
        (x) =>
          x.expiry.status === 'critical' ||
          x.expiry.status === 'warning' ||
          x.expiry.status === 'notice'
      ).length,
      critical: withStock.filter((x) => x.expiry.status === 'critical').length,
      warning: withStock.filter((x) => x.expiry.status === 'warning').length,
      notice: withStock.filter((x) => x.expiry.status === 'notice').length,
    };
  }, [enriched]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return enriched.filter(({ batch, expiry }) => {
      if (onlyWithStock && batch.current_quantity <= 0) return false;

      const matchesSearch =
        !term ||
        batch.batch_code.toLowerCase().includes(term) ||
        batch.product.name.toLowerCase().includes(term) ||
        (batch.product.sku ?? '').toLowerCase().includes(term);

      if (!matchesSearch) return false;

      switch (filter) {
        case 'vencidos':
          return expiry.status === 'expired';
        case 'proximos':
          return (
            expiry.status === 'critical' ||
            expiry.status === 'warning' ||
            expiry.status === 'notice'
          );
        case 'critical':
          return expiry.status === 'critical';
        case 'warning':
          return expiry.status === 'warning';
        case 'notice':
          return expiry.status === 'notice';
        case 'valid':
          return expiry.status === 'valid';
        default:
          return true;
      }
    });
  }, [enriched, onlyWithStock, search, filter]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Validades e Lotes (FEFO)"
        description="Acompanhe vencimentos por lote e priorize a saída dos itens mais próximos do vencimento."
      />

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={filter === 'all' ? 'default' : 'outline'}
          onClick={() => setFilter('all')}
        >
          Todos
        </Button>
        <Button
          size="sm"
          variant={filter === 'vencidos' ? 'destructive' : 'outline'}
          onClick={() => setFilter('vencidos')}
        >
          Vencidos ({counts.expired})
        </Button>
        <Button
          size="sm"
          variant={filter === 'proximos' ? 'default' : 'outline'}
          onClick={() => setFilter('proximos')}
        >
          Próximos do vencimento ({counts.soon})
        </Button>
        <Button
          size="sm"
          variant={filter === 'critical' ? 'default' : 'outline'}
          onClick={() => setFilter('critical')}
        >
          Até {thresholds.criticalDays}d ({counts.critical})
        </Button>
        <Button
          size="sm"
          variant={filter === 'warning' ? 'default' : 'outline'}
          onClick={() => setFilter('warning')}
        >
          Até {thresholds.warningDays}d ({counts.warning})
        </Button>
        <Button
          size="sm"
          variant={filter === 'notice' ? 'default' : 'outline'}
          onClick={() => setFilter('notice')}
        >
          Até {thresholds.noticeDays}d ({counts.notice})
        </Button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por lote ou produto..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <div className="flex items-center gap-2">
          <Switch
            id="only-stock"
            checked={onlyWithStock}
            onCheckedChange={setOnlyWithStock}
          />
          <Label htmlFor="only-stock" className="text-sm cursor-pointer">
            Somente lotes com saldo disponível
          </Label>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={CalendarClock}
          title="Nenhum lote encontrado"
          description="Os lotes são criados automaticamente ao registrar entradas de produtos com controle de validade."
          action={
            <Button asChild>
              <Link href="/movimentacoes?nova=entrada">Registrar entrada</Link>
            </Button>
          }
        />
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produto</TableHead>
                <TableHead>Lote</TableHead>
                <TableHead>Entrada</TableHead>
                <TableHead>Validade</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Saldo</TableHead>
                <TableHead>Custo Aq.</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map(({ batch, expiry }) => (
                <TableRow key={batch.id}>
                  <TableCell>
                    <Link
                      href={`/produtos/${batch.product.id}`}
                      className="font-medium text-foreground hover:text-primary"
                    >
                      {batch.product.name}
                    </Link>
                    <div className="text-xs text-muted-foreground">
                      {batch.supplier?.trade_name ||
                        batch.supplier?.name ||
                        batch.product.category?.name}
                    </div>
                  </TableCell>
                  <TableCell className="font-mono text-xs font-medium">
                    {batch.batch_code}
                  </TableCell>
                  <TableCell className="text-xs">
                    {formatDateBR(batch.entry_date)}
                  </TableCell>
                  <TableCell className="text-xs font-medium">
                    {formatDateBR(batch.expiry_date)}
                  </TableCell>
                  <TableCell>
                    <ExpiryStatusBadge
                      status={expiry.status}
                      daysRemaining={expiry.daysRemaining}
                      thresholds={thresholds}
                    />
                  </TableCell>
                  <TableCell className="font-semibold tabular-nums">
                    {formatQuantity(
                      batch.current_quantity,
                      batch.product.unit?.code
                    )}
                  </TableCell>
                  <TableCell className="text-xs tabular-nums">
                    {formatCurrency(batch.acquisition_cost)}
                  </TableCell>
                  <TableCell className="text-right">
                    <div className="flex items-center justify-end gap-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => openEdit(batch)}
                      >
                        <Edit2 className="h-3.5 w-3.5" />
                        Editar
                      </Button>
                      {batch.current_quantity > 0 &&
                        expiry.status === 'expired' && (
                          <Button
                            variant="destructive"
                            size="sm"
                            onClick={() => setDiscarding(batch)}
                          >
                            <SlidersHorizontal className="h-3.5 w-3.5" />
                            Descartar
                          </Button>
                        )}
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Modal Editar Lote */}
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar lote</DialogTitle>
            <DialogDescription>
              Produto: <strong>{editing?.product.name}</strong>
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="batch-code">Código do lote *</Label>
                <Input id="batch-code" {...form.register('batch_code')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="batch-exp">Data de validade</Label>
                <Input
                  id="batch-exp"
                  type="date"
                  {...form.register('expiry_date')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Fornecedor</Label>
                <Select
                  value={form.watch('supplier_id') || 'none'}
                  onValueChange={(v) =>
                    form.setValue('supplier_id', v === 'none' ? '' : v)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não informado</SelectItem>
                    {suppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.trade_name || s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="batch-cost">Custo de aquisição (R$)</Label>
                <Input
                  id="batch-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  {...form.register('acquisition_cost')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="batch-notes">Observações</Label>
              <Textarea id="batch-notes" {...form.register('notes')} />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Salvar lote
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Descarte de Lote Vencido */}
      <Dialog
        open={Boolean(discarding)}
        onOpenChange={(open) => !open && setDiscarding(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar descarte de lote vencido</DialogTitle>
            <DialogDescription>
              Será registrado um ajuste de estoque zerando o lote{' '}
              <strong className="font-mono">{discarding?.batch_code}</strong> (
              {formatQuantity(
                discarding?.current_quantity,
                discarding?.product.unit?.code
              )}
              ) de <strong>{discarding?.product.name}</strong>, preservando o histórico de perdas.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setDiscarding(null)}
              disabled={discardLoading}
            >
              Cancelar
            </Button>
            <Button
              variant="destructive"
              onClick={handleDiscardBatch}
              disabled={discardLoading}
            >
              {discardLoading && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirmar descarte
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
