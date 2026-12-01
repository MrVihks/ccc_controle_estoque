'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  AlertCircle,
  Edit2,
  Eye,
  Loader2,
  MoreHorizontal,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Category, StockBatch, Supplier, Unit } from '@/types/database';
import type { ProductWithRelations } from '@/types/domain';
import {
  productCreateSchema,
  productUpdateSchema,
  type ProductCreateInput,
  type ProductUpdateInput,
} from '@/lib/validations/product';
import {
  createProductAction,
  deleteProductAction,
  toggleProductStatusAction,
  updateProductAction,
} from '@/actions/products';
import {
  formatCurrency,
  formatDateBR,
  formatQuantity,
} from '@/lib/utils/format';
import { getExpiryStatus, getStockStatus } from '@/lib/utils/stock';
import { PageHeader } from '@/components/shared/page-header';
import {
  ActiveStatusBadge,
  ExpiryStatusBadge,
  StockStatusBadge,
} from '@/components/shared/status-badges';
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
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

type SortOption = 'name_asc' | 'qty_asc' | 'qty_desc' | 'expiry_asc' | 'created_desc';

export function ProductsView({
  products,
  categories,
  units,
  suppliers,
  batchesByProduct,
}: {
  products: ProductWithRelations[];
  categories: Category[];
  units: Unit[];
  suppliers: Supplier[];
  batchesByProduct: Record<string, StockBatch[]>;
}) {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const initialCategory = searchParams.get('categoria') ?? 'all';
  const initialSupplier = searchParams.get('fornecedor') ?? 'all';
  const openNewParam = searchParams.get('novo') === '1';

  const [search, setSearch] = useState(initialQuery);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [supplierFilter, setSupplierFilter] = useState(initialSupplier);
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [sortBy, setSortBy] = useState<SortOption>('name_asc');

  const [createOpen, setCreateOpen] = useState(openNewParam);
  const [editing, setEditing] = useState<ProductWithRelations | null>(null);
  const [deleting, setDeleting] = useState<ProductWithRelations | null>(null);

  useEffect(() => {
    setSearch(searchParams.get('q') ?? '');
  }, [searchParams]);

  const activeCategories = categories.filter((c) => c.is_active);
  const activeSuppliers = suppliers.filter((s) => s.is_active);

  const createForm = useForm<ProductCreateInput>({
    resolver: zodResolver(productCreateSchema),
    defaultValues: {
      name: '',
      description: '',
      sku: '',
      barcode: '',
      category_id: activeCategories[0]?.id ?? '',
      unit_id: units[0]?.id ?? '',
      initial_quantity: 0,
      min_stock: 0,
      unit_cost: null,
      supplier_id: '',
      storage_location: '',
      track_batches: true,
      is_active: true,
      initial_batch_code: '',
      initial_expiry_date: '',
    },
  });

  const editForm = useForm<ProductUpdateInput>({
    resolver: zodResolver(productUpdateSchema),
  });

  function openCreateDialog() {
    createForm.reset({
      name: '',
      description: '',
      sku: '',
      barcode: '',
      category_id: activeCategories[0]?.id ?? '',
      unit_id: units[0]?.id ?? '',
      initial_quantity: 0,
      min_stock: 0,
      unit_cost: null,
      supplier_id: '',
      storage_location: '',
      track_batches: true,
      is_active: true,
      initial_batch_code: '',
      initial_expiry_date: '',
    });
    setCreateOpen(true);
  }

  function openEditDialog(product: ProductWithRelations) {
    editForm.reset({
      name: product.name,
      description: product.description ?? '',
      sku: product.sku ?? '',
      barcode: product.barcode ?? '',
      category_id: product.category_id,
      unit_id: product.unit_id,
      min_stock: product.min_stock,
      unit_cost: product.unit_cost,
      supplier_id: product.supplier_id ?? '',
      storage_location: product.storage_location ?? '',
      track_batches: product.track_batches,
      is_active: product.is_active,
    });
    setEditing(product);
  }

  async function onCreateSubmit(values: ProductCreateInput) {
    const res = await createProductAction(values);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao cadastrar produto.');
      return;
    }
    toast.success('Produto cadastrado com sucesso!');
    setCreateOpen(false);
  }

  async function onEditSubmit(values: ProductUpdateInput) {
    if (!editing) return;
    const res = await updateProductAction(editing.id, values);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao atualizar produto.');
      return;
    }
    toast.success('Produto atualizado com sucesso!');
    setEditing(null);
  }

  async function handleToggleStatus(product: ProductWithRelations) {
    const res = await toggleProductStatusAction(product.id, !product.is_active);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao alterar status.');
      return;
    }
    toast.success(
      product.is_active ? 'Produto desativado.' : 'Produto reativado.'
    );
  }

  async function handleDelete() {
    if (!deleting) return;
    const res = await deleteProductAction(deleting.id);
    if (!res.success) {
      toast.error(res.error ?? 'Não foi possível excluir o produto.');
      setDeleting(null);
      return;
    }
    toast.success('Produto excluído.');
    setDeleting(null);
  }

  const filteredAndSorted = useMemo(() => {
    const term = search.trim().toLowerCase();

    const filtered = products.filter((p) => {
      const batches = batchesByProduct[p.id] ?? [];
      const matchesBatch = batches.some((b) =>
        b.batch_code.toLowerCase().includes(term)
      );

      const matchesSearch =
        !term ||
        p.name.toLowerCase().includes(term) ||
        (p.sku ?? '').toLowerCase().includes(term) ||
        (p.barcode ?? '').toLowerCase().includes(term) ||
        (p.category?.name ?? '').toLowerCase().includes(term) ||
        matchesBatch;

      const matchesCategory =
        categoryFilter === 'all' || p.category_id === categoryFilter;
      const matchesSupplier =
        supplierFilter === 'all' || p.supplier_id === supplierFilter;
      const matchesStatus =
        statusFilter === 'all' ||
        (statusFilter === 'active' ? p.is_active : !p.is_active);

      return matchesSearch && matchesCategory && matchesSupplier && matchesStatus;
    });

    return [...filtered].sort((a, b) => {
      switch (sortBy) {
        case 'name_asc':
          return a.name.localeCompare(b.name, 'pt-BR');
        case 'qty_asc':
          return a.current_quantity - b.current_quantity;
        case 'qty_desc':
          return b.current_quantity - a.current_quantity;
        case 'expiry_asc': {
          if (a.nearest_expiry_date && b.nearest_expiry_date) {
            return a.nearest_expiry_date.localeCompare(b.nearest_expiry_date);
          }
          if (a.nearest_expiry_date) return -1;
          if (b.nearest_expiry_date) return 1;
          return a.name.localeCompare(b.name, 'pt-BR');
        }
        case 'created_desc':
          return b.created_at.localeCompare(a.created_at);
      }
    });
  }, [
    products,
    batchesByProduct,
    search,
    categoryFilter,
    supplierFilter,
    statusFilter,
    sortBy,
  ]);

  const initialQtyWatch = Number(createForm.watch('initial_quantity') || 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Produtos"
        description="Catálogo completo de alimentos, suplementos, insumos e materiais."
        actions={
          <Button onClick={openCreateDialog}>
            <Plus className="h-4 w-4" />
            Novo produto
          </Button>
        }
      />

      {activeCategories.length === 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-2.5">
            <AlertCircle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold">Cadastre ao menos uma categoria</p>
              <p className="text-xs text-amber-800">
                Antes de cadastrar produtos, crie categorias (ex: Alimentos, Suplementos, Embalagens).
              </p>
            </div>
          </div>
          <Button asChild size="sm" variant="outline" className="bg-white">
            <Link href="/categorias">Ir para Categorias</Link>
          </Button>
        </div>
      )}

      {/* Filtros e Busca */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="relative lg:col-span-2">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, SKU, código de barras ou lote..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>

        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
          <SelectTrigger>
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

        <Select
          value={statusFilter}
          onValueChange={(v) => setStatusFilter(v as 'all' | 'active' | 'inactive')}
        >
          <SelectTrigger>
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">Todos os status</SelectItem>
            <SelectItem value="active">Somente ativos</SelectItem>
            <SelectItem value="inactive">Somente inativos</SelectItem>
          </SelectContent>
        </Select>

        <Select value={sortBy} onValueChange={(v) => setSortBy(v as SortOption)}>
          <SelectTrigger>
            <SelectValue placeholder="Ordenar por" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="name_asc">Nome (A-Z)</SelectItem>
            <SelectItem value="qty_asc">Menor quantidade</SelectItem>
            <SelectItem value="qty_desc">Maior quantidade</SelectItem>
            <SelectItem value="expiry_asc">Validade mais próxima</SelectItem>
            <SelectItem value="created_desc">Cadastro mais recente</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {filteredAndSorted.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Nenhum produto encontrado"
          description="Cadastre seu primeiro produto ou ajuste os filtros de busca."
          action={
            activeCategories.length > 0 ? (
              <Button onClick={openCreateDialog}>
                <Plus className="h-4 w-4" />
                Cadastrar produto
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="rounded-xl border border-border bg-card overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Produto</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead>Saldo Atual</TableHead>
                <TableHead>Próx. Validade</TableHead>
                <TableHead>Custo Unit.</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Ações</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filteredAndSorted.map((product) => {
                const stockStatus = getStockStatus(
                  product.current_quantity,
                  product.min_stock
                );
                const expiryInfo = getExpiryStatus(product.nearest_expiry_date);

                return (
                  <TableRow key={product.id}>
                    <TableCell>
                      <div className="min-w-[180px]">
                        <Link
                          href={`/produtos/${product.id}`}
                          className="font-medium text-foreground hover:text-primary"
                        >
                          {product.name}
                        </Link>
                        <div className="text-xs text-muted-foreground flex flex-wrap gap-x-2">
                          {product.sku && (
                            <span className="font-mono">SKU: {product.sku}</span>
                          )}
                          {product.storage_location && (
                            <span>· {product.storage_location}</span>
                          )}
                        </div>
                      </div>
                    </TableCell>
                    <TableCell>
                      {product.category ? (
                        <span className="inline-flex items-center gap-1.5 text-xs font-medium">
                          <span
                            className="h-2.5 w-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: product.category.color }}
                          />
                          {product.category.name}
                        </span>
                      ) : (
                        '—'
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="space-y-1">
                        <div className="font-semibold tabular-nums">
                          {formatQuantity(
                            product.current_quantity,
                            product.unit?.code
                          )}
                        </div>
                        <StockStatusBadge status={stockStatus} />
                      </div>
                    </TableCell>
                    <TableCell>
                      {product.nearest_expiry_date ? (
                        <div className="space-y-1">
                          <div className="text-xs text-foreground">
                            {formatDateBR(product.nearest_expiry_date)}
                          </div>
                          <ExpiryStatusBadge
                            status={expiryInfo.status}
                            daysRemaining={expiryInfo.daysRemaining}
                          />
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          Sem validade
                        </span>
                      )}
                    </TableCell>
                    <TableCell className="tabular-nums text-sm">
                      {formatCurrency(product.unit_cost)}
                    </TableCell>
                    <TableCell>
                      <ActiveStatusBadge isActive={product.is_active} />
                    </TableCell>
                    <TableCell className="text-right">
                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <Button
                            variant="ghost"
                            size="icon"
                            aria-label={`Ações para ${product.name}`}
                          >
                            <MoreHorizontal className="h-4 w-4" />
                          </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                          <DropdownMenuItem asChild>
                            <Link href={`/produtos/${product.id}`}>
                              <Eye className="h-4 w-4" />
                              Visualizar detalhes
                            </Link>
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => openEditDialog(product)}
                          >
                            <Edit2 className="h-4 w-4" />
                            Editar cadastro
                          </DropdownMenuItem>
                          <DropdownMenuItem
                            onClick={() => handleToggleStatus(product)}
                          >
                            {product.is_active ? 'Desativar' : 'Reativar'}
                          </DropdownMenuItem>
                          <DropdownMenuSeparator />
                          <DropdownMenuItem
                            onClick={() => setDeleting(product)}
                            className="text-destructive focus:text-destructive"
                          >
                            <Trash2 className="h-4 w-4" />
                            Excluir
                          </DropdownMenuItem>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Modal Criar Produto */}
      <Dialog open={createOpen} onOpenChange={setCreateOpen}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Cadastrar novo produto</DialogTitle>
            <DialogDescription>
              Preencha os dados do item. Se houver saldo inicial, a movimentação e o lote serão registrados automaticamente.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={createForm.handleSubmit(onCreateSubmit)}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="prod-name">Nome do produto *</Label>
                <Input
                  id="prod-name"
                  placeholder="Ex: Aveia em Flocos Finos Orgânica"
                  {...createForm.register('name')}
                />
                {createForm.formState.errors.name && (
                  <p className="text-xs text-destructive">
                    {createForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Categoria *</Label>
                <Select
                  value={createForm.watch('category_id')}
                  onValueChange={(v) => createForm.setValue('category_id', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {activeCategories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {createForm.formState.errors.category_id && (
                  <p className="text-xs text-destructive">
                    {createForm.formState.errors.category_id.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Unidade de medida *</Label>
                <Select
                  value={createForm.watch('unit_id')}
                  onValueChange={(v) => createForm.setValue('unit_id', v)}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione..." />
                  </SelectTrigger>
                  <SelectContent>
                    {units.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.code} — {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-qty">Quantidade inicial</Label>
                <Input
                  id="prod-qty"
                  type="number"
                  step="0.001"
                  min="0"
                  {...createForm.register('initial_quantity')}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-min">Estoque mínimo *</Label>
                <Input
                  id="prod-min"
                  type="number"
                  step="0.001"
                  min="0"
                  {...createForm.register('min_stock')}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="prod-cost">Custo unitário (R$)</Label>
                <Input
                  id="prod-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  placeholder="Opcional"
                  {...createForm.register('unit_cost')}
                />
              </div>
            </div>

            {initialQtyWatch > 0 && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-border bg-secondary/40 p-3">
                <div className="space-y-1.5">
                  <Label htmlFor="prod-init-batch">Lote inicial (opcional)</Label>
                  <Input
                    id="prod-init-batch"
                    placeholder="Ex: LOTE-001"
                    {...createForm.register('initial_batch_code')}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prod-init-exp">Validade do lote inicial</Label>
                  <Input
                    id="prod-init-exp"
                    type="date"
                    {...createForm.register('initial_expiry_date')}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="prod-sku">Código interno / SKU</Label>
                <Input
                  id="prod-sku"
                  placeholder="Ex: NUT-001"
                  {...createForm.register('sku')}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-barcode">Código de barras</Label>
                <Input
                  id="prod-barcode"
                  placeholder="EAN-13 / GTIN"
                  {...createForm.register('barcode')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Fornecedor principal</Label>
                <Select
                  value={createForm.watch('supplier_id') || 'none'}
                  onValueChange={(v) =>
                    createForm.setValue('supplier_id', v === 'none' ? '' : v)
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Opcional" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Não informado</SelectItem>
                    {activeSuppliers.map((s) => (
                      <SelectItem key={s.id} value={s.id}>
                        {s.trade_name || s.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="prod-loc">Local de armazenamento</Label>
                <Input
                  id="prod-loc"
                  placeholder="Ex: Armário A - Prateleira 2"
                  {...createForm.register('storage_location')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prod-desc">Descrição</Label>
              <Textarea
                id="prod-desc"
                placeholder="Observações, indicação de uso ou especificações..."
                {...createForm.register('description')}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium">Controlar lotes e validade (FEFO)</p>
                <p className="text-xs text-muted-foreground">
                  Recomendado para alimentos, chás e suplementos.
                </p>
              </div>
              <Switch
                checked={createForm.watch('track_batches')}
                onCheckedChange={(c) => createForm.setValue('track_batches', c)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateOpen(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={
                  createForm.formState.isSubmitting ||
                  activeCategories.length === 0
                }
              >
                {createForm.formState.isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Cadastrar produto
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Editar Produto */}
      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => !open && setEditing(null)}
      >
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>Editar produto</DialogTitle>
            <DialogDescription>
              Para alterar a quantidade em estoque, utilize Movimentações ou Ajustes para manter a rastreabilidade.
            </DialogDescription>
          </DialogHeader>

          <form
            onSubmit={editForm.handleSubmit(onEditSubmit)}
            className="space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="edit-prod-name">Nome do produto *</Label>
                <Input id="edit-prod-name" {...editForm.register('name')} />
                {editForm.formState.errors.name && (
                  <p className="text-xs text-destructive">
                    {editForm.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label>Categoria *</Label>
                <Select
                  value={editForm.watch('category_id')}
                  onValueChange={(v) => editForm.setValue('category_id', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.id}>
                        {c.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label>Unidade de medida *</Label>
                <Select
                  value={editForm.watch('unit_id')}
                  onValueChange={(v) => editForm.setValue('unit_id', v)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {units.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.code} — {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="space-y-1.5">
                <Label>Saldo atual (somente leitura)</Label>
                <Input
                  disabled
                  value={
                    editing
                      ? formatQuantity(editing.current_quantity, editing.unit?.code)
                      : ''
                  }
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-min">Estoque mínimo *</Label>
                <Input
                  id="edit-min"
                  type="number"
                  step="0.001"
                  min="0"
                  {...editForm.register('min_stock')}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="edit-cost">Custo unitário (R$)</Label>
                <Input
                  id="edit-cost"
                  type="number"
                  step="0.01"
                  min="0"
                  {...editForm.register('unit_cost')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="edit-sku">SKU</Label>
                <Input id="edit-sku" {...editForm.register('sku')} />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="edit-barcode">Código de barras</Label>
                <Input id="edit-barcode" {...editForm.register('barcode')} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label>Fornecedor principal</Label>
                <Select
                  value={editForm.watch('supplier_id') || 'none'}
                  onValueChange={(v) =>
                    editForm.setValue('supplier_id', v === 'none' ? '' : v)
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
                <Label htmlFor="edit-loc">Local de armazenamento</Label>
                <Input
                  id="edit-loc"
                  {...editForm.register('storage_location')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="edit-desc">Descrição</Label>
              <Textarea id="edit-desc" {...editForm.register('description')} />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="text-sm font-medium">Controlar lotes</span>
                <Switch
                  checked={editForm.watch('track_batches')}
                  onCheckedChange={(c) =>
                    editForm.setValue('track_batches', c)
                  }
                />
              </div>
              <div className="flex items-center justify-between rounded-lg border border-border p-3">
                <span className="text-sm font-medium">Produto ativo</span>
                <Switch
                  checked={editForm.watch('is_active')}
                  onCheckedChange={(c) => editForm.setValue('is_active', c)}
                />
              </div>
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={editForm.formState.isSubmitting}>
                {editForm.formState.isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                Salvar alterações
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Confirmação de Exclusão */}
      <AlertDialog
        open={Boolean(deleting)}
        onOpenChange={(open) => !open && setDeleting(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Excluir produto?</AlertDialogTitle>
            <AlertDialogDescription>
              Deseja excluir “{deleting?.name}”? Caso o produto já possua movimentações no histórico, a exclusão será bloqueada e você deverá apenas desativá-lo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Confirmar exclusão
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
