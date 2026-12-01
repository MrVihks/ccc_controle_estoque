'use client';

import { useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { AlertTriangle, Info, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import type { StockBatch, Supplier } from '@/types/database';
import type { ProductWithRelations } from '@/types/domain';
import {
  stockAdjustmentSchema,
  stockEntrySchema,
  stockExitSchema,
  type StockAdjustmentInput,
  type StockEntryInput,
  type StockExitInput,
} from '@/lib/validations/movement';
import {
  registerStockAdjustmentAction,
  registerStockEntryAction,
  registerStockExitAction,
} from '@/actions/movements';
import {
  formatDateBR,
  formatQuantity,
  toSaoPauloDateTimeLocal,
} from '@/lib/utils/format';
import { allocateFefoBatches } from '@/lib/utils/stock';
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

const ENTRY_REASONS = [
  'Compra / Reposição',
  'Doação / Amostra de laboratório',
  'Devolução ao estoque',
  'Outro motivo',
];

const EXIT_REASONS = [
  'Atendimento / Consulta',
  'Oficina / Degustação',
  'Entrega de kit ao paciente',
  'Consumo interno',
  'Outro motivo',
];

const ADJUSTMENT_REASONS = [
  'Conferência de inventário',
  'Perda / Avaria',
  'Descarte por vencimento',
  'Correção de lançamento anterior',
];

export function StockEntryForm({
  products,
  suppliers,
  defaultProductId,
  onSuccess,
}: {
  products: ProductWithRelations[];
  suppliers: Supplier[];
  defaultProductId?: string;
  onSuccess?: () => void;
}) {
  const activeProducts = products.filter((p) => p.is_active);
  const defaultProduct = activeProducts.find((p) => p.id === defaultProductId);

  const form = useForm<StockEntryInput>({
    resolver: zodResolver(stockEntrySchema),
    defaultValues: {
      product_id: defaultProductId || activeProducts[0]?.id || '',
      quantity: 1,
      reason: 'Compra / Reposição',
      notes: '',
      movement_date: toSaoPauloDateTimeLocal(),
      unit_cost: defaultProduct?.unit_cost ?? null,
      batch_code: '',
      expiry_date: '',
      supplier_id: defaultProduct?.supplier_id ?? '',
    },
  });

  const selectedProductId = form.watch('product_id');
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );

  useEffect(() => {
    if (selectedProduct) {
      if (selectedProduct.supplier_id) {
        form.setValue('supplier_id', selectedProduct.supplier_id);
      }
      if (selectedProduct.unit_cost !== null) {
        form.setValue('unit_cost', selectedProduct.unit_cost);
      }
    }
  }, [selectedProduct, form]);

  async function onSubmit(values: StockEntryInput) {
    const res = await registerStockEntryAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao registrar entrada.');
      return;
    }
    toast.success('Entrada registrada no estoque com sucesso!');
    form.reset({
      product_id: values.product_id,
      quantity: 1,
      reason: 'Compra / Reposição',
      notes: '',
      movement_date: toSaoPauloDateTimeLocal(),
      unit_cost: selectedProduct?.unit_cost ?? null,
      batch_code: '',
      expiry_date: '',
      supplier_id: selectedProduct?.supplier_id ?? '',
    });
    onSuccess?.();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Produto *</Label>
        <Select
          value={selectedProductId}
          onValueChange={(val) => form.setValue('product_id', val)}
        >
          <SelectTrigger>
            <SelectValue placeholder="Selecione um produto" />
          </SelectTrigger>
          <SelectContent>
            {activeProducts.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} ({formatQuantity(p.current_quantity, p.unit?.code)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {form.formState.errors.product_id && (
          <p className="text-xs text-destructive">
            {form.formState.errors.product_id.message}
          </p>
        )}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="entry-qty">
            Quantidade ({selectedProduct?.unit?.code ?? 'UN'}) *
          </Label>
          <Input
            id="entry-qty"
            type="number"
            step="0.001"
            min="0.001"
            {...form.register('quantity')}
          />
          {form.formState.errors.quantity && (
            <p className="text-xs text-destructive">
              {form.formState.errors.quantity.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="entry-cost">Custo unitário (R$)</Label>
          <Input
            id="entry-cost"
            type="number"
            step="0.01"
            min="0"
            placeholder="Opcional"
            {...form.register('unit_cost')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="entry-batch">Código do lote</Label>
          <Input
            id="entry-batch"
            placeholder="Ex: LOTE-2026-01 (opcional)"
            {...form.register('batch_code')}
          />
          <p className="text-[11px] text-muted-foreground">
            Se vazio, um código de lote é gerado automaticamente.
          </p>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="entry-expiry">Data de validade</Label>
          <Input
            id="entry-expiry"
            type="date"
            {...form.register('expiry_date')}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Motivo *</Label>
          <Select
            value={form.watch('reason')}
            onValueChange={(val) => form.setValue('reason', val)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ENTRY_REASONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label>Fornecedor</Label>
          <Select
            value={form.watch('supplier_id') || 'none'}
            onValueChange={(val) =>
              form.setValue('supplier_id', val === 'none' ? '' : val)
            }
          >
            <SelectTrigger>
              <SelectValue placeholder="Opcional" />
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
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="entry-date">Data e hora</Label>
          <Input
            id="entry-date"
            type="datetime-local"
            {...form.register('movement_date')}
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="entry-notes">Observações</Label>
          <Input
            id="entry-notes"
            placeholder="Nota fiscal, observações..."
            {...form.register('notes')}
          />
        </div>
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting || activeProducts.length === 0}
      >
        {form.formState.isSubmitting && (
          <Loader2 className="h-4 w-4 animate-spin" />
        )}
        Confirmar entrada no estoque
      </Button>
    </form>
  );
}

export function StockExitForm({
  products,
  batches,
  defaultProductId,
  allowExpiredConsumption,
  onSuccess,
}: {
  products: ProductWithRelations[];
  batches: StockBatch[];
  defaultProductId?: string;
  allowExpiredConsumption: boolean;
  onSuccess?: () => void;
}) {
  const activeProducts = products.filter((p) => p.is_active);

  const form = useForm<StockExitInput>({
    resolver: zodResolver(stockExitSchema),
    defaultValues: {
      product_id: defaultProductId || activeProducts[0]?.id || '',
      quantity: 1,
      reason: 'Atendimento / Consulta',
      notes: '',
      movement_date: toSaoPauloDateTimeLocal(),
      batch_id: '',
      allow_expired_override: false,
    },
  });

  const selectedProductId = form.watch('product_id');
  const requestedQty = Number(form.watch('quantity') || 0);
  const selectedBatchId = form.watch('batch_id');
  const allowExpiredOverride = form.watch('allow_expired_override');

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );

  const productBatches = useMemo(
    () =>
      batches
        .filter((b) => b.product_id === selectedProductId && b.current_quantity > 0)
        .sort((a, b) => {
          if (a.expiry_date && b.expiry_date) {
            return a.expiry_date.localeCompare(b.expiry_date);
          }
          if (a.expiry_date) return -1;
          if (b.expiry_date) return 1;
          return a.entry_date.localeCompare(b.entry_date);
        }),
    [batches, selectedProductId]
  );

  const fefoPreview = useMemo(() => {
    if (selectedBatchId || productBatches.length === 0 || requestedQty <= 0) {
      return null;
    }
    return allocateFefoBatches(productBatches, requestedQty, {
      allowExpired: allowExpiredConsumption || allowExpiredOverride,
    });
  }, [
    selectedBatchId,
    productBatches,
    requestedQty,
    allowExpiredConsumption,
    allowExpiredOverride,
  ]);

  async function onSubmit(values: StockExitInput) {
    const res = await registerStockExitAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao registrar saída.');
      return;
    }
    toast.success('Saída registrada no estoque com sucesso!');
    form.reset({
      product_id: values.product_id,
      quantity: 1,
      reason: 'Atendimento / Consulta',
      notes: '',
      movement_date: toSaoPauloDateTimeLocal(),
      batch_id: '',
      allow_expired_override: false,
    });
    onSuccess?.();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Produto *</Label>
        <Select
          value={selectedProductId}
          onValueChange={(val) => {
            form.setValue('product_id', val);
            form.setValue('batch_id', '');
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Selecione um produto" />
          </SelectTrigger>
          <SelectContent>
            {activeProducts.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} (Disp.: {formatQuantity(p.current_quantity, p.unit?.code)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="exit-qty">
            Quantidade ({selectedProduct?.unit?.code ?? 'UN'}) *
          </Label>
          <Input
            id="exit-qty"
            type="number"
            step="0.001"
            min="0.001"
            {...form.register('quantity')}
          />
          {selectedProduct && (
            <p className="text-[11px] text-muted-foreground">
              Saldo disponível:{' '}
              <strong>
                {formatQuantity(
                  selectedProduct.current_quantity,
                  selectedProduct.unit?.code
                )}
              </strong>
            </p>
          )}
          {form.formState.errors.quantity && (
            <p className="text-xs text-destructive">
              {form.formState.errors.quantity.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label>Lote (FEFO automático por padrão)</Label>
          <Select
            value={selectedBatchId || 'fefo'}
            onValueChange={(val) =>
              form.setValue('batch_id', val === 'fefo' ? '' : val)
            }
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fefo">
                Automático (FEFO — vence primeiro)
              </SelectItem>
              {productBatches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  {b.batch_code} · Saldo:{' '}
                  {formatQuantity(b.current_quantity, selectedProduct?.unit?.code)}
                  {b.expiry_date ? ` · Val. ${formatDateBR(b.expiry_date)}` : ''}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      {fefoPreview && (
        <div className="rounded-lg border border-border bg-secondary/40 p-3 text-xs space-y-1.5">
          <div className="flex items-center gap-1.5 font-semibold text-foreground">
            <Info className="h-3.5 w-3.5 text-primary" />
            Previsão de retirada FEFO:
          </div>
          {fefoPreview.allocations.length > 0 ? (
            <ul className="space-y-1 text-muted-foreground">
              {fefoPreview.allocations.map((item) => (
                <li key={item.batchId}>
                  • Lote <span className="font-mono text-foreground">{item.batchCode}</span>:{' '}
                  <strong>
                    {formatQuantity(
                      item.allocatedQuantity,
                      selectedProduct?.unit?.code
                    )}
                  </strong>
                  {item.expiryDate
                    ? ` (Val.: ${formatDateBR(item.expiryDate)})`
                    : ' (Sem validade)'}
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-amber-700">
              Nenhum lote válido disponível para alocação automática.
            </p>
          )}
          {fefoPreview.skippedExpiredCount > 0 && (
            <p className="text-amber-700 flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {fefoPreview.skippedExpiredCount} lote(s) vencido(s) foram
              ignorados pela regra FEFO.
            </p>
          )}
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Motivo *</Label>
          <Select
            value={form.watch('reason')}
            onValueChange={(val) => form.setValue('reason', val)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {EXIT_REASONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="exit-date">Data e hora</Label>
          <Input
            id="exit-date"
            type="datetime-local"
            {...form.register('movement_date')}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="exit-notes">Observações</Label>
        <Textarea
          id="exit-notes"
          placeholder="Paciente, protocolo ou observação operacional..."
          {...form.register('notes')}
        />
      </div>

      {!allowExpiredConsumption && (
        <div className="flex items-center justify-between rounded-lg border border-border p-3">
          <div>
            <p className="text-xs font-medium">
              Permitir baixa excepcional de lote vencido
            </p>
            <p className="text-[11px] text-muted-foreground">
              Use apenas para descarte controlado ou exceção autorizada.
            </p>
          </div>
          <Switch
            checked={allowExpiredOverride}
            onCheckedChange={(checked) =>
              form.setValue('allow_expired_override', checked)
            }
          />
        </div>
      )}

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting || activeProducts.length === 0}
      >
        {form.formState.isSubmitting && (
          <Loader2 className="h-4 w-4 animate-spin" />
        )}
        Confirmar saída do estoque
      </Button>
    </form>
  );
}

export function StockAdjustmentForm({
  products,
  batches,
  defaultProductId,
  defaultReferenceMovementId,
  onSuccess,
}: {
  products: ProductWithRelations[];
  batches: StockBatch[];
  defaultProductId?: string;
  defaultReferenceMovementId?: string;
  onSuccess?: () => void;
}) {
  const activeProducts = products.filter((p) => p.is_active);
  const initialProduct = activeProducts.find((p) => p.id === defaultProductId) ?? activeProducts[0];

  const form = useForm<StockAdjustmentInput>({
    resolver: zodResolver(stockAdjustmentSchema),
    defaultValues: {
      product_id: initialProduct?.id || '',
      new_quantity: initialProduct?.current_quantity ?? 0,
      reason: 'Conferência de inventário',
      notes: '',
      movement_date: toSaoPauloDateTimeLocal(),
      batch_id: '',
      reference_movement_id: defaultReferenceMovementId ?? '',
    },
  });

  const selectedProductId = form.watch('product_id');
  const selectedBatchId = form.watch('batch_id');
  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId),
    [products, selectedProductId]
  );

  const productBatches = useMemo(
    () => batches.filter((b) => b.product_id === selectedProductId),
    [batches, selectedProductId]
  );

  const selectedBatch = productBatches.find((b) => b.id === selectedBatchId);
  const currentRefQty = selectedBatch
    ? selectedBatch.current_quantity
    : (selectedProduct?.current_quantity ?? 0);

  async function onSubmit(values: StockAdjustmentInput) {
    const res = await registerStockAdjustmentAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao registrar ajuste.');
      return;
    }
    toast.success('Ajuste de estoque registrado com rastreabilidade!');
    onSuccess?.();
  }

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <Label>Produto *</Label>
        <Select
          value={selectedProductId}
          onValueChange={(val) => {
            form.setValue('product_id', val);
            form.setValue('batch_id', '');
            const prod = products.find((p) => p.id === val);
            if (prod) form.setValue('new_quantity', prod.current_quantity);
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder="Selecione um produto" />
          </SelectTrigger>
          <SelectContent>
            {activeProducts.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name} (Atual: {formatQuantity(p.current_quantity, p.unit?.code)})
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {productBatches.length > 0 && (
        <div className="space-y-1.5">
          <Label>Escopo do ajuste</Label>
          <Select
            value={selectedBatchId || 'all'}
            onValueChange={(val) => {
              const nextBatchId = val === 'all' ? '' : val;
              form.setValue('batch_id', nextBatchId);
              const batch = productBatches.find((b) => b.id === nextBatchId);
              form.setValue(
                'new_quantity',
                batch
                  ? batch.current_quantity
                  : (selectedProduct?.current_quantity ?? 0)
              );
            }}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Estoque total do produto</SelectItem>
              {productBatches.map((b) => (
                <SelectItem key={b.id} value={b.id}>
                  Lote {b.batch_code} (Saldo:{' '}
                  {formatQuantity(b.current_quantity, selectedProduct?.unit?.code)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Quantidade atual</Label>
          <Input
            disabled
            value={formatQuantity(currentRefQty, selectedProduct?.unit?.code)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="adj-new-qty">
            Nova quantidade ({selectedProduct?.unit?.code ?? 'UN'}) *
          </Label>
          <Input
            id="adj-new-qty"
            type="number"
            step="0.001"
            min="0"
            {...form.register('new_quantity')}
          />
          {form.formState.errors.new_quantity && (
            <p className="text-xs text-destructive">
              {form.formState.errors.new_quantity.message}
            </p>
          )}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label>Motivo do ajuste *</Label>
          <Select
            value={form.watch('reason')}
            onValueChange={(val) => form.setValue('reason', val)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {ADJUSTMENT_REASONS.map((r) => (
                <SelectItem key={r} value={r}>
                  {r}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          {form.formState.errors.reason && (
            <p className="text-xs text-destructive">
              {form.formState.errors.reason.message}
            </p>
          )}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="adj-date">Data e hora</Label>
          <Input
            id="adj-date"
            type="datetime-local"
            {...form.register('movement_date')}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="adj-notes">Observações de auditoria</Label>
        <Textarea
          id="adj-notes"
          placeholder="Descreva a causa da divergência, perda ou correção..."
          {...form.register('notes')}
        />
      </div>

      <Button
        type="submit"
        className="w-full"
        disabled={form.formState.isSubmitting || activeProducts.length === 0}
      >
        {form.formState.isSubmitting && (
          <Loader2 className="h-4 w-4 animate-spin" />
        )}
        Registrar ajuste de estoque
      </Button>
    </form>
  );
}
