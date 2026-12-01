import { Suspense } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import type { Metadata } from 'next';
import {
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  MapPin,
  SlidersHorizontal,
  Truck,
} from 'lucide-react';
import { getProductDetails } from '@/services/products.service';
import { getCurrentUserProfile } from '@/lib/supabase/auth';
import {
  formatCurrency,
  formatDateBR,
  formatDateTimeBR,
  formatQuantity,
} from '@/lib/utils/format';
import { getExpiryStatus, getStockStatus } from '@/lib/utils/stock';
import { PageHeader, PageLoadingSkeleton } from '@/components/shared/page-header';
import {
  ActiveStatusBadge,
  ExpiryStatusBadge,
  MovementTypeBadge,
  StockStatusBadge,
} from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { connection } from "next/server"

export const metadata: Metadata = {
  title: 'Detalhes do Produto',
};

async function ProductDetailContent({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await connection();
  const { id } = await params;
  const [{ product, batches, movements }, { thresholds }] = await Promise.all([
    getProductDetails(id),
    getCurrentUserProfile(),
  ]);

  if (!product) {
    notFound();
  }

  const stockStatus = getStockStatus(product.current_quantity, product.min_stock);

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Button asChild variant="ghost" size="sm">
          <Link href="/produtos">
            <ArrowLeft className="h-4 w-4" />
            Voltar para produtos
          </Link>
        </Button>
      </div>

      <PageHeader
        title={product.name}
        description={
          product.description || 'Ficha completa, lotes e histórico de movimentações.'
        }
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href={`/movimentacoes?nova=ajuste&produto=${product.id}`}>
                <SlidersHorizontal className="h-4 w-4" />
                Ajustar saldo
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href={`/movimentacoes?nova=saida&produto=${product.id}`}>
                <ArrowUpRight className="h-4 w-4 text-amber-600" />
                Saída
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href={`/movimentacoes?nova=entrada&produto=${product.id}`}>
                <ArrowDownLeft className="h-4 w-4" />
                Entrada
              </Link>
            </Button>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Situação do estoque
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-2xl font-bold">
                {formatQuantity(product.current_quantity, product.unit?.code)}
              </span>
              <StockStatusBadge status={stockStatus} />
            </div>
            <p className="text-xs text-muted-foreground">
              Estoque mínimo: {formatQuantity(product.min_stock, product.unit?.code)}
            </p>
            <p className="text-xs text-muted-foreground">
              Custo unitário: {formatCurrency(product.unit_cost)}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Classificação e códigos
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-1.5 text-sm">
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Categoria:</span>
              <span className="font-medium">{product.category?.name ?? '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">SKU:</span>
              <span className="font-mono">{product.sku || '—'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-muted-foreground">Cód. barras:</span>
              <span className="font-mono">{product.barcode || '—'}</span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-muted-foreground">Status:</span>
              <ActiveStatusBadge isActive={product.is_active} />
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground">
              Armazenamento e fornecedor
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm">
            <p className="flex items-center gap-2">
              <Truck className="h-4 w-4 text-muted-foreground shrink-0" />
              <span>
                {product.supplier?.trade_name ||
                  product.supplier?.name ||
                  'Fornecedor não definido'}
              </span>
            </p>
            <p className="flex items-center gap-2">
              <MapPin className="h-4 w-4 text-muted-foreground shrink-0" />
              <span>{product.storage_location || 'Local não informado'}</span>
            </p>
            <p className="text-xs text-muted-foreground pt-1">
              Cadastrado em {formatDateBR(product.created_at)} · Atualizado em{' '}
              {formatDateBR(product.updated_at)}
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Lotes do produto */}
      <Card>
        <CardHeader>
          <CardTitle>Lotes cadastrados ({batches.length})</CardTitle>
        </CardHeader>
        <CardContent>
          {batches.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              Nenhum lote cadastrado para este produto.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Código do Lote</TableHead>
                  <TableHead>Entrada</TableHead>
                  <TableHead>Validade</TableHead>
                  <TableHead>Saldo do Lote</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {batches.map((b) => {
                  const exp = getExpiryStatus(b.expiry_date, thresholds);
                  return (
                    <TableRow key={b.id}>
                      <TableCell className="font-mono font-medium">
                        {b.batch_code}
                      </TableCell>
                      <TableCell>{formatDateBR(b.entry_date)}</TableCell>
                      <TableCell>{formatDateBR(b.expiry_date)}</TableCell>
                      <TableCell className="font-semibold tabular-nums">
                        {formatQuantity(b.current_quantity, product.unit?.code)}
                      </TableCell>
                      <TableCell>
                        <ExpiryStatusBadge
                          status={exp.status}
                          daysRemaining={exp.daysRemaining}
                          thresholds={thresholds}
                        />
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Movimentações do produto */}
      <Card>
        <CardHeader>
          <CardTitle>Histórico de movimentações</CardTitle>
        </CardHeader>
        <CardContent>
          {movements.length === 0 ? (
            <p className="text-sm text-muted-foreground py-4">
              Nenhuma movimentação registrada ainda.
            </p>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Data/Hora</TableHead>
                  <TableHead>Tipo</TableHead>
                  <TableHead>Qtd.</TableHead>
                  <TableHead>Saldo Resultante</TableHead>
                  <TableHead>Motivo</TableHead>
                  <TableHead>Lotes</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell className="whitespace-nowrap text-xs">
                      {formatDateTimeBR(m.movement_date)}
                    </TableCell>
                    <TableCell>
                      <MovementTypeBadge type={m.movement_type} />
                    </TableCell>
                    <TableCell className="font-semibold tabular-nums">
                      {m.quantity_delta >= 0 ? '+' : ''}
                      {formatQuantity(m.quantity_delta, product.unit?.code)}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {formatQuantity(m.new_quantity, product.unit?.code)}
                    </TableCell>
                    <TableCell>
                      <div className="text-sm">{m.reason}</div>
                      {m.notes && (
                        <div className="text-xs text-muted-foreground">
                          {m.notes}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {m.batch_movements && m.batch_movements.length > 0
                        ? m.batch_movements
                            .map((bm) => bm.batch?.batch_code)
                            .filter(Boolean)
                            .join(', ')
                        : '—'}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export default function ProductDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<PageLoadingSkeleton />}>
      <ProductDetailContent params={params} />
    </Suspense>
  );
}
