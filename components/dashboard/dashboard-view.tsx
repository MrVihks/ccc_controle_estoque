import Link from 'next/link';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Boxes,
  CalendarClock,
  CircleDollarSign,
  Package,
  Plus,
  ShieldAlert,
} from 'lucide-react';
import type { DashboardData } from '@/services/dashboard.service';
import {
  formatCurrency,
  formatDateBR,
  formatDateTimeBR,
  formatNumber,
  formatQuantity,
} from '@/lib/utils/format';
import { getExpiryStatus, getStockStatus } from '@/lib/utils/stock';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/shared/page-header';
import {
  ExpiryStatusBadge,
  MovementTypeBadge,
  StockStatusBadge,
} from '@/components/shared/status-badges';
import { DashboardCharts } from './dashboard-charts';

export function DashboardView({ data }: { data: DashboardData }) {
  const { metrics, criticalProducts, expiringBatches, recentMovements, thresholds } =
    data;

  const statCards = [
    {
      title: 'Produtos cadastrados',
      value: String(metrics.totalProducts),
      subtitle: `${metrics.activeProducts} ativos no catálogo`,
      icon: Package,
      tone: 'text-primary bg-emerald-50',
      href: '/produtos',
    },
    {
      title: 'Itens em estoque',
      value: formatNumber(metrics.totalItemsInStock),
      subtitle: 'Soma das quantidades disponíveis',
      icon: Boxes,
      tone: 'text-emerald-700 bg-emerald-50',
      href: '/estoque',
    },
    {
      title: 'Estoque baixo / zerado',
      value: String(metrics.lowStockCount + metrics.zeroStockCount),
      subtitle: `${metrics.lowStockCount} baixo(s) · ${metrics.zeroStockCount} zerado(s)`,
      icon: AlertTriangle,
      tone:
        metrics.lowStockCount + metrics.zeroStockCount > 0
          ? 'text-amber-700 bg-amber-50'
          : 'text-emerald-700 bg-emerald-50',
      href: '/estoque?status=critico',
    },
    {
      title: 'Lotes vencidos',
      value: String(metrics.expiredBatchesCount),
      subtitle: 'Com saldo ainda registrado',
      icon: ShieldAlert,
      tone:
        metrics.expiredBatchesCount > 0
          ? 'text-red-700 bg-red-50'
          : 'text-emerald-700 bg-emerald-50',
      href: '/validades?filtro=vencidos',
    },
    {
      title: 'Próximos do vencimento',
      value: String(metrics.expiringSoonCount),
      subtitle: `Nos próximos ${thresholds.noticeDays} dias`,
      icon: CalendarClock,
      tone:
        metrics.expiringSoonCount > 0
          ? 'text-amber-700 bg-amber-50'
          : 'text-emerald-700 bg-emerald-50',
      href: '/validades?filtro=proximos',
    },
    {
      title: 'Valor estimado',
      value: formatCurrency(metrics.estimatedTotalValue),
      subtitle: 'Baseado no custo unitário cadastrado',
      icon: CircleDollarSign,
      tone: 'text-primary bg-emerald-50',
      href: '/relatorios',
    },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Visão Geral do Estoque"
        description="Indicadores em tempo real de produtos, validades e movimentações."
        actions={
          <>
            <Button asChild variant="outline" size="sm">
              <Link href="/produtos?novo=1">
                <Plus className="h-4 w-4" />
                Novo produto
              </Link>
            </Button>
            <Button asChild variant="outline" size="sm">
              <Link href="/movimentacoes?nova=saida">
                <ArrowUpRight className="h-4 w-4 text-amber-600" />
                Registrar saída
              </Link>
            </Button>
            <Button asChild size="sm">
              <Link href="/movimentacoes?nova=entrada">
                <ArrowDownLeft className="h-4 w-4" />
                Registrar entrada
              </Link>
            </Button>
          </>
        }
      />

      {/* Cards de Indicadores */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {statCards.map((card) => {
          const Icon = card.icon;
          return (
            <Link key={card.title} href={card.href} className="group block">
              <Card className="transition-all group-hover:border-primary/40 group-hover:shadow-xs">
                <CardContent className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-muted-foreground">
                        {card.title}
                      </p>
                      <p className="mt-1.5 text-2xl font-bold tracking-tight text-foreground">
                        {card.value}
                      </p>
                      <p className="mt-1 text-xs text-muted-foreground truncate">
                        {card.subtitle}
                      </p>
                    </div>
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${card.tone}`}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          );
        })}
      </div>

      {/* Gráficos */}
      <DashboardCharts
        movementsChart={data.movementsChart}
        categoryDistribution={data.categoryDistribution}
      />

      {/* Listas Operacionais */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Estoque Crítico */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Produtos com estoque crítico</CardTitle>
              <CardDescription>
                Itens zerados ou abaixo do estoque mínimo definido
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/estoque">
                Ver todos
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {criticalProducts.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Nenhum produto com estoque baixo ou zerado no momento.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {criticalProducts.map((product) => {
                  const status = getStockStatus(
                    product.current_quantity,
                    product.min_stock
                  );
                  return (
                    <div
                      key={product.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/produtos/${product.id}`}
                          className="text-sm font-medium text-foreground hover:text-primary truncate block"
                        >
                          {product.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          Atual:{' '}
                          <strong className="text-foreground">
                            {formatQuantity(
                              product.current_quantity,
                              product.unit?.code
                            )}
                          </strong>{' '}
                          · Mínimo:{' '}
                          {formatQuantity(product.min_stock, product.unit?.code)}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <StockStatusBadge status={status} />
                        <Button asChild variant="outline" size="sm">
                          <Link
                            href={`/movimentacoes?nova=entrada&produto=${product.id}`}
                          >
                            Repor
                          </Link>
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Validades Próximas / Vencidas */}
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
            <div>
              <CardTitle>Atenção às validades</CardTitle>
              <CardDescription>
                Lotes vencidos ou com vencimento próximo (FEFO)
              </CardDescription>
            </div>
            <Button asChild variant="ghost" size="sm">
              <Link href="/validades">
                Ver validades
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </CardHeader>
          <CardContent>
            {expiringBatches.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                Todos os lotes ativos estão dentro do prazo seguro de validade.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {expiringBatches.map((batch) => {
                  const { status, daysRemaining } = getExpiryStatus(
                    batch.expiry_date,
                    thresholds
                  );
                  return (
                    <div
                      key={batch.id}
                      className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                    >
                      <div className="min-w-0">
                        <Link
                          href={`/produtos/${batch.product.id}`}
                          className="text-sm font-medium text-foreground hover:text-primary truncate block"
                        >
                          {batch.product.name}
                        </Link>
                        <p className="text-xs text-muted-foreground">
                          Lote <span className="font-mono">{batch.batch_code}</span> ·{' '}
                          Saldo:{' '}
                          {formatQuantity(
                            batch.current_quantity,
                            batch.product.unit?.code
                          )}{' '}
                          · Val.: {formatDateBR(batch.expiry_date)}
                        </p>
                      </div>
                      <ExpiryStatusBadge
                        status={status}
                        daysRemaining={daysRemaining}
                        thresholds={thresholds}
                      />
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Últimas Movimentações */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
          <div>
            <CardTitle>Últimas movimentações</CardTitle>
            <CardDescription>
              Entradas, saídas e ajustes registrados recentemente
            </CardDescription>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link href="/movimentacoes">
              Histórico completo
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </CardHeader>
        <CardContent>
          {recentMovements.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">
              Nenhuma movimentação registrada ainda.
            </p>
          ) : (
            <div className="divide-y divide-border">
              {recentMovements.map((mov) => (
                <div
                  key={mov.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 py-2.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <MovementTypeBadge type={mov.movement_type} />
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {mov.product?.name ?? 'Produto'}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {mov.reason} · {formatDateTimeBR(mov.movement_date)}
                      </p>
                    </div>
                  </div>
                  <div className="text-sm font-semibold tabular-nums shrink-0 pl-1 sm:pl-0">
                    <span
                      className={
                        mov.quantity_delta >= 0
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }
                    >
                      {mov.quantity_delta >= 0 ? '+' : ''}
                      {formatQuantity(mov.quantity_delta, mov.product?.unit?.code)}
                    </span>
                    <span className="ml-2 text-xs font-normal text-muted-foreground">
                      (Saldo: {formatNumber(mov.new_quantity)})
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
