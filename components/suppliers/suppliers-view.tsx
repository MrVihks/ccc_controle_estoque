'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Edit2,
  Loader2,
  Mail,
  MapPin,
  Package,
  Phone,
  Plus,
  Search,
  Trash2,
  Truck,
} from 'lucide-react';
import { toast } from 'sonner';
import type { SupplierWithCount } from '@/types/domain';
import { supplierSchema, type SupplierInput } from '@/lib/validations/supplier';
import {
  createSupplierAction,
  deleteSupplierAction,
  toggleSupplierStatusAction,
  updateSupplierAction,
} from '@/actions/suppliers';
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

export function SuppliersView({
  suppliers,
}: {
  suppliers: SupplierWithCount[];
}) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<SupplierWithCount | null>(null);
  const [deleting, setDeleting] = useState<SupplierWithCount | null>(null);

  const form = useForm<SupplierInput>({
    resolver: zodResolver(supplierSchema),
    defaultValues: {
      name: '',
      trade_name: '',
      document: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
      is_active: true,
    },
  });

  function openCreate() {
    setEditing(null);
    form.reset({
      name: '',
      trade_name: '',
      document: '',
      phone: '',
      email: '',
      address: '',
      notes: '',
      is_active: true,
    });
    setDialogOpen(true);
  }

  function openEdit(sup: SupplierWithCount) {
    setEditing(sup);
    form.reset({
      name: sup.name,
      trade_name: sup.trade_name ?? '',
      document: sup.document ?? '',
      phone: sup.phone ?? '',
      email: sup.email ?? '',
      address: sup.address ?? '',
      notes: sup.notes ?? '',
      is_active: sup.is_active,
    });
    setDialogOpen(true);
  }

  async function onSubmit(values: SupplierInput) {
    const res = editing
      ? await updateSupplierAction(editing.id, values)
      : await createSupplierAction(values);

    if (!res.success) {
      toast.error(res.error ?? 'Não foi possível salvar o fornecedor.');
      return;
    }

    toast.success(
      editing
        ? 'Fornecedor atualizado com sucesso.'
        : 'Fornecedor cadastrado com sucesso.'
    );
    setDialogOpen(false);
  }

  async function handleToggle(sup: SupplierWithCount) {
    const res = await toggleSupplierStatusAction(sup.id, !sup.is_active);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao atualizar status.');
      return;
    }
    toast.success(
      sup.is_active ? 'Fornecedor desativado.' : 'Fornecedor reativado.'
    );
  }

  async function handleDelete() {
    if (!deleting) return;
    const res = await deleteSupplierAction(deleting.id);
    if (!res.success) {
      toast.error(res.error ?? 'Erro ao excluir fornecedor.');
      setDeleting(null);
      return;
    }
    toast.success('Fornecedor excluído.');
    setDeleting(null);
  }

  const filtered = suppliers.filter((s) => {
    const term = search.toLowerCase();
    const matchesSearch =
      s.name.toLowerCase().includes(term) ||
      (s.trade_name ?? '').toLowerCase().includes(term) ||
      (s.document ?? '').toLowerCase().includes(term) ||
      (s.email ?? '').toLowerCase().includes(term);

    const matchesStatus =
      statusFilter === 'all' ||
      (statusFilter === 'active' ? s.is_active : !s.is_active);

    return matchesSearch && matchesStatus;
  });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fornecedores"
        description="Gerencie distribuidores, marcas e contatos de compra."
        actions={
          <Button onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Novo fornecedor
          </Button>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            placeholder="Buscar por nome, fantasia, CNPJ/CPF ou e-mail..."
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
                ? 'Todos'
                : status === 'active'
                  ? 'Ativos'
                  : 'Inativos'}
            </Button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="Nenhum fornecedor encontrado"
          description="Cadastre seus fornecedores de alimentos, suplementos ou embalagens para agilizar reposições."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Cadastrar fornecedor
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filtered.map((sup) => (
            <Card key={sup.id}>
              <CardContent className="p-5 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h3 className="font-semibold text-foreground truncate">
                      {sup.trade_name || sup.name}
                    </h3>
                    {sup.trade_name && (
                      <p className="text-xs text-muted-foreground truncate flex items-center gap-1 mt-0.5">
                        <Building2 className="h-3 w-3 shrink-0" />
                        {sup.name}
                      </p>
                    )}
                  </div>
                  <ActiveStatusBadge isActive={sup.is_active} />
                </div>

                <div className="space-y-1.5 text-xs text-muted-foreground">
                  {sup.document && (
                    <p className="font-mono text-foreground/80">
                      CPF/CNPJ: {sup.document}
                    </p>
                  )}
                  {sup.phone && (
                    <p className="flex items-center gap-1.5">
                      <Phone className="h-3.5 w-3.5 shrink-0" />
                      {sup.phone}
                    </p>
                  )}
                  {sup.email && (
                    <p className="flex items-center gap-1.5 truncate">
                      <Mail className="h-3.5 w-3.5 shrink-0" />
                      {sup.email}
                    </p>
                  )}
                  {sup.address && (
                    <p className="flex items-center gap-1.5 truncate">
                      <MapPin className="h-3.5 w-3.5 shrink-0" />
                      {sup.address}
                    </p>
                  )}
                  {sup.notes && (
                    <p className="pt-1 italic text-muted-foreground">
                      “{sup.notes}”
                    </p>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-border">
                  <Link
                    href={`/produtos?fornecedor=${sup.id}`}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-primary hover:underline"
                  >
                    <Package className="h-3.5 w-3.5" />
                    {sup.products_count}{' '}
                    {sup.products_count === 1 ? 'produto' : 'produtos'}
                  </Link>

                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleToggle(sup)}
                    >
                      {sup.is_active ? 'Desativar' : 'Ativar'}
                    </Button>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => openEdit(sup)}
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                      Editar
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-destructive hover:text-destructive"
                      onClick={() => setDeleting(sup)}
                      aria-label={`Excluir ${sup.name}`}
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
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>
              {editing ? 'Editar fornecedor' : 'Novo fornecedor'}
            </DialogTitle>
            <DialogDescription>
              Apenas o nome é obrigatório; preencha os demais dados conforme necessário.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sup-name">Nome / Razão Social *</Label>
                <Input
                  id="sup-name"
                  placeholder="Ex: Distribuidora Vida Natural Ltda"
                  {...form.register('name')}
                />
                {form.formState.errors.name && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.name.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sup-trade">Nome comercial / Fantasia</Label>
                <Input
                  id="sup-trade"
                  placeholder="Ex: Vida Natural"
                  {...form.register('trade_name')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sup-doc">CNPJ ou CPF (opcional)</Label>
                <Input
                  id="sup-doc"
                  placeholder="00.000.000/0001-00"
                  {...form.register('document')}
                />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sup-phone">Telefone / WhatsApp</Label>
                <Input
                  id="sup-phone"
                  placeholder="(11) 99999-9999"
                  {...form.register('phone')}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="sup-email">E-mail</Label>
                <Input
                  id="sup-email"
                  type="email"
                  placeholder="pedidos@fornecedor.com.br"
                  {...form.register('email')}
                />
                {form.formState.errors.email && (
                  <p className="text-xs text-destructive">
                    {form.formState.errors.email.message}
                  </p>
                )}
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="sup-address">Endereço</Label>
                <Input
                  id="sup-address"
                  placeholder="Rua, número - Cidade/UF"
                  {...form.register('address')}
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="sup-notes">Observações</Label>
              <Textarea
                id="sup-notes"
                placeholder="Dias de entrega, pedido mínimo, condições..."
                {...form.register('notes')}
              />
            </div>

            <div className="flex items-center justify-between rounded-lg border border-border p-3">
              <div>
                <p className="text-sm font-medium">Fornecedor ativo</p>
                <p className="text-xs text-muted-foreground">
                  Disponível para seleção em novos produtos e entradas.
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
                {editing ? 'Salvar alterações' : 'Cadastrar fornecedor'}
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
            <AlertDialogTitle>Excluir fornecedor?</AlertDialogTitle>
            <AlertDialogDescription>
              {deleting && deleting.products_count > 0
                ? `Este fornecedor possui ${deleting.products_count} produto(s) vinculado(s). Desative-o ou desvincule os produtos antes de excluir.`
                : `Deseja excluir permanentemente "${deleting?.trade_name || deleting?.name}"?`}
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
