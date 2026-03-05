'use client'

import { useState } from 'react'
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
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartLegend,
  ChartLegendContent,
  type ChartConfig,
} from '@/components/ui/chart'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'

const COLORS = [
  '#3b82f6',
  '#ef4444',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#06b6d4',
  '#84cc16',
]

// Formatter for currency values
const currencyFormatter = (value: number) => {
  return `COP ${value.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`
}

interface ChartProps {
  data: any[]
  loading?: boolean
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

export function RevenueByBusinessChart({ data, loading }: ChartProps & { data: RevenueChartData[] }) {
  if (loading) return <ChartSkeleton />
  if (!data || data.length === 0) {
    return <EmptyChart title="Ingresos por Negocio" />
  }

  const chartConfig = {
    revenue: {
      label: 'Ingresos',
      color: '#3b82f6',
    },
  } satisfies ChartConfig

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Ingresos por Negocio</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="w-full h-72 sm:h-80">
          <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis 
              dataKey="name" 
              angle={-45}
              textAnchor="end"
              height={100}
              tick={{ fontSize: 12 }}
            />
            <YAxis tick={{ fontSize: 12 }} />
            <ChartTooltip 
              content={<ChartTooltipContent
                formatter={(value, _name, item) => (
                  <>
                    <div
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: item.color || item.payload?.fill }}
                    />
                    <div className="flex flex-1 justify-between items-center leading-none gap-4">
                      <span className="text-muted-foreground">Ingresos</span>
                      <span className="text-foreground font-mono font-medium tabular-nums">
                        {currencyFormatter(value as number)}
                      </span>
                    </div>
                  </>
                )}
              />}
            />
            <Bar dataKey="revenue" fill="var(--color-revenue)" />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function RevenueByFormChart({ data, loading }: ChartProps & { data: RevenueChartData[] }) {
  if (loading) return <ChartSkeleton />
  if (!data || data.length === 0) {
    return <EmptyChart title="Ingresos por Formulario" />
  }

  // Top 8 forms
  const topData = data.slice(0, 8)

  const chartConfig = {
    revenue: {
      label: 'Ingresos',
      color: '#10b981',
    },
  } satisfies ChartConfig

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Ingresos por Formulario</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="w-full h-72 sm:h-80">
          <BarChart 
            data={topData} 
            margin={{ top: 20, right: 30, left: 0, bottom: 60 }}
            layout="vertical"
          >
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" tick={{ fontSize: 12 }} />
            <YAxis dataKey="name" type="category" width={150} tick={{ fontSize: 11 }} />
            <ChartTooltip 
              content={<ChartTooltipContent
                formatter={(value, _name, item) => (
                  <>
                    <div
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: item.color || item.payload?.fill }}
                    />
                    <div className="flex flex-1 justify-between items-center leading-none gap-4">
                      <span className="text-muted-foreground">Ingresos</span>
                      <span className="text-foreground font-mono font-medium tabular-nums">
                        {currencyFormatter(value as number)}
                      </span>
                    </div>
                  </>
                )}
              />}
            />
            <Bar dataKey="revenue" fill="var(--color-revenue)" />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function RevenueByProductChart({ data, loading }: ChartProps & { data: RevenueChartData[] }) {
  if (loading) return <ChartSkeleton />
  if (!data || data.length === 0) {
    return <EmptyChart title="Ingresos por Producto" />
  }

  const chartConfig = {
    revenue: {
      label: 'Ingresos',
      color: '#f59e0b',
    },
  } satisfies ChartConfig

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base md:text-lg">Top 10 Productos por Ingresos</CardTitle>
      </CardHeader>
      <CardContent>
        <ChartContainer config={chartConfig} className="w-full h-72 sm:h-80">
          <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis 
              dataKey="name" 
              angle={-45}
              textAnchor="end"
              height={100}
              tick={{ fontSize: 11 }}
            />
            <YAxis tick={{ fontSize: 12 }} />
            <ChartTooltip 
              content={<ChartTooltipContent
                formatter={(value, _name, item) => (
                  <>
                    <div
                      className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                      style={{ backgroundColor: item.color || item.payload?.fill }}
                    />
                    <div className="flex flex-1 justify-between items-center leading-none gap-4">
                      <span className="text-muted-foreground">Ingresos</span>
                      <span className="text-foreground font-mono font-medium tabular-nums">
                        {currencyFormatter(value as number)}
                      </span>
                    </div>
                  </>
                )}
              />}
            />
            <Bar dataKey="revenue" fill="var(--color-revenue)" />
          </BarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function RevenueOverTimeChart({ data, loading }: ChartProps & { data: TimeSeriesChartData[] }) {
  const [useLineChart, setUseLineChart] = useState(false)

  if (loading) return <ChartSkeleton />
  if (!data || data.length === 0) {
    return <EmptyChart title="Ingresos en el Tiempo" />
  }

  const chartConfig = {
    efectivo: {
      label: 'Efectivo',
      color: '#10b981',
    },
    transferencia: {
      label: 'Transferencia',
      color: '#3b82f6',
    },
  } satisfies ChartConfig

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0">
        <CardTitle className="text-base md:text-lg">Ingresos en el Tiempo</CardTitle>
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
            <LineChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <ChartTooltip
                content={<ChartTooltipContent
                  formatter={(value, name, item) => {
                    const color = item.color || item.payload?.fill
                    const label = name === 'efectivo' || name === 'Efectivo' ? 'Efectivo' : 'Transferencia'
                    return (
                      <>
                        <div
                          className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: color }}
                        />
                        <div className="flex flex-1 justify-between items-center leading-none gap-4">
                          <span className="text-muted-foreground">{label}</span>
                          <span className="text-foreground font-mono font-medium tabular-nums">
                            {currencyFormatter(value as number)}
                          </span>
                        </div>
                      </>
                    )
                  }}
                />}
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Line
                type="monotone"
                dataKey="efectivo"
                stroke="var(--color-efectivo)"
                strokeWidth={2}
                dot={{ fill: 'var(--color-efectivo)', r: 4 }}
                activeDot={{ r: 6 }}
                name="Efectivo"
              />
              <Line
                type="monotone"
                dataKey="transferencia"
                stroke="var(--color-transferencia)"
                strokeWidth={2}
                dot={{ fill: 'var(--color-transferencia)', r: 4 }}
                activeDot={{ r: 6 }}
                name="Transferencia"
              />
            </LineChart>
          ) : (
            <BarChart data={data} margin={{ top: 20, right: 30, left: 0, bottom: 60 }}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <ChartTooltip
                content={<ChartTooltipContent
                  formatter={(value, name, item) => {
                    const color = item.color || item.payload?.fill
                    const label = name === 'efectivo' || name === 'Efectivo' ? 'Efectivo' : 'Transferencia'
                    return (
                      <>
                        <div
                          className="h-2.5 w-2.5 shrink-0 rounded-[2px]"
                          style={{ backgroundColor: color }}
                        />
                        <div className="flex flex-1 justify-between items-center leading-none gap-4">
                          <span className="text-muted-foreground">{label}</span>
                          <span className="text-foreground font-mono font-medium tabular-nums">
                            {currencyFormatter(value as number)}
                          </span>
                        </div>
                      </>
                    )
                  }}
                />}
              />
              <ChartLegend content={<ChartLegendContent />} />
              <Bar
                dataKey="efectivo"
                stackId="revenue"
                fill="var(--color-efectivo)"
                name="Efectivo"
              />
              <Bar
                dataKey="transferencia"
                stackId="revenue"
                fill="var(--color-transferencia)"
                name="Transferencia"
              />
            </BarChart>
          )}
        </ChartContainer>
      </CardContent>
    </Card>
  )
}

export function OrdersByStatusChart({ data, loading }: ChartProps & { data: StatusChartData[] }) {
  if (loading) return <ChartSkeleton />
  
  const filteredData = data.filter(item => item.count > 0)
  if (filteredData.length === 0) {
    return <EmptyChart title="Órdenes por Estado" />
  }

  const statusLabels: Record<string, string> = {
    pending: 'Pendiente',
    confirmed: 'Confirmado',
    preparing: 'En Preparación',
    ready: 'Listo',
    delivered: 'En camino',
    completed: 'Completado',
    cancelled: 'Cancelado',
  }

  const displayData = filteredData.map(item => ({
    name: statusLabels[item.status] || item.status,
    value: item.count,
  }))

  const chartConfig = displayData.reduce((acc, item, index) => {
    acc[item.name] = {
      label: item.name,
      color: COLORS[index % COLORS.length],
    }
    return acc
  }, {} as ChartConfig)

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
              {displayData.map((_, index) => (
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

function ChartSkeleton() {
  return (
    <Card>
      <CardHeader>
        <div className="h-6 bg-gray-200 rounded w-1/3 animate-pulse" />
      </CardHeader>
      <CardContent>
        <div className="h-80 bg-gray-100 rounded animate-pulse" />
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
        <div className="h-80 flex items-center justify-center text-muted-foreground">
          <p>No hay datos disponibles para mostrar</p>
        </div>
      </CardContent>
    </Card>
  )
}
