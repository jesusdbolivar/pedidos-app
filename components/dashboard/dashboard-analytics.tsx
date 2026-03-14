// PASO 1 — Filtros iniciales de analytics
// Depende de: /workspaces/devcontainers/pedidos-app/components/dashboard/dashboard-filters.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/dashboard/page.tsx
'use client'

import { useEffect, useState, useCallback } from 'react'
import dynamic from 'next/dynamic'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { DashboardFilters, type DashboardFilters as DashboardFiltersType } from '@/components/dashboard/dashboard-filters'
import { formatDateInput, parseDateInputBogota } from '@/lib/fecha'
import { TrendingUp, ShoppingCart, DollarSign, Palette, Motorbike } from 'lucide-react'
import type { Business } from '@/types/database'
import { formatCOP, formatNumber } from '@/lib/format'
import { Button } from '@/components/ui/button'
import type { ChartTheme } from '@/components/dashboard/analytics-charts'

// Lazy load de componentes de gráficos (recharts es ~5.4 MB)
const RevenueByBusinessChart = dynamic(
  () => import('@/components/dashboard/analytics-charts').then(mod => ({ default: mod.RevenueByBusinessChart })),
  { loading: () => <div className="h-[300px] flex items-center justify-center text-sm text-muted-foreground">Cargando gráfico...</div> }
)
const RevenueByFormChart = dynamic(
  () => import('@/components/dashboard/analytics-charts').then(mod => ({ default: mod.RevenueByFormChart })),
  { loading: () => <div className="h-[300px] flex items-center justify-center text-sm text-muted-foreground">Cargando gráfico...</div> }
)
const RevenueByProductChart = dynamic(
  () => import('@/components/dashboard/analytics-charts').then(mod => ({ default: mod.RevenueByProductChart })),
  { loading: () => <div className="h-[300px] flex items-center justify-center text-sm text-muted-foreground">Cargando gráfico...</div> }
)
const RevenueOverTimeChart = dynamic(
  () => import('@/components/dashboard/analytics-charts').then(mod => ({ default: mod.RevenueOverTimeChart })),
  { loading: () => <div className="h-[300px] flex items-center justify-center text-sm text-muted-foreground">Cargando gráfico...</div> }
)
const OrdersByStatusChart = dynamic(
  () => import('@/components/dashboard/analytics-charts').then(mod => ({ default: mod.OrdersByStatusChart })),
  { loading: () => <div className="h-[300px] flex items-center justify-center text-sm text-muted-foreground">Cargando gráfico...</div> }
)

interface AnalyticsData {
  summary: {
    totalRevenue: number
    totalDeliveryRevenue?: number
    totalDeliveryOrders?: number
    totalOrders: number
    totalCustomers: number
    averageOrderValue: number
  }
  revenueByBusiness: any[]
  revenueByForm: any[]
  revenueByProduct: any[]
  ordersByStatus: any[]
  revenueOverTime: any[]
}

interface DashboardAnalyticsProps {
  initialBusinesses: Business[]
}

export function DashboardAnalytics({ initialBusinesses }: DashboardAnalyticsProps) {
  const todayStr = formatDateInput(new Date())

  const [filters, setFilters] = useState<DashboardFiltersType>({
    businessId: null,
    statuses: [],
    paymentMethods: [],
    fromDate: todayStr,
    toDate: null,
  })

  const [data, setData] = useState<AnalyticsData>({
    summary: {
      totalRevenue: 0,
      totalOrders: 0,
      totalCustomers: 0,
      averageOrderValue: 0,
    },
    revenueByBusiness: [],
    revenueByForm: [],
    revenueByProduct: [],
    ordersByStatus: [],
    revenueOverTime: [],
  })

  const [loading, setLoading] = useState(true)
  const [chartTheme, setChartTheme] = useState<ChartTheme>('modern')

  const fetchAnalytics = useCallback(async () => {
    try {
      setLoading(true)
      const params = new URLSearchParams()

      if (filters.businessId) {
        params.append('businessId', filters.businessId)
      }

      filters.statuses.forEach((status) => {
        params.append('statuses', status)
      })

      filters.paymentMethods.forEach((method) => {
        params.append('paymentMethods', method)
      })

      if (filters.fromDate) {
        // convert local YYYY-MM-DD to UTC start-of-day Bogota
        const dt = parseDateInputBogota(filters.fromDate)
        if (dt) params.append('fromDate', dt.toISOString())
      }

      if (filters.toDate) {
        // convert and then extend to end of day
        const dt = parseDateInputBogota(filters.toDate)
        if (dt) {
          const end = new Date(dt.getTime() + 24 * 60 * 60 * 1000 - 1)
          params.append('toDate', end.toISOString())
        }
      }

      const response = await fetch(`/api/dashboard/analytics?${params.toString()}`)
      if (response.ok) {
        const result = await response.json()
        setData(result)
      }
    } catch (_error) {
      console.error('Failed to fetch analytics:', _error)
    } finally {
      setLoading(false)
    }
  }, [filters])

  useEffect(() => {
    fetchAnalytics()
  }, [fetchAnalytics])

  const handleFiltersChange = (newFilters: DashboardFiltersType) => {
    setFilters(newFilters)
  }

  return (
    <div className="space-y-6" suppressHydrationWarning>
      <div>
        <h1 className="text-3xl font-bold">Dashboard Avanzado</h1>
        <p className="text-muted-foreground">
          Análisis detallado de ingresos, órdenes y desempeño
        </p>
      </div>

      {/* Filters */}
      <DashboardFilters
        businesses={initialBusinesses}
        onFiltersChange={handleFiltersChange}
      />

      {/* KPI Cards */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <KPICard
          title="Ingresos Totales"
          value={formatCOP(data.summary.totalRevenue)}
          icon={<DollarSign className="h-4 w-4" />}
          loading={loading}
        />
        <KPICard
          title="Domicilios (monto)"
          value={formatCOP(data.summary.totalDeliveryRevenue || 0)}
          icon={<Motorbike className="h-4 w-4" />}
          loading={loading}
        />
        <KPICard
          title="Total Órdenes"
          value={formatNumber(data.summary.totalOrders)}
          icon={<ShoppingCart className="h-4 w-4" />}
          loading={loading}
        />
        <KPICard
          title="Orden Promedio"
          value={formatCOP(data.summary.averageOrderValue)}
          icon={<TrendingUp className="h-4 w-4" />}
          loading={loading}
        />
      </div>

      {/* Chart Theme Toggle + Charts Grid */}
      <div className="flex items-center justify-end">
        <Button
          variant="outline"
          size="sm"
          onClick={() => setChartTheme(chartTheme === 'modern' ? 'classic' : 'modern')}
          className="gap-2"
        >
          <Palette className="h-4 w-4" />
          {chartTheme === 'modern' ? 'Tema Clásico' : 'Tema Moderno'}
        </Button>
      </div>
      <div className="grid gap-4 sm:gap-6 grid-cols-1 md:grid-cols-2 lg:grid-cols-4" suppressHydrationWarning>
        {/* Revenue Over Time - Full Width */}
        <div className="col-span-1 md:col-span-2 lg:col-span-4">
          <RevenueOverTimeChart
            data={data.revenueOverTime}
            loading={loading}
            theme={chartTheme}
          />
        </div>

        {/* Revenue by Business - 2 cols desktop */}
        <div className="col-span-1 md:col-span-1 lg:col-span-2">
          <RevenueByBusinessChart
            data={data.revenueByBusiness}
            loading={loading}
            theme={chartTheme}
          />
        </div>

        {/* Revenue by Form - 2 cols desktop */}
        <div className="col-span-1 md:col-span-1 lg:col-span-2">
          <RevenueByFormChart
            data={data.revenueByForm}
            loading={loading}
            theme={chartTheme}
          />
        </div>

        {/* Revenue by Product - 2 cols desktop */}
        <div className="col-span-1 md:col-span-1 lg:col-span-2">
          <RevenueByProductChart
            data={data.revenueByProduct}
            loading={loading}
            theme={chartTheme}
          />
        </div>

        {/* Orders by Status - 2 cols desktop */}
        <div className="col-span-1 md:col-span-1 lg:col-span-2">
          <OrdersByStatusChart
            data={data.ordersByStatus}
            loading={loading}
            theme={chartTheme}
          />
        </div>
      </div>

      {/* Data Summary Tables */}
      <div className="grid gap-6 grid-cols-1 md:grid-cols-2" suppressHydrationWarning>
        {/* Revenue Summary by Form */}
        {data.revenueByForm.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Resumen por Formulario</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b">
                    <tr>
                      <th className="text-left py-2 px-2 font-semibold">Formulario</th>
                      <th className="text-right py-2 px-2 font-semibold">Ingresos</th>
                      <th className="text-right py-2 px-2 font-semibold">Órdenes</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.revenueByForm.map((form, index) => (
                      <tr key={index} className="border-b hover:bg-muted/50">
                        <td className="py-2 px-2 truncate">{form.name}</td>
                        <td className="text-right py-2 px-2">{formatCOP(form.revenue)}</td>
                        <td className="text-right py-2 px-2">{form.orders}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Product Summary */}
        {data.revenueByProduct.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Resumen por Producto</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="border-b">
                    <tr>
                      <th className="text-left py-2 px-2 font-semibold">Producto</th>
                      <th className="text-right py-2 px-2 font-semibold">Ingresos</th>
                      <th className="text-right py-2 px-2 font-semibold">Qty</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.revenueByProduct.map((product, index) => (
                      <tr key={index} className="border-b hover:bg-muted/50">
                        <td className="py-2 px-2 truncate">{product.name}</td>
                        <td className="text-right py-2 px-2">{formatCOP(product.revenue)}</td>
                        <td className="text-right py-2 px-2">{product.quantity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  )
}

interface KPICardProps {
  title: string
  value: string | number
  icon: React.ReactNode
  loading?: boolean
}

function KPICard({ title, value, icon, loading }: KPICardProps) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
        <CardTitle className="text-sm font-medium">{title}</CardTitle>
        <div className="text-muted-foreground">{icon}</div>
      </CardHeader>
      <CardContent>
        {loading ? (
          <div className="h-8 bg-gray-200 rounded animate-pulse w-1/2 mb-2" />
        ) : (
          <div className="text-2xl font-bold">{value}</div>
        )}
      </CardContent>
    </Card>
  )
}
