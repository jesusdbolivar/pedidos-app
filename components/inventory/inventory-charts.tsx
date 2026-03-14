'use client';

// PASO 4 — Visualizaciones de inteligencia de inventario
// Depende de: types/inventory-dashboard.ts
// Es importado por: components/businesses/business-detail-tabs.tsx

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
  Line,
  LineChart,
  Pie,
  PieChart,
  XAxis,
  YAxis,
  type ChartConfig,
} from '@/components/ui/chart';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import type { IngredientItem, ConsumableItem, TransactionItem } from '@/types/inventory-dashboard';
import { Label as RechartsLabel, ReferenceLine } from 'recharts';

interface InventoryChartsProps {
  ingredients: IngredientItem[];
  consumables: ConsumableItem[];
  transactions: TransactionItem[];
  loading?: boolean;
}

const COLORS = [
  'hsl(221, 83%, 53%)',
  'hsl(0, 84%, 60%)',
  'hsl(160, 84%, 39%)',
  'hsl(43, 96%, 56%)',
  'hsl(262, 83%, 58%)',
  'hsl(330, 81%, 60%)',
  'hsl(172, 66%, 50%)',
  'hsl(24, 95%, 53%)',
  'hsl(189, 94%, 43%)',
  'hsl(84, 81%, 44%)',
];

function toStartOfDay(dateIso: string): Date {
  const d = new Date(dateIso);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function dateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function weekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-S${String(weekNo).padStart(2, '0')}`;
}

function statusByStock(stock: number, minStock: number): 'critico' | 'precaucion' | 'saludable' {
  if (minStock <= 0) return 'saludable';
  if (stock < minStock) return 'critico';
  if (stock < minStock * 1.5) return 'precaucion';
  return 'saludable';
}

function statusColor(status: 'critico' | 'precaucion' | 'saludable'): string {
  if (status === 'critico') return 'hsl(0, 84%, 60%)';
  if (status === 'precaucion') return 'hsl(43, 96%, 56%)';
  return 'hsl(160, 84%, 39%)';
}

function getTransactionTypeLabel(type: TransactionItem['transactionType']): string {
  const map: Record<TransactionItem['transactionType'], string> = {
    purchase: 'Reposición manual',
    order_deduction: 'Deducción por pedido',
    order_reversal: 'Reversión por pedido',
    manual_adjustment: 'Ajuste manual',
    manual_addition: 'Adición manual',
    manual_reversal: 'Reversión manual',
  };
  return map[type];
}

function ChartSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="h-5 bg-muted rounded w-1/3 animate-pulse" />
        <div className="h-4 bg-muted rounded w-2/3 animate-pulse mt-1" />
      </CardHeader>
      <CardContent>
        <div className="h-72 sm:h-80 bg-muted/50 rounded-lg animate-pulse flex items-end justify-around px-6 pb-6 gap-2">
          {[45, 62, 50, 76, 58].map((h, i) => (
            <div key={i} className="bg-muted rounded-t animate-pulse" style={{ height: `${h}%`, width: '14%' }} />
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function EmptyChart({ title, message }: { title: string; message: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-72 sm:h-80 flex items-center justify-center text-muted-foreground rounded-lg border border-dashed px-4 text-center">
          <p className="text-sm">{message}</p>
        </div>
      </CardContent>
    </Card>
  );
}

function StockStatusChart({ ingredients, loading }: { ingredients: IngredientItem[]; loading?: boolean }) {
  if (loading) return <ChartSkeleton />;
  if (ingredients.length === 0) {
    return <EmptyChart title="Estado del Stock" message="No hay ingredientes para evaluar niveles de stock." />;
  }

  const data = ingredients
    .map((item) => {
      const status = statusByStock(item.stock, item.minStock);
      return {
        name: item.name,
        stock: item.stock,
        minStock: item.minStock,
        fill: statusColor(status),
      };
    })
    .sort((a, b) => (a.stock - a.minStock) - (b.stock - b.minStock))
    .slice(0, 10);

  const chartConfig = {
    stock: { label: 'Stock actual' },
    minStock: { label: 'Mínimo de alerta', color: 'hsl(221, 83%, 53%)' },
  } satisfies ChartConfig;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Estado del Stock</CardTitle>
        <CardDescription>Rojo: urgente, amarillo: precaución, verde: estable.</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="w-full h-80">
          <BarChart data={data} layout="vertical" margin={{ top: 8, right: 18, left: 12, bottom: 6 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis dataKey="name" type="category" width={130} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <ChartTooltip
              cursor={{ fill: 'hsl(var(--muted))', opacity: 0.3 }}
              content={
                <ChartTooltipContent
                  formatter={(value, name) => {
                    const label = name === 'minStock' ? 'Mínimo alerta' : 'Stock actual';
                    return (
                      <div className="flex flex-1 justify-between items-center leading-none gap-4">
                        <span className="text-muted-foreground">{label}</span>
                        <span className="text-foreground font-mono font-medium tabular-nums">{Number(value).toLocaleString()}</span>
                      </div>
                    );
                  }}
                />
              }
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="stock" radius={[0, 6, 6, 0]}>
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.fill} />
              ))}
            </Bar>
            <Bar dataKey="minStock" fill="hsl(221, 83%, 53%)" fillOpacity={0.45} radius={[0, 6, 6, 0]} />
            {data.map((entry) => (
              <ReferenceLine
                key={`min-line-${entry.name}`}
                x={entry.minStock}
                stroke="hsl(0 84% 60%)"
                strokeDasharray="3 3"
                ifOverflow="extendDomain"
              />
            ))}
          </BarChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="text-xs text-muted-foreground">
        Mostrando hasta 10 ingredientes con mayor riesgo para decidir reposición inmediata.
      </CardFooter>
    </Card>
  );
}

function ConsumptionTrendChart({ transactions, loading }: { transactions: TransactionItem[]; loading?: boolean }) {
  if (loading) return <ChartSkeleton />;
  if (transactions.length === 0) {
    return <EmptyChart title="Tendencia de Consumo" message="No hay transacciones para analizar consumo." />;
  }

  const now = new Date();
  const fromLast30 = new Date(now);
  fromLast30.setDate(now.getDate() - 29);

  const txBy30 = transactions.filter((tx) => {
    const date = new Date(tx.createdAt);
    return date >= fromLast30;
  });

  const distinctDays = new Set(txBy30.map((tx) => dateKey(toStartOfDay(tx.createdAt)))).size;
  const useDaily = distinctDays >= 7;
  const sourceTx = useDaily ? txBy30 : transactions;

  const grouped = new Map<string, { ingredientes: number; consumibles: number }>();
  for (const tx of sourceTx) {
    if (tx.quantityChange >= 0) continue;

    const parsed = toStartOfDay(tx.createdAt);
    const key = useDaily ? dateKey(parsed) : weekKey(parsed);
    const prev = grouped.get(key) ?? { ingredientes: 0, consumibles: 0 };
    const amount = Math.abs(tx.quantityChange);

    if (tx.itemType === 'Ingrediente') prev.ingredientes += amount;
    else prev.consumibles += amount;

    grouped.set(key, prev);
  }

  const data = Array.from(grouped.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([period, values]) => ({
      period,
      ingredientes: Number(values.ingredientes.toFixed(2)),
      consumibles: Number(values.consumibles.toFixed(2)),
    }));

  if (data.length === 0) {
    return <EmptyChart title="Tendencia de Consumo" message="Las transacciones actuales no reflejan consumo para graficar." />;
  }

  const chartConfig = {
    ingredientes: { label: 'Ingredientes', color: 'hsl(160, 84%, 39%)' },
    consumibles: { label: 'Consumibles', color: 'hsl(221, 83%, 53%)' },
  } satisfies ChartConfig;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Tendencia de Consumo</CardTitle>
        <CardDescription>{useDaily ? 'Últimos 30 días (agrupado por día)' : 'Histórico (agrupado por semana)'}</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-80 w-full">
          <LineChart data={data} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="period" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickMargin={8} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <ChartTooltip
              content={<ChartTooltipContent />}
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Line type="natural" dataKey="ingredientes" stroke="var(--color-ingredientes)" strokeWidth={2} dot={false} />
            <Line type="natural" dataKey="consumibles" stroke="var(--color-consumibles)" strokeWidth={2} dot={false} />
          </LineChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="text-xs text-muted-foreground">
        Identifica picos de demanda para planear compras y evitar quiebres de stock.
      </CardFooter>
    </Card>
  );
}

function AlertCard({
  title,
  value,
  names,
  status,
  subtitle,
}: {
  title: string;
  value: string;
  names: string[];
  status: 'critico' | 'precaucion' | 'saludable';
  subtitle: string;
}) {
  const colorClasses = {
    critico: 'border-red-200 bg-red-50/50 text-red-800',
    precaucion: 'border-amber-200 bg-amber-50/50 text-amber-800',
    saludable: 'border-emerald-200 bg-emerald-50/50 text-emerald-800',
  }[status];

  return (
    <Card className={colorClasses}>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm md:text-base">{title}</CardTitle>
        <CardDescription className="text-current/80">{subtitle}</CardDescription>
      </CardHeader>
      <CardContent>
        <p className="text-3xl font-bold">{value}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {names.length === 0 ? (
            <Badge variant="secondary">Sin ítems</Badge>
          ) : (
            names.slice(0, 4).map((name) => (
              <Badge key={name} variant="secondary" className="max-w-42.5 truncate">
                {name}
              </Badge>
            ))
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function CriticalAlertsKpis({
  ingredients,
  consumables,
  transactions,
  loading,
}: {
  ingredients: IngredientItem[];
  consumables: ConsumableItem[];
  transactions: TransactionItem[];
  loading?: boolean;
}) {
  if (loading) {
    return (
      <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
        <ChartSkeleton />
        <ChartSkeleton />
        <ChartSkeleton />
      </div>
    );
  }

  const ingredientsAlert = ingredients.filter((i) => i.stock < i.minStock);
  const consumablesEmpty = consumables.filter((c) => c.stock === 0);

  const now = new Date();
  const fromLast7 = new Date(now);
  fromLast7.setDate(now.getDate() - 6);

  const consumptionByIngredient = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.itemType !== 'Ingrediente' || tx.quantityChange >= 0) continue;
    const txDate = new Date(tx.createdAt);
    if (txDate < fromLast7) continue;
    consumptionByIngredient.set(tx.itemName, (consumptionByIngredient.get(tx.itemName) ?? 0) + Math.abs(tx.quantityChange));
  }

  let criticalDaysText = 'Sin datos';
  let criticalNames: string[] = [];
  let criticalStatus: 'critico' | 'precaucion' | 'saludable' = 'saludable';

  const daysByIngredient = ingredients
    .map((ing) => {
      const consumed7 = consumptionByIngredient.get(ing.name) ?? 0;
      const avgDaily = consumed7 / 7;
      if (avgDaily <= 0) return null;
      return {
        name: ing.name,
        days: ing.stock / avgDaily,
      };
    })
    .filter((item): item is { name: string; days: number } => item !== null)
    .sort((a, b) => a.days - b.days);

  if (daysByIngredient.length > 0) {
    const top = daysByIngredient[0];
    criticalDaysText = `${Math.max(0, top.days).toFixed(1)} días`;
    criticalNames = [top.name];
    if (top.days < 3) criticalStatus = 'critico';
    else if (top.days < 7) criticalStatus = 'precaucion';
    else criticalStatus = 'saludable';
  }

  return (
    <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
      <AlertCard
        title="Ingredientes en alerta"
        subtitle="Stock menor al mínimo configurado"
        value={String(ingredientsAlert.length)}
        names={ingredientsAlert.map((i) => i.name)}
        status={ingredientsAlert.length > 0 ? 'critico' : 'saludable'}
      />
      <AlertCard
        title="Consumibles en cero"
        subtitle="Sin unidades disponibles"
        value={String(consumablesEmpty.length)}
        names={consumablesEmpty.map((i) => i.name)}
        status={consumablesEmpty.length > 0 ? 'critico' : 'saludable'}
      />
      <AlertCard
        title="Stock restante (más crítico)"
        subtitle="Stock / consumo promedio últimos 7 días"
        value={criticalDaysText}
        names={criticalNames}
        status={criticalStatus}
      />
    </div>
  );
}

function TopItemsRotationChart({ ingredients, consumables, transactions, loading }: { ingredients: IngredientItem[]; consumables: ConsumableItem[]; transactions: TransactionItem[]; loading?: boolean }) {
  if (loading) return <ChartSkeleton />;

  const now = new Date();
  const fromLast30 = new Date(now);
  fromLast30.setDate(now.getDate() - 30);

  const consumption = new Map<string, number>();
  transactions.forEach((tx) => {
    if (tx.transactionType === 'order_deduction' && new Date(tx.createdAt) >= fromLast30) {
      consumption.set(tx.itemName, (consumption.get(tx.itemName) ?? 0) + Math.abs(tx.quantityChange));
    }
  });

  const stocks = new Map<string, number>();
  ingredients.forEach((i) => stocks.set(i.name, i.stock));
  consumables.forEach((c) => stocks.set(c.name, c.stock));

  const data = Array.from(consumption.entries())
    .map(([name, consumed]) => {
      const currentStock = stocks.get(name) ?? 0;
      const totalAvailable = consumed + currentStock;
      const rotation = totalAvailable > 0 ? (consumed / totalAvailable) * 100 : 0;
      return { name, rotation: Number(rotation.toFixed(1)) };
    })
    .sort((a, b) => b.rotation - a.rotation)
    .slice(0, 5);

  if (data.length === 0) {
    return <EmptyChart title="Top 5 Ítems con Mayor Rotación" message="No hay deducciones recientes para calcular rotación." />;
  }

  const chartConfig = {
    rotation: { label: '% Agotado', color: 'hsl(14, 89%, 60%)' },
  } satisfies ChartConfig;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Top 5 Ítems con Mayor Rotación</CardTitle>
        <CardDescription>% consumido vs disponible (últimos 30 días)</CardDescription>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="w-full h-80">
          <BarChart data={data} margin={{ top: 20, right: 20, left: 0, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="name" angle={-35} textAnchor="end" height={72} tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
            <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} tickFormatter={(val) => `${val}%`} />
            <ChartTooltip content={<ChartTooltipContent />} />
            <Bar dataKey="rotation" fill="var(--color-rotation)" radius={[6, 6, 0, 0]} />
          </BarChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="text-xs text-muted-foreground">
        Evalúa y compara el ritmo de agotamiento de forma proporcional, sin importar el tipo de unidad de medida.
      </CardFooter>
    </Card>
  );
}

function TransactionsDistributionChart({ transactions, loading }: { transactions: TransactionItem[]; loading?: boolean }) {
  if (loading) return <ChartSkeleton />;
  if (transactions.length === 0) {
    return <EmptyChart title="Distribución de Transacciones por Tipo" message="No hay movimientos registrados de inventario." />;
  }

  const grouped = new Map<TransactionItem['transactionType'], number>();
  transactions.forEach((tx) => {
    grouped.set(tx.transactionType, (grouped.get(tx.transactionType) ?? 0) + 1);
  });

  const data = Array.from(grouped.entries()).map(([type, count], index) => ({
    name: getTransactionTypeLabel(type),
    value: count,
    fill: COLORS[index % COLORS.length],
  }));

  const chartConfig = data.reduce((acc, item) => {
    acc[item.name] = { label: item.name, color: item.fill };
    return acc;
  }, {} as ChartConfig);

  const total = data.reduce((sum, item) => sum + item.value, 0);

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle className="text-base md:text-lg">Distribución de Transacciones por Tipo</CardTitle>
        <CardDescription>¿Se mueve por pedidos o por ajustes manuales?</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        <ChartContainer config={chartConfig} className="mx-auto aspect-square max-h-80 w-full">
          <PieChart>
            <ChartTooltip cursor={false} content={<ChartTooltipContent hideLabel />} />
            <Pie data={data} dataKey="value" nameKey="name" innerRadius={62} strokeWidth={5}>
              <RechartsLabel
                content={({ viewBox }) => {
                  if (viewBox && 'cx' in viewBox && 'cy' in viewBox) {
                    return (
                      <text x={viewBox.cx} y={viewBox.cy} textAnchor="middle" dominantBaseline="middle">
                        <tspan x={viewBox.cx} y={viewBox.cy} className="fill-foreground text-3xl font-bold">
                          {total.toLocaleString()}
                        </tspan>
                        <tspan x={viewBox.cx} y={(viewBox.cy || 0) + 22} className="fill-muted-foreground">
                          Movimientos
                        </tspan>
                      </text>
                    );
                  }
                  return null;
                }}
              />
            </Pie>
          </PieChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="flex-col gap-2 text-sm">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          {data.map((item) => (
            <div key={item.name} className="flex items-center gap-1.5">
              <div className="h-2.5 w-2.5 shrink-0 rounded-[2px]" style={{ backgroundColor: item.fill }} />
              <span className="text-xs text-muted-foreground">{item.name}: {item.value}</span>
            </div>
          ))}
        </div>
      </CardFooter>
    </Card>
  );
}

export function InventoryCharts({ ingredients, consumables, transactions, loading = false }: InventoryChartsProps) {
  return (
    <div className="space-y-4 md:space-y-6">
      <CriticalAlertsKpis
        ingredients={ingredients}
        consumables={consumables}
        transactions={transactions}
        loading={loading}
      />

      <div className="grid gap-4 sm:gap-6 grid-cols-1 lg:grid-cols-2">
        <StockStatusChart ingredients={ingredients} loading={loading} />
        <ConsumptionTrendChart transactions={transactions} loading={loading} />
        <TopItemsRotationChart ingredients={ingredients} consumables={consumables} transactions={transactions} loading={loading} />
        <TransactionsDistributionChart transactions={transactions} loading={loading} />
      </div>
    </div>
  );
}
