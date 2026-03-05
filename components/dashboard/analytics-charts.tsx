'use client'

import { useState } from 'react'
import { Label as RechartsLabel } from 'recharts'
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  LabelList,
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { TrendingUp } from 'lucide-react'

export type ChartTheme = 'modern' | 'classic'

const COLORS = [
  'hsl(221, 83%, 53%)',   // blue
  'hsl(0, 84%, 60%)',     // red
  'hsl(160, 84%, 39%)',   // green
  'hsl(43, 96%, 56%)',    // amber
  'hsl(262, 83%, 58%)',   // violet
  'hsl(330, 81%, 60%)',   // pink
  'hsl(172, 66%, 50%)',   // teal
  'hsl(24, 95%, 53%)',    // orange
  'hsl(189, 94%, 43%)',   // cyan
  'hsl(84, 81%, 44%)',    // lime
]

// Formatter for currency values
const currencyFormatter = (value: number) => {
  return `COP ${value.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

interface ChartProps {
  data: any[]
  loading?: boolean
  theme?: ChartTheme
}

interface RevenueChartData {
  name: string
  revenue: number
  orders?: number
}

interface TimeSeriesChartData {
  date: string
  revenue: number
  orders: number
  efectivo: number
  transferencia: number
}

interface StatusChartData {
  status: string
  count: number
}

export function RevenueByBusinessChart({ data, loading, theme = 'modern' }: ChartProps & { data: RevenueChartData[] }) {
  if (loading) return <ChartSkeleton />
  if (!data || data.length === 0) {
    return <EmptyChart title="Ingresos por Negocio" />
  }

  const isClassic = theme === 'classic'

  const chartConfig = isClassic
    ? { revenue: { label: 'Ingresos', color: '#3b82f6' } } satisfies ChartConfig
    : data.reduce((acc, item, index) => {
        acc[`business_${index}`] = { label: item.name, color: COLORS[index % COLORS.length] }
        return acc
      }, { revenue: { label: 'Ingresos' } } as ChartConfig)

  const chartData = isClassic ? data : data.map((item, index) => ({
    ...item,
    fill: COLORS[index % COLORS.length],
  }))

  const totalRevenue = data.reduce((sum, item) => sum + item.revenue, 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Ingresos por Negocio</CardTitle>
        {!isClassic && <CardDescription>Distribución de ingresos entre negocios</CardDescription>}
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="w-full h-72 sm:h-80">
          <BarChart
            data={chartData}
            layout="horizontal"
            margin={isClassic
              ? { top: 20, right: 30, left: 0, bottom: 60 }
              : { top: 20, right: 20, left: 0, bottom: 60 }
            }
          >
            <CartesianGrid vertical={isClassic} strokeDasharray="3 3" />
            <XAxis
              dataKey="name"
              angle={-45}
              textAnchor="end"
              height={isClassic ? 100 : 80}
              tick={{ fontSize: isClassic ? 12 : 11 }}
              tickLine={isClassic}
              axisLine={isClassic}
            />
            <YAxis
              tick={{ fontSize: isClassic ? 12 : 11 }}
              tickLine={isClassic}
              axisLine={isClassic}
              tickFormatter={isClassic ? undefined : (v) => `${(v / 1000).toFixed(0)}k`}
            />
            <ChartTooltip
              cursor={isClassic ? undefined : { fill: 'hsl(var(--muted))', opacity: 0.3 }}
              content={<ChartTooltipContent
                hideLabel
                formatter={(value) => (
                  <div className="flex flex-1 justify-between items-center leading-none gap-4">
                    <span className="text-muted-foreground">Ingresos</span>
                    <span className="text-foreground font-mono font-medium tabular-nums">
                      {currencyFormatter(value as number)}
                    </span>
                  </div>
                )}
              />}
            />
            <Bar dataKey="revenue" fill={isClassic ? 'var(--color-revenue)' : undefined} radius={isClassic ? undefined : [6, 6, 0, 0]}>
              {!isClassic && (
                <LabelList
                  dataKey="revenue"
                  position="top"
                  formatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}
                  className="fill-foreground"
                  fontSize={10}
                />
              )}
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>
      {!isClassic && (
        <CardFooter className="flex-col items-start gap-2 text-sm">
          <div className="flex gap-2 font-medium leading-none">
            Total: {currencyFormatter(totalRevenue)}
          </div>
          <div className="leading-none text-muted-foreground">
            {data.length} negocio{data.length !== 1 ? 's' : ''} con ingresos
          </div>
        </CardFooter>
      )}
    </Card>
  )
}

export function RevenueByFormChart({ data, loading, theme = 'modern' }: ChartProps & { data: RevenueChartData[] }) {
  if (loading) return <ChartSkeleton />
  if (!data || data.length === 0) {
    return <EmptyChart title="Ingresos por Formulario" />
  }

  const isClassic = theme === 'classic'
  const topData = data.slice(0, 8).map((item, index) => ({
    ...item,
    fill: COLORS[index % COLORS.length],
  }))

  const chartConfig = isClassic
    ? { revenue: { label: 'Ingresos', color: '#10b981' } } satisfies ChartConfig
    : topData.reduce((acc, item, index) => {
        acc[item.name] = { label: item.name, color: COLORS[index % COLORS.length] }
        return acc
      }, { revenue: { label: 'Ingresos' } } as ChartConfig)

  const totalRevenue = topData.reduce((sum, item) => sum + item.revenue, 0)

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Ingresos por Formulario</CardTitle>
        {!isClassic && <CardDescription>Top {topData.length} formularios por ingresos</CardDescription>}
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="w-full h-72 sm:h-80">
          <BarChart
            data={topData}
            layout="vertical"
            margin={isClassic
              ? { top: 20, right: 30, left: 0, bottom: 60 }
              : { top: 5, right: 40, left: 5, bottom: 5 }
            }
          >
            <CartesianGrid horizontal={isClassic} strokeDasharray="3 3" />
            <XAxis
              type="number"
              tick={{ fontSize: isClassic ? 12 : 11 }}
              tickLine={isClassic}
              axisLine={isClassic}
              tickFormatter={isClassic ? undefined : (v) => `${(v / 1000).toFixed(0)}k`}
            />
            <YAxis
              dataKey="name"
              type="category"
              width={isClassic ? 150 : 120}
              tick={{ fontSize: 11 }}
              tickLine={isClassic}
              axisLine={isClassic}
            />
            <ChartTooltip
              cursor={isClassic ? undefined : { fill: 'hsl(var(--muted))', opacity: 0.3 }}
              content={<ChartTooltipContent
                hideLabel
                formatter={(value) => (
                  <div className="flex flex-1 justify-between items-center leading-none gap-4">
                    <span className="text-muted-foreground">Ingresos</span>
                    <span className="text-foreground font-mono font-medium tabular-nums">
                      {currencyFormatter(value as number)}
                    </span>
                  </div>
                )}
              />}
            />
            <Bar dataKey="revenue" fill={isClassic ? 'var(--color-revenue)' : undefined} radius={isClassic ? undefined : [0, 4, 4, 0]}>
              {!isClassic && (
                <LabelList
                  dataKey="revenue"
                  position="right"
                  formatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}
                  className="fill-foreground"
                  fontSize={10}
                />
              )}
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>
      {!isClassic && (
        <CardFooter className="flex-col items-start gap-2 text-sm">
          <div className="flex gap-2 font-medium leading-none">
            Total top {topData.length}: {currencyFormatter(totalRevenue)}
          </div>
          <div className="leading-none text-muted-foreground">
            Mostrando los formularios con mayor facturación
          </div>
        </CardFooter>
      )}
    </Card>
  )
}

export function RevenueByProductChart({ data, loading, theme = 'modern' }: ChartProps & { data: RevenueChartData[] }) {
  if (loading) return <ChartSkeleton />
  if (!data || data.length === 0) {
    return <EmptyChart title="Ingresos por Producto" />
  }

  const isClassic = theme === 'classic'

  const chartData = isClassic ? data : data.map((item, index) => ({
    ...item,
    fill: COLORS[index % COLORS.length],
  }))

  const chartConfig = isClassic
    ? { revenue: { label: 'Ingresos', color: '#f59e0b' } } satisfies ChartConfig
    : chartData.reduce((acc, item, index) => {
        acc[item.name] = { label: item.name, color: COLORS[index % COLORS.length] }
        return acc
      }, { revenue: { label: 'Ingresos' } } as ChartConfig)

  const topProduct = data[0]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Top {data.length} Productos por Ingresos</CardTitle>
        {!isClassic && <CardDescription>Productos con mayor facturación</CardDescription>}
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="w-full h-72 sm:h-80">
          <BarChart
            data={chartData}
            margin={isClassic
              ? { top: 20, right: 30, left: 0, bottom: 60 }
              : { top: 20, right: 20, left: 0, bottom: 60 }
            }
          >
            <CartesianGrid vertical={isClassic} strokeDasharray="3 3" />
            <XAxis
              dataKey="name"
              angle={-45}
              textAnchor="end"
              height={isClassic ? 100 : 80}
              tick={{ fontSize: isClassic ? 11 : 10 }}
              tickLine={isClassic}
              axisLine={isClassic}
            />
            <YAxis
              tick={{ fontSize: isClassic ? 12 : 11 }}
              tickLine={isClassic}
              axisLine={isClassic}
              tickFormatter={isClassic ? undefined : (v) => `${(v / 1000).toFixed(0)}k`}
            />
            <ChartTooltip
              cursor={isClassic ? undefined : { fill: 'hsl(var(--muted))', opacity: 0.3 }}
              content={<ChartTooltipContent
                hideLabel
                formatter={(value) => (
                  <div className="flex flex-1 justify-between items-center leading-none gap-4">
                    <span className="text-muted-foreground">Ingresos</span>
                    <span className="text-foreground font-mono font-medium tabular-nums">
                      {currencyFormatter(value as number)}
                    </span>
                  </div>
                )}
              />}
            />
            <Bar dataKey="revenue" fill={isClassic ? 'var(--color-revenue)' : undefined} radius={isClassic ? undefined : [6, 6, 0, 0]}>
              {!isClassic && (
                <LabelList
                  dataKey="revenue"
                  position="top"
                  formatter={(v: number) => v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}
                  className="fill-foreground"
                  fontSize={10}
                />
              )}
            </Bar>
          </BarChart>
        </ChartContainer>
      </CardContent>
      {!isClassic && topProduct && (
        <CardFooter className="flex-col items-start gap-2 text-sm">
          <div className="flex gap-2 font-medium leading-none">
            <TrendingUp className="h-4 w-4" />
            Líder: {topProduct.name}
          </div>
          <div className="leading-none text-muted-foreground">
            {currencyFormatter(topProduct.revenue)} en ingresos
          </div>
        </CardFooter>
      )}
    </Card>
  )
}

export function RevenueOverTimeChart({ data, loading, theme = 'modern' }: ChartProps & { data: TimeSeriesChartData[] }) {
  const [useLineChart, setUseLineChart] = useState(false)

  if (loading) return <ChartSkeleton />
  if (!data || data.length === 0) {
    return <EmptyChart title="Ingresos en el Tiempo" />
  }

  const isClassic = theme === 'classic'

  const chartConfig = {
    efectivo: {
      label: 'Efectivo',
      color: isClassic ? '#10b981' : 'hsl(160, 84%, 39%)',
    },
    transferencia: {
      label: 'Transferencia',
      color: isClassic ? '#3b82f6' : 'hsl(221, 83%, 53%)',
    },
  } satisfies ChartConfig

  const totalEfectivo = data.reduce((sum, item) => sum + item.efectivo, 0)
  const totalTransferencia = data.reduce((sum, item) => sum + item.transferencia, 0)
  const total = totalEfectivo + totalTransferencia

  const tooltipContent = (
    <ChartTooltipContent
      formatter={(value, name) => {
        const label = name === 'efectivo' || name === 'Efectivo' ? 'Efectivo' : 'Transferencia'
        return (
          <div className="flex flex-1 justify-between items-center leading-none gap-4">
            <span className="text-muted-foreground">{label}</span>
            <span className="text-foreground font-mono font-medium tabular-nums">
              {currencyFormatter(value as number)}
            </span>
          </div>
        )
      }}
    />
  )

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <div className="space-y-1">
          <CardTitle className="text-base md:text-lg">Ingresos en el Tiempo</CardTitle>
          {!isClassic && (
            <CardDescription>
              Efectivo vs Transferencia — {data.length} período{data.length !== 1 ? 's' : ''}
            </CardDescription>
          )}
        </div>
        <div className="flex items-center gap-2">
          <Label htmlFor="chart-type-toggle" className="text-xs text-muted-foreground cursor-pointer">
            {useLineChart ? 'Línea' : 'Barra'}
          </Label>
          <Switch
            id="chart-type-toggle"
            checked={useLineChart}
            onCheckedChange={setUseLineChart}
          />
        </div>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="h-72 sm:h-80 lg:h-96 w-full">
          {useLineChart ? (
            <LineChart data={data} margin={isClassic ? { top: 20, right: 30, left: 0, bottom: 60 } : { top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={isClassic} strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: isClassic ? 12 : 11 }}
                tickLine={isClassic}
                axisLine={isClassic}
                tickMargin={isClassic ? undefined : 8}
              />
              <YAxis
                tick={{ fontSize: isClassic ? 12 : 11 }}
                tickLine={isClassic}
                axisLine={isClassic}
                tickFormatter={isClassic ? undefined : (v) => `${(v / 1000).toFixed(0)}k`}
              />
              <ChartTooltip content={tooltipContent} />
              <ChartLegend content={<ChartLegendContent />} />
              <Line
                type={isClassic ? 'monotone' : 'natural'}
                dataKey="efectivo"
                stroke="var(--color-efectivo)"
                strokeWidth={2}
                dot={isClassic ? { fill: 'var(--color-efectivo)', r: 4 } : false}
                activeDot={isClassic ? { r: 6 } : undefined}
                name="Efectivo"
              />
              <Line
                type={isClassic ? 'monotone' : 'natural'}
                dataKey="transferencia"
                stroke="var(--color-transferencia)"
                strokeWidth={2}
                dot={isClassic ? { fill: 'var(--color-transferencia)', r: 4 } : false}
                activeDot={isClassic ? { r: 6 } : undefined}
                name="Transferencia"
              />
            </LineChart>
          ) : (
            <BarChart data={data} margin={isClassic ? { top: 20, right: 30, left: 0, bottom: 60 } : { top: 10, right: 10, left: 0, bottom: 0 }}>
              <CartesianGrid vertical={isClassic} strokeDasharray="3 3" />
              <XAxis
                dataKey="date"
                tick={{ fontSize: isClassic ? 12 : 11 }}
                tickLine={isClassic}
                axisLine={isClassic}
                tickMargin={isClassic ? undefined : 8}
              />
              <YAxis
                tick={{ fontSize: isClassic ? 12 : 11 }}
                tickLine={isClassic}
                axisLine={isClassic}
                tickFormatter={isClassic ? undefined : (v) => `${(v / 1000).toFixed(0)}k`}
              />
              <ChartTooltip content={tooltipContent} />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar
                dataKey="efectivo"
                stackId="revenue"
                fill="var(--color-efectivo)"
                radius={[0, 0, 0, 0]}
                name="Efectivo"
              />
              <Bar
                dataKey="transferencia"
                stackId="revenue"
                fill="var(--color-transferencia)"
                radius={[4, 4, 0, 0]}
                name="Transferencia"
              />
            </BarChart>
          )}
        </ChartContainer>
      </CardContent>
      {!isClassic && (
        <CardFooter className="flex-col items-start gap-2 text-sm">
          <div className="flex gap-2 font-medium leading-none">
            Total del período: {currencyFormatter(total)}
          </div>
          <div className="leading-none text-muted-foreground">
            Efectivo: {currencyFormatter(totalEfectivo)} · Transferencia: {currencyFormatter(totalTransferencia)}
          </div>
        </CardFooter>
      )}
    </Card>
  )
}

export function OrdersByStatusChart({ data, loading, theme = 'modern' }: ChartProps & { data: StatusChartData[] }) {
  if (loading) return <ChartSkeleton />
  
  const filteredData = data.filter(item => item.count > 0)
  if (filteredData.length === 0) {
    return <EmptyChart title="Órdenes por Estado" />
  }

  const isClassic = theme === 'classic'

  const statusLabels: Record<string, string> = {
    pending: 'Pendiente',
    confirmed: 'Confirmado',
    preparing: 'En Preparación',
    ready: 'Listo',
    delivered: 'En camino',
    completed: 'Completado',
    cancelled: 'Cancelado',
  }

  const displayData = filteredData.map((item, index) => ({
    name: statusLabels[item.status] || item.status,
    value: item.count,
    fill: COLORS[index % COLORS.length],
  }))

  const chartConfig = displayData.reduce((acc, item) => {
    acc[item.name] = {
      label: item.name,
      color: item.fill,
    }
    return acc
  }, {} as ChartConfig)

  const totalOrders = displayData.reduce((sum, item) => sum + item.value, 0)

  if (isClassic) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base md:text-lg">Órdenes por Estado</CardTitle>
        </CardHeader>
        <CardContent>
          <ChartContainer config={chartConfig} className="w-full h-72 sm:h-80">
            <PieChart>
              <Pie
                data={displayData}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, value }) => `${name}: ${value}`}
                outerRadius={80}
                fill="#8884d8"
                dataKey="value"
              >
                {displayData.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                ))}
              </Pie>
              <ChartTooltip
                content={<ChartTooltipContent hideLabel />}
              />
            </PieChart>
          </ChartContainer>
        </CardContent>
      </Card>
    )
  }

  return (
    <Card className="flex flex-col">
      <CardHeader className="items-center pb-0">
        <CardTitle className="text-base md:text-lg">Órdenes por Estado</CardTitle>
        <CardDescription>Distribución actual de estados</CardDescription>
      </CardHeader>
      <CardContent className="flex-1 pb-0">
        <ChartContainer config={chartConfig} className="mx-auto aspect-square max-h-[300px] w-full">
          <PieChart>
            <ChartTooltip
              cursor={false}
              content={<ChartTooltipContent hideLabel />}
            />
            <Pie
              data={displayData}
              dataKey="value"
              nameKey="name"
              innerRadius={60}
              strokeWidth={5}
            >
              <RechartsLabel
                content={({ viewBox }) => {
                  if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                    return (
                      <text
                        x={viewBox.cx}
                        y={viewBox.cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        <tspan
                          x={viewBox.cx}
                          y={viewBox.cy}
                          className="fill-foreground text-3xl font-bold"
                        >
                          {totalOrders.toLocaleString()}
                        </tspan>
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy || 0) + 24}
                          className="fill-muted-foreground"
                        >
                          Órdenes
                        </tspan>
                      </text>
                    )
                  }
                }}
              />
            </Pie>
          </PieChart>
        </ChartContainer>
      </CardContent>
      <CardFooter className="flex-col gap-2 text-sm">
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          {displayData.map((item) => (
            <div key={item.name} className="flex items-center gap-1.5">
              <div
                className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                style={{ backgroundColor: item.fill }}
              />
              <span className="text-xs text-muted-foreground">{item.name}: {item.value}</span>
            </div>
          ))}
        </div>
      </CardFooter>
    </Card>
  )
}

function ChartSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="h-5 bg-muted rounded w-1/3 animate-pulse" />
        <div className="h-4 bg-muted rounded w-1/2 animate-pulse mt-1" />
      </CardHeader>
      <CardContent>
        <div className="h-72 sm:h-80 bg-muted/50 rounded-lg animate-pulse flex items-end justify-around px-6 pb-6 gap-2">
          {[40, 65, 45, 80, 55, 70, 50].map((h, i) => (
            <div
              key={i}
              className="bg-muted rounded-t animate-pulse"
              style={{ height: `${h}%`, width: '10%' }}
            />
          ))}
        </div>
      </CardContent>
    </Card>
  )
}

function EmptyChart({ title }: { title: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-72 sm:h-80 flex items-center justify-center text-muted-foreground rounded-lg border border-dashed">
          <p className="text-sm">No hay datos disponibles para mostrar</p>
        </div>
      </CardContent>
    </Card>
  )
}
