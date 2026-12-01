'use client';

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import type { DashboardData } from '@/services/dashboard.service';
import { formatNumber } from '@/lib/utils/format';

export function DashboardCharts({
  movementsChart,
  categoryDistribution,
}: {
  movementsChart: DashboardData['movementsChart'];
  categoryDistribution: DashboardData['categoryDistribution'];
}) {
  const hasMovements = movementsChart.some(
    (d) => d.entradas > 0 || d.saidas > 0 || d.ajustes > 0
  );

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-7">
      <Card className="lg:col-span-4">
        <CardHeader className="pb-2">
          <CardTitle>Movimentações nos últimos 14 dias</CardTitle>
          <CardDescription>
            Comparativo diário de entradas e saídas registradas
          </CardDescription>
        </CardHeader>
        <CardContent>
          {!hasMovements ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              Nenhuma movimentação registrada nos últimos 14 dias.
            </div>
          ) : (
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={movementsChart}
                  margin={{ top: 10, right: 10, left: -16, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5ece8" vertical={false} />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11, fill: '#5c6b63' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#5c6b63' }}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: '8px',
                      border: '1px solid #dfe7e2',
                      fontSize: '12px',
                    }}
                    formatter={(value, name) => [
                      formatNumber(Number(value)),
                      name === 'entradas' ? 'Entradas' : 'Saídas',
                    ]}
                  />
                  <Bar
                    dataKey="entradas"
                    name="entradas"
                    fill="#16a34a"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                  <Bar
                    dataKey="saidas"
                    name="saidas"
                    fill="#f59e0b"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={24}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      <Card className="lg:col-span-3">
        <CardHeader className="pb-2">
          <CardTitle>Produtos por categoria</CardTitle>
          <CardDescription>
            Distribuição dos itens ativos no catálogo
          </CardDescription>
        </CardHeader>
        <CardContent>
          {categoryDistribution.length === 0 ? (
            <div className="flex h-64 items-center justify-center text-sm text-muted-foreground">
              Cadastre categorias e produtos para visualizar a distribuição.
            </div>
          ) : (
            <div className="flex flex-col sm:flex-row lg:flex-col xl:flex-row items-center gap-4">
              <div className="h-52 w-full sm:w-1/2 lg:w-full xl:w-1/2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryDistribution}
                      dataKey="count"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={44}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {categoryDistribution.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        borderRadius: '8px',
                        border: '1px solid #dfe7e2',
                        fontSize: '12px',
                      }}
                      formatter={(value) => [`${value} produto(s)`, 'Quantidade']}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="w-full sm:w-1/2 lg:w-full xl:w-1/2 space-y-2 max-h-52 overflow-y-auto pr-1">
                {categoryDistribution.map((cat) => (
                  <div
                    key={cat.name}
                    className="flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="truncate text-foreground font-medium">
                        {cat.name}
                      </span>
                    </div>
                    <span className="text-muted-foreground shrink-0 ml-2">
                      {cat.count} prod.
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
