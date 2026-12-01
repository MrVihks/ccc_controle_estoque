'use client';

import { useMemo, useState } from 'react';
import {
  BarChart3,
  Download,
  Printer,
} from 'lucide-react';
import { toast } from 'sonner';
import type { Category, MovementType } from '@/types/database';
import type {
  BatchWithProduct,
  ExpiryStatus,
  ExpiryThresholds,
  MovementWithRelations,
  ProductWithRelations,
  StockStatus,
} from '@/types/domain';
import {
  formatCurrency,
  formatDateBR,
  formatDateTimeBR,
  formatNumber,
  formatQuantity,
  getTodayInSaoPaulo,
} from '@/lib/utils/format';
import {
  calculateEstimatedStockValue,
  getExpiryStatus,
  getExpiryStatusLabel,
  getStockStatus,
  getStockStatusLabel,
} from '@/lib/utils/stock';
import { buildCsv } from '@/lib/utils/csv';
import { PageHeader } from '@/components/shared/page-header';
import {
  ExpiryStatusBadge,
  MovementTypeBadge,
  StockStatusBadge,
} from '@/components/shared/status-badges';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';

function downloadCsvFile(filename: string, csvContent: string) {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function ReportsView({
  products,
  categories,
  batches,
  movements,
  thresholds,
}: {
  products: ProductWithRelations[];
  categories: Category[];
  batches: BatchWithProduct[];
  movements: MovementWithRelations[];
  thresholds: ExpiryThresholds;
}) {
  const [activeTab, setActiveTab] = useState('estoque');

  // Filtros globais de relatório
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [productFilter, setProductFilter] = useState('all');
  const [stockStatusFilter, setStockStatusFilter] = useState<'all' | StockStatus>('all');
  const [expiryStatusFilter, setExpiryStatusFilter] = useState<
    'all' | 'proximos' | ExpiryStatus
  >('all');
  const [movementTypeFilter, setMovementTypeFilter] = useState<'all' | MovementType>('all');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (categoryFilter !== 'all' && p.category_id !== categoryFilter) return false;
      if (productFilter !== 'all' && p.id !== productFilter) return false;
      const st = getStockStatus(p.current_quantity, p.min_stock);
      if (stockStatusFilter !== 'all' && st !== stockStatusFilter) return false;
      return true;
    });
  }, [products, categoryFilter, productFilter, stockStatusFilter]);

  const filteredBatches = useMemo(() => {
    return batches.filter((b) => {
      if (b.current_quantity <= 0) return false;
      if (productFilter !== 'all' && b.product_id !== productFilter) return false;
      if (
        categoryFilter !== 'all' &&
        b.product.category?.id !== categoryFilter
      ) {
        return false;
      }
      const exp = getExpiryStatus(b.expiry_date, thresholds);
      if (expiryStatusFilter === 'proximos') {
        return (
          exp.status === 'critical' ||
          exp.status === 'warning' ||
          exp.status === 'notice'
        );
      }
      if (expiryStatusFilter !== 'all' && exp.status !== expiryStatusFilter) {
        return false;
      }
      return true;
    });
  }, [batches, productFilter, categoryFilter, expiryStatusFilter, thresholds]);

  const filteredMovements = useMemo(() => {
    return movements.filter((m) => {
      if (productFilter !== 'all' && m.product_id !== productFilter) return false;
      if (
        categoryFilter !== 'all' &&
        m.product?.category?.id !== categoryFilter
      ) {
        return false;
      }
      if (movementTypeFilter !== 'all' && m.movement_type !== movementTypeFilter) {
        return false;
      }
      const movDay = getTodayInSaoPaulo(new Date(m.movement_date));
      if (startDate && movDay < startDate) return false;
      if (endDate && movDay > endDate) return false;
      return true;
    });
  }, [movements, productFilter, categoryFilter, movementTypeFilter, startDate, endDate]);

  const categorySummary = useMemo(() => {
    const map = new Map<
      string,
      {
        name: string;
        color: string;
        productsCount: number;
        totalQty: number;
        estimatedValue: number;
        criticalCount: number;
      }
    >();

    for (const p of filteredProducts) {
      const catName = p.category?.name ?? 'Sem categoria';
      const catColor = p.category?.color ?? '#16a34a';
      const entry = map.get(catName) ?? {
        name: catName,
        color: catColor,
        productsCount: 0,
        totalQty: 0,
        estimatedValue: 0,
        criticalCount: 0,
      };
      entry.productsCount += 1;
      entry.totalQty += Math.max(0, p.current_quantity);
      if (p.unit_cost !== null) {
        entry.estimatedValue += Math.max(0, p.current_quantity) * p.unit_cost;
      }
      const st = getStockStatus(p.current_quantity, p.min_stock);
      if (st === 'low' || st === 'zero') {
        entry.criticalCount += 1;
      }
      map.set(catName, entry);
    }

    return Array.from(map.values()).sort(
      (a, b) => b.estimatedValue - a.estimatedValue
    );
  }, [filteredProducts]);

  const totalEstimatedFiltered = useMemo(
    () => calculateEstimatedStockValue(filteredProducts),
    [filteredProducts]
  );

  function handleExportCsv() {
    const today = getTodayInSaoPaulo();

    if (activeTab === 'estoque') {
      const csv = buildCsv(
        [
          'Produto',
          'SKU',
          'Categoria',
          'Unidade',
          'Saldo Atual',
          'Estoque Mínimo',
          'Status',
          'Custo Unitário (R$)',
          'Valor Estimado (R$)',
        ],
        filteredProducts.map((p) => [
          p.name,
          p.sku ?? '',
          p.category?.name ?? '',
          p.unit?.code ?? '',
          p.current_quantity,
          p.min_stock,
          getStockStatusLabel(getStockStatus(p.current_quantity, p.min_stock)),
          p.unit_cost ?? '',
          p.unit_cost !== null
            ? (Math.max(0, p.current_quantity) * p.unit_cost).toFixed(2)
            : '',
        ])
      );
      downloadCsvFile(`relatorio-estoque-${today}.csv`, csv);
      toast.success('Relatório de estoque exportado em CSV.');
      return;
    }

    if (activeTab === 'validades') {
      const csv = buildCsv(
        [
          'Produto',
          'Categoria',
          'Lote',
          'Entrada',
          'Validade',
          'Status Validade',
          'Saldo do Lote',
          'Unidade',
        ],
        filteredBatches.map((b) => {
          const exp = getExpiryStatus(b.expiry_date, thresholds);
          return [
            b.product.name,
            b.product.category?.name ?? '',
            b.batch_code,
            formatDateBR(b.entry_date),
            formatDateBR(b.expiry_date),
            getExpiryStatusLabel(exp.status, exp.daysRemaining, thresholds),
            b.current_quantity,
            b.product.unit?.code ?? '',
          ];
        })
      );
      downloadCsvFile(`relatorio-validades-${today}.csv`, csv);
      toast.success('Relatório de validades exportado em CSV.');
      return;
    }

    if (activeTab === 'movimentacoes') {
      const csv = buildCsv(
        [
          'Data/Hora',
          'Tipo',
          'Produto',
          'Unidade',
          'Variação',
          'Saldo Anterior',
          'Novo Saldo',
          'Motivo',
          'Observações',
        ],
        filteredMovements.map((m) => [
          formatDateTimeBR(m.movement_date),
          m.movement_type === 'entry'
            ? 'Entrada'
            : m.movement_type === 'exit'
              ? 'Saída'
              : 'Ajuste',
          m.product?.name ?? '',
          m.product?.unit?.code ?? '',
          m.quantity_delta,
          m.previous_quantity,
          m.new_quantity,
          m.reason,
          m.notes ?? '',
        ])
      );
      downloadCsvFile(`relatorio-movimentacoes-${today}.csv`, csv);
      toast.success('Relatório de movimentações exportado em CSV.');
      return;
    }

    const csv = buildCsv(
      [
        'Categoria',
        'Qtd. Produtos',
        'Soma Quantidades',
        'Itens Críticos',
        'Valor Estimado (R$)',
      ],
      categorySummary.map((c) => [
        c.name,
        c.productsCount,
        c.totalQty,
        c.criticalCount,
        c.estimatedValue.toFixed(2),
      ])
    );
    downloadCsvFile(`relatorio-categorias-${today}.csv`, csv);
    toast.success('Relatório por categoria exportado em CSV.');
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatórios e Análises"
        description="Filtre, analise indicadores financeiros e exporte seus dados em CSV ou impressão."
        actions={
          <div className="no-print flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" />
              Imprimir / PDF
            </Button>
            <Button size="sm" onClick={handleExportCsv}>
              <Download className="h-4 w-4" />
              Exportar CSV
            </Button>
          </div>
        }
      />

      {/* Resumo Financeiro e Quantitativo */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Produtos filtrados
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{filteredProducts.length}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Valor estimado do recorte
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold text-primary">
              {formatCurrency(totalEstimatedFiltered)}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs font-medium text-muted-foreground">
              Movimentações no período
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-bold">{filteredMovements.length}</p>
          </CardContent>
        </Card>
      </div>

      {/* Painel de Filtros */}
      <Card className="no-print">
        <CardContent className="p-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1">
              <Label className="text-xs">Categoria</Label>
              <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todas</SelectItem>
                  {categories.map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Produto</Label>
              <Select value={productFilter} onValueChange={setProductFilter}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  {products.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Status de Estoque</Label>
              <Select
                value={stockStatusFilter}
                onValueChange={(v) =>
                  setStockStatusFilter(v as 'all' | StockStatus)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="normal">Normal</SelectItem>
                  <SelectItem value="low">Estoque baixo</SelectItem>
                  <SelectItem value="zero">Zerado</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Status de Validade</Label>
              <Select
                value={expiryStatusFilter}
                onValueChange={(v) =>
                  setExpiryStatusFilter(v as 'all' | 'proximos' | ExpiryStatus)
                }
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Todos</SelectItem>
                  <SelectItem value="expired">Vencidos</SelectItem>
                  <SelectItem value="proximos">Próximos do vencimento</SelectItem>
                  <SelectItem value="valid">Dentro da validade</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Data inicial</Label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            <div className="space-y-1">
              <Label className="text-xs">Data final</Label>
              <Input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList className="no-print flex-wrap h-auto">
          <TabsTrigger value="estoque">Estoque Atual & Críticos</TabsTrigger>
          <TabsTrigger value="validades">Vencidos & Próximos</TabsTrigger>
          <TabsTrigger value="movimentacoes">Entradas e Saídas</TabsTrigger>
          <TabsTrigger value="categorias">Resumo por Categoria</TabsTrigger>
        </TabsList>

        <TabsContent value="estoque">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <BarChart3 className="h-4 w-4 text-primary" />
                Posição de Estoque ({filteredProducts.length} itens)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produto</TableHead>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Saldo Atual</TableHead>
                    <TableHead>Mínimo</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Valor Est.</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredProducts.map((p) => (
                    <TableRow key={p.id}>
                      <TableCell className="font-medium">{p.name}</TableCell>
                      <TableCell>{p.category?.name ?? '—'}</TableCell>
                      <TableCell className="tabular-nums font-semibold">
                        {formatQuantity(p.current_quantity, p.unit?.code)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatQuantity(p.min_stock, p.unit?.code)}
                      </TableCell>
                      <TableCell>
                        <StockStatusBadge
                          status={getStockStatus(p.current_quantity, p.min_stock)}
                        />
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {p.unit_cost !== null
                          ? formatCurrency(
                              Math.max(0, p.current_quantity) * p.unit_cost
                            )
                          : '—'}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="validades">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Lotes e Validades ({filteredBatches.length} lotes)
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Produto</TableHead>
                    <TableHead>Lote</TableHead>
                    <TableHead>Validade</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>Saldo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredBatches.map((b) => {
                    const exp = getExpiryStatus(b.expiry_date, thresholds);
                    return (
                      <TableRow key={b.id}>
                        <TableCell className="font-medium">
                          {b.product.name}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {b.batch_code}
                        </TableCell>
                        <TableCell>{formatDateBR(b.expiry_date)}</TableCell>
                        <TableCell>
                          <ExpiryStatusBadge
                            status={exp.status}
                            daysRemaining={exp.daysRemaining}
                            thresholds={thresholds}
                          />
                        </TableCell>
                        <TableCell className="tabular-nums font-semibold">
                          {formatQuantity(
                            b.current_quantity,
                            b.product.unit?.code
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="movimentacoes">
          <Card>
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <CardTitle className="text-base">
                Movimentações no Período ({filteredMovements.length})
              </CardTitle>
              <div className="no-print w-48">
                <Select
                  value={movementTypeFilter}
                  onValueChange={(v) =>
                    setMovementTypeFilter(v as 'all' | MovementType)
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">Todos os tipos</SelectItem>
                    <SelectItem value="entry">Somente Entradas</SelectItem>
                    <SelectItem value="exit">Somente Saídas</SelectItem>
                    <SelectItem value="adjustment">Somente Ajustes</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Data/Hora</TableHead>
                    <TableHead>Tipo</TableHead>
                    <TableHead>Produto</TableHead>
                    <TableHead>Variação</TableHead>
                    <TableHead>Saldo Final</TableHead>
                    <TableHead>Motivo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredMovements.map((m) => (
                    <TableRow key={m.id}>
                      <TableCell className="text-xs whitespace-nowrap">
                        {formatDateTimeBR(m.movement_date)}
                      </TableCell>
                      <TableCell>
                        <MovementTypeBadge type={m.movement_type} />
                      </TableCell>
                      <TableCell className="font-medium">
                        {m.product?.name ?? '—'}
                      </TableCell>
                      <TableCell className="tabular-nums font-semibold">
                        {m.quantity_delta >= 0 ? '+' : ''}
                        {formatQuantity(m.quantity_delta, m.product?.unit?.code)}
                      </TableCell>
                      <TableCell className="tabular-nums">
                        {formatQuantity(m.new_quantity, m.product?.unit?.code)}
                      </TableCell>
                      <TableCell className="text-sm">{m.reason}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="categorias">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                Distribuição e Valor por Categoria
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Categoria</TableHead>
                    <TableHead>Produtos</TableHead>
                    <TableHead>Soma Quantidades</TableHead>
                    <TableHead>Itens Críticos</TableHead>
                    <TableHead>Valor Estimado</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {categorySummary.map((c) => (
                    <TableRow key={c.name}>
                      <TableCell>
                        <span className="inline-flex items-center gap-2 font-medium">
                          <span
                            className="h-2.5 w-2.5 rounded-full"
                            style={{ backgroundColor: c.color }}
                          />
                          {c.name}
                        </span>
                      </TableCell>
                      <TableCell>{c.productsCount}</TableCell>
                      <TableCell className="tabular-nums">
                        {formatNumber(c.totalQty)}
                      </TableCell>
                      <TableCell>{c.criticalCount}</TableCell>
                      <TableCell className="tabular-nums font-semibold">
                        {formatCurrency(c.estimatedValue)}
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  );
}
