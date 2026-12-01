'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Edit2,
  FolderTree,
  Loader2,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import type { CategoryWithCount } from '@/types/domain';
import { categorySchema, type CategoryInput } from '@/lib/validations/category';
import {
  createCategoryAction,
  deleteCategoryAction,
  toggleCategoryStatusAction,
  updateCategoryAction,
} from '@/actions/categories';
import { formatDateBR } from '@/lib/utils/format';
import { PageHeader } from '@/components/shared/page-header';
import { ActiveStatusBadge } from '@/components/shared/status-badges';
import { EmptyState } from '@/components/ui/empty-state';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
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

const COLOR_PRESETS = [
  '#16a34a',
  '#0d9488',
  '#65a30d',
  '#ca8a04',
  '#0284c7',
  '#7c3aed',
  '#db2777',
  '#ea580c',
];

export function CategoriesView({
  categories,
}: {
  categories: CategoryWithCount[];
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryWithCount | null>(null);
  const [deleting, setDeleting] = useState<CategoryWithCount | null>(null);

  const form = useForm<CategoryInput>({
    resolver: zodResolver(categorySchema),
    defaultValues: {
      name: '',
      description: '',
      color: '#16a34a',
      is_active: true,
    },
  });

  function openCreate() {
    setEditing(null);
    form.reset({
      name: '',
      description: '',
      color: '#16a34a',
      is_active: true,
    });
    setDialogOpen(true);
  }

  function openEdit(cat: CategoryWithCount) {
    setEditing(cat);
    form.reset({
      name: cat.name,
      description: cat.description ?? '',
      color: cat.color || '#16a34a',
      is_active: cat.is_active,
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: CategoryInput) {
    const res = editing
      ? await updateCategoryAction(editing.id, values)
      : await createCategoryAction(values);

    if (!res.success) {
      toast.error(res.error ?? 'Não foi possível salvar a categoria.');
      return;
    }

    toast.success(
      editing
        ? 'Categoria atualizada com sucesso.'
        : 'Categoria cadastrada com sucesso.'
    );
    setDialogOpen(false);
  }

  async function handleToggle(cat: CategoryWithCount) {
    const res = await toggleCategoryStatusAction(cat.id, !cat.is_active);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao atualizar status.');
      return;
    }
    toast.success(
      cat.is_active ? 'Categoria desativada.' : 'Categoria reativada.'
    );
  }

  async function handleDelete() {
    if (!deleting) return;
    const res = await deleteCategoryAction(deleting.id);
    if (!res.success) {
      toast.error(res.error ?? 'Não foi possível excluir a categoria.');
      setDeleting(null);
      return;
    }
    toast.success('Categoria excluída.');
    setDeleting(null);
  }

  const filtered = categories.filter((cat) => {
    const matchesSearch =
      cat.name.toLowerCase().includes(search.toLowerCase()) ||
      (cat.description ?? '').toLowerCase().includes(search.toLowerCase());
    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' ? cat.is_active : !cat.is_active);
    return matchesSearch && matchesStatus;
  });

  const selectedColor = form.watch('color');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categorias"
        description="Organize alimentos, suplementos, chás, embalagens e materiais do consultório."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Nova categoria
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar categoria..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="pl-9"
          />
        </div>
        <div className="flex items-center gap-1.5">
          {(['all', 'active', 'inactive'] as const).map((status) => (
            <Button
              key={status}
              variant={statusFilter === status ? 'default' : 'outline'}
              size="sm"
              onClick={() => setStatusFilter(status)}
            >
              {status === 'all'
                ? 'Todas'
                : status === 'active'
                  ? 'Ativas'
                  : 'Inativas'}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={FolderTree}
          title="Nenhuma categoria encontrada"
          description="Crie categorias para classificar os itens do seu estoque e facilitar relatórios."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Criar primeira categoria
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((cat) => (
            <Card key={cat.id} className="flex flex-col justify-between">
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className="h-3.5 w-3.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <h3 className="font-semibold text-foreground truncate">
                      {cat.name}
                    </h3>
                  </div>
                  <ActiveStatusBadge isActive={cat.is_active} />
                </div>

                <p className="text-sm text-muted-foreground line-clamp-2 min-h-[40px]">
                  {cat.description || 'Sem descrição cadastrada.'}
                </p>

                <div className="flex items-center justify-between pt-2 border-t border-border text-xs text-muted-foreground">
                  <Link
                    href={`/produtos?categoria=${cat.id}`}
                    className="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
                  >
                    <Package className="h-3.5 w-3.5" />
                    {cat.products_count}{' '}
                    {cat.products_count === 1 ? 'produto' : 'produtos'}
                  </Link>
                  <span>Criada em {formatDateBR(cat.created_at)}</span>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleToggle(cat)}
                  >
                    {cat.is_active ? 'Desativar' : 'Ativar'}
                  </Button>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(cat)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setDeleting(cat)}
                      aria-label={`Excluir ${cat.name}`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Modal Criar / Editar */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Editar categoria' : 'Nova categoria'}
            </DialogTitle>
            <DialogDescription>
              Defina o nome e a cor de identificação para os gráficos e filtros.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="cat-name">Nome *</Label>
              <Input
                id="cat-name"
                placeholder="Ex: Suplementos"
                {...form.register('name')}
              />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="cat-desc">Descrição</Label>
              <Textarea
                id="cat-desc"
                placeholder="Descrição opcional da categoria..."
                {...form.register('description')}
              />
            </div>

            <div className="space-y-2">
              <Label>Cor de identificação</Label>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    onClick={() => form.setValue('color', color)}
                    className={`h-7 w-7 rounded-full border-2 transition-transform cursor-pointer ${
                      selectedColor === color
                        ? 'border-foreground scale-110'
                        : 'border-transparent'
                    }`}
                    style={{ backgroundColor: color }}
                    aria-label={`Selecionar cor ${color}`}
                  />
                ))}
                <Input
                  type="color"
                  value={selectedColor}
                  onChange={(e) => form.setValue('color', e.target.value)}
                  className="h-7 w-12 p-0.5 cursor-pointer"
                  aria-label="Cor personalizada"
                />
              </div>
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium">Categoria ativa</p>
                <p className="text-xs text-muted-foreground">
                  Categorias inativas não aparecem para novos produtos.
                </p>
              </div>
              <Switch
                checked={form.watch('is_active')}
                onCheckedChange={(checked) => form.setValue('is_active', checked)}
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                {editing ? 'Salvar alterações' : 'Criar categoria'}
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
            <AlertDialogTitle>Excluir categoria?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && deleting.products_count > 0
                ? `A categoria "${deleting.name}" possui ${deleting.products_count} produto(s) vinculado(s). A exclusão não será permitida enquanto houver vínculos.`
                : `Deseja excluir permanentemente a categoria "${deleting?.name}"?`}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={handleDelete}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Excluir
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
