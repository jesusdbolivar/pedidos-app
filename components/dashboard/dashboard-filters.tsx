'use client'

import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Input } from '@/components/ui/input'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { Label } from '@/components/ui/label'
import { X, Filter, RotateCcw } from 'lucide-react'
import { useState, useCallback, useEffect } from 'react'
import type { Business } from '@/types/database'
import { formatDateInput, parseDateInputBogota } from '@/lib/fecha'

interface DashboardFiltersProps {
  businesses: Business[]
  onFiltersChange: (filters: DashboardFilters) => void
}

export interface DashboardFilters {
  businessId: string | null
  statuses: string[]
  paymentMethods: string[]
  fromDate: string | null
  toDate: string | null
}

const ORDER_STATUSES = [
  { value: 'pending', label: 'Pendiente' },
  { value: 'confirmed', label: 'Confirmado' },
  { value: 'preparing', label: 'En Preparación' },
  { value: 'ready', label: 'Listo' },
  { value: 'delivered', label: 'En camino' },
  { value: 'completed', label: 'Completado' },
  { value: 'cancelled', label: 'Cancelado' },
]

const PAYMENT_METHODS = [
  { value: 'Efectivo', label: 'Efectivo' },
  { value: 'Transferencia', label: 'Transferencia' },
]

export function DashboardFilters({ businesses, onFiltersChange }: DashboardFiltersProps) {
  // always start with today's date (Bogotá) to avoid loading all orders
  const todayStr = formatDateInput(new Date())

  const [filters, setFilters] = useState<DashboardFilters>({
    businessId: null,
    statuses: [],
    paymentMethods: [],
    fromDate: todayStr,
    toDate: null,
  })

  // keep track of which quick range (if any) is selected
  const [quickRange, setQuickRange] = useState<string | null>('none')

  const QUICK_RANGES: { value: string; label: string }[] = [
    { value: 'current_month', label: 'Mes actual' },
    { value: 'last_month', label: 'Mes pasado' },
    { value: 'last_7_days', label: 'Últimos 7 días' },
    { value: 'last_30_days', label: 'Últimos 30 días' },
    { value: 'last_90_days', label: 'Últimos 90 días' },
    { value: 'year_to_date', label: 'En lo que va del año' },
  ]

  // format a Date as YYYY-MM-DD in Bogotá timezone
  const formatDate = (d: Date) => formatDateInput(d)

  // helper that returns a Date object corresponding to the current
  // time in Bogotá, parsed back into a JS Date so that arithmetic uses the
  // correct day regardless of the user's local timezone.
  const getBogotaNow = () => new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Bogota' }))

  const computeQuickRange = (range: string) => {
    const today = getBogotaNow()
    let from: Date
    let to: Date = today

    switch (range) {
      case 'current_month':
        from = new Date(today.getFullYear(), today.getMonth(), 1)
        break
      case 'last_month': {
        const m = new Date(today.getFullYear(), today.getMonth() - 1, 1)
        from = m
        to = new Date(m.getFullYear(), m.getMonth() + 1, 0)
        break
      }
      case 'last_7_days':
        from = new Date(today)
        from.setDate(from.getDate() - 6)
        break
      case 'last_30_days':
        from = new Date(today)
        from.setDate(from.getDate() - 29)
        break
      case 'last_90_days':
        from = new Date(today)
        from.setDate(from.getDate() - 89)
        break
      case 'year_to_date':
        from = new Date(today.getFullYear(), 0, 1)
        break
      default:
        from = new Date(today)
    }

    return { from: formatDate(from), to: formatDate(to) }
  }

  const handleFilterChange = useCallback(
    (newFilters: Partial<DashboardFilters>) => {
      const updated = { ...filters, ...newFilters }
      setFilters(updated)
      onFiltersChange(updated)
    },
    [filters, onFiltersChange]
  )

  const handleBusinessChange = (value: string) => {
    handleFilterChange({
      businessId: value === 'all' ? null : value,
    })
  }

  const handleStatusToggle = (status: string) => {
    const newStatuses = filters.statuses.includes(status)
      ? filters.statuses.filter((s) => s !== status)
      : [...filters.statuses, status]
    handleFilterChange({ statuses: newStatuses })
  }

  const handlePaymentMethodToggle = (method: string) => {
    const newMethods = filters.paymentMethods.includes(method)
      ? filters.paymentMethods.filter((m) => m !== method)
      : [...filters.paymentMethods, method]
    handleFilterChange({ paymentMethods: newMethods })
  }

  const handleDateChange = (field: 'fromDate' | 'toDate', value: string) => {
    // if user manually edits date, clear quick range
    setQuickRange('none')

    // keep fromDate set to today if user clears it
    if (field === 'fromDate' && !value) {
      handleFilterChange({ fromDate: todayStr })
    } else {
      handleFilterChange({ [field]: value || null })
    }
  }

  const handleReset = () => {
    const resetFilters: DashboardFilters = {
      businessId: null,
      statuses: [],
      paymentMethods: [],
      fromDate: todayStr,
      toDate: null,
    }
    setFilters(resetFilters)
    onFiltersChange(resetFilters)
  }

  // when component mounts, send the default filters so parent can fetch
  // (prevents loading all records on first render)
  useEffect(() => {
    onFiltersChange(filters)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const hasActiveFilters =
    filters.businessId ||
    filters.statuses.length > 0 ||
    filters.paymentMethods.length > 0 ||
    // fromDate is always set (today) so treat only others as active
    filters.toDate

  return (
    <Card className="mb-6" suppressHydrationWarning>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Filter className="h-5 w-5" />
            <CardTitle className="text-lg">Filtros</CardTitle>
          </div>
          {hasActiveFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={handleReset}
              className="gap-2"
            >
              <RotateCcw className="h-4 w-4" />
              Reiniciar
            </Button>
          )}
        </div>
      </CardHeader>
      <CardContent>
        <div className="grid gap-2 md:grid-cols-6 grid-cols-1 sm:grid-cols-2">
          {/* Business Filter */}
          <div className="space-y-2">
            <Label htmlFor="business-select">Negocio</Label>
            <Select value={filters.businessId || 'all'} onValueChange={handleBusinessChange}>
              <SelectTrigger id="business-select">
                <SelectValue placeholder="Todos los negocios" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todos los negocios</SelectItem>
                {businesses.map((business) => (
                  <SelectItem key={business.id} value={business.id}>
                    {business.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          
          {/* Quick Range Selector */}
          <div className="space-y-2">
            <Label htmlFor="quick-range">Rango rápido</Label>
            <Select
              value={quickRange ?? 'none'}
              onValueChange={(val) => {
                if (val === 'none') {
                  setQuickRange('none')
                  // reset both dates: fromDate vuelve al día actual y se borra toDate
                  handleFilterChange({ fromDate: todayStr, toDate: null })
                  return
                }
                setQuickRange(val)
                const { from, to } = computeQuickRange(val)
                handleFilterChange({ fromDate: from, toDate: to })
              }}
            >
              <SelectTrigger id="quick-range">
                <SelectValue placeholder="Seleccionar rango" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">Ninguno</SelectItem>
                {QUICK_RANGES.map((r) => (
                  <SelectItem key={r.value} value={r.value}>
                    {r.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {/* Date From Filter */}
          <div className="space-y-2">
            <Label htmlFor="from-date">Desde</Label>
            <Input
              id="from-date"
              type="date"
              value={filters.fromDate || ''}
              onChange={(e) => handleDateChange('fromDate', e.target.value)}
            />
          </div>

          {/* Date To Filter */}
          <div className="space-y-2">
            <Label htmlFor="to-date">Hasta</Label>
            <Input
              id="to-date"
              type="date"
              value={filters.toDate || ''}
              onChange={(e) => handleDateChange('toDate', e.target.value)}
            />
          </div>

          {/* Status Filter Popover */}
          <div className="space-y-2" suppressHydrationWarning>
            <Label>Estado de Órdenes</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-between"
                >
                  <span className="truncate">
                    {filters.statuses.length === 0
                      ? 'Seleccionar estados'
                      : `${filters.statuses.length} seleccionado${filters.statuses.length > 1 ? 's' : ''}`}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-4" align="end">
                <div className="space-y-3">
                  <div className="font-medium text-sm">Filtrar por estado</div>
                  {ORDER_STATUSES.map((status) => (
                    <div key={status.value} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`status-${status.value}`}
                        checked={filters.statuses.includes(status.value)}
                        onChange={() => handleStatusToggle(status.value)}
                        className="h-4 w-4 cursor-pointer"
                      />
                      <Label
                        htmlFor={`status-${status.value}`}
                        className="text-sm font-normal cursor-pointer"
                      >
                        {status.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>

          {/* Payment Method Filter Popover */}
          <div className="space-y-2">
            <Label>Forma de Pago</Label>
            <Popover>
              <PopoverTrigger asChild>
                <Button
                  variant="outline"
                  className="w-full justify-between"
                >
                  <span className="truncate">
                    {filters.paymentMethods.length === 0
                      ? 'Todas'
                      : filters.paymentMethods.join(', ')}
                  </span>
                </Button>
              </PopoverTrigger>
              <PopoverContent className="w-56 p-4" align="end">
                <div className="space-y-3">
                  <div className="font-medium text-sm">Filtrar por forma de pago</div>
                  {PAYMENT_METHODS.map((method) => (
                    <div key={method.value} className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id={`payment-${method.value}`}
                        checked={filters.paymentMethods.includes(method.value)}
                        onChange={() => handlePaymentMethodToggle(method.value)}
                        className="h-4 w-4 cursor-pointer"
                      />
                      <Label
                        htmlFor={`payment-${method.value}`}
                        className="text-sm font-normal cursor-pointer"
                      >
                        {method.label}
                      </Label>
                    </div>
                  ))}
                </div>
              </PopoverContent>
            </Popover>
          </div>
        </div>

        {/* Active Filters Display */}
        {hasActiveFilters && (
          <div className="mt-4 flex flex-wrap gap-2">
            {filters.businessId && (
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm">
                <span>
                  {businesses.find((b) => b.id === filters.businessId)?.name}
                </span>
                <button
                  onClick={() => handleFilterChange({ businessId: null })}
                  className="hover:text-foreground/80"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            {filters.fromDate && (
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm">
                <span>Desde: {filters.fromDate}</span>
                <button
                  onClick={() => handleFilterChange({ fromDate: null })}
                  className="hover:text-foreground/80"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            {filters.toDate && (
              <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm">
                <span>Hasta: {filters.toDate}</span>
                <button
                  onClick={() => handleFilterChange({ toDate: null })}
                  className="hover:text-foreground/80"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            )}
            {filters.statuses.map((status) => (
              <div
                key={status}
                className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm"
              >
                <span>
                  {ORDER_STATUSES.find((s) => s.value === status)?.label}
                </span>
                <button
                  onClick={() => handleStatusToggle(status)}
                  className="hover:text-foreground/80"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
            {filters.paymentMethods.map((method) => (
              <div
                key={method}
                className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-sm"
              >
                <span>{method}</span>
                <button
                  onClick={() => handlePaymentMethodToggle(method)}
                  className="hover:text-foreground/80"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  )
}
