// PASO 2 — Navegación operativa de empleado basada en permisos
// Depende de: /workspaces/devcontainers/pedidos-app/app/api/auth/my-permissions/route.ts
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(employee)/employee/businesses/[businessId]/layout.tsx

'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Loader2 } from 'lucide-react'

type EmployeeDashboardNavProps = {
  businessId: string
}

type PermissionResponse = {
  permissions: string[]
}

type NavItem = {
  href: string
  label: string
  codename: string
}

const NAV_ITEMS: NavItem[] = [
  { href: '/employee/businesses/{businessId}', label: 'Resumen', codename: 'business.ver' },
  { href: '/employee/businesses/{businessId}/orders', label: 'Pedidos', codename: 'orders.ver' },
  { href: '/employee/businesses/{businessId}/products', label: 'Productos', codename: 'inventory.ver' },
  { href: '/employee/businesses/{businessId}/inventory', label: 'Inventario', codename: 'inventory.ver' },
  { href: '/employee/businesses/{businessId}/customers', label: 'Clientes', codename: 'business.ver' },
  { href: '/employee/businesses/{businessId}/employees', label: 'Empleados', codename: 'employees.ver' },
  { href: '/employee/businesses/{businessId}/roles', label: 'Roles', codename: 'roles.ver' },
]

export function EmployeeDashboardNav({ businessId }: EmployeeDashboardNavProps) {
  const pathname = usePathname()
  const [loading, setLoading] = useState(true)
  const [permissions, setPermissions] = useState<string[]>([])

  useEffect(() => {
    let mounted = true

    const loadPermissions = async () => {
      try {
        setLoading(true)
        const response = await fetch(`/api/auth/my-permissions?businessId=${businessId}`, {
          method: 'GET',
          cache: 'no-store',
        })

        if (!response.ok) {
          if (mounted) setPermissions([])
          return
        }

        const payload = (await response.json()) as PermissionResponse
        if (mounted) {
          setPermissions(payload.permissions ?? [])
        }
      } finally {
        if (mounted) setLoading(false)
      }
    }

    loadPermissions()

    return () => {
      mounted = false
    }
  }, [businessId])

  const visibleItems = useMemo(() => {
    const permissionSet = new Set(permissions)
    return NAV_ITEMS.filter((item) => permissionSet.has(item.codename)).map((item) => ({
      ...item,
      href: item.href.replace('{businessId}', businessId),
    }))
  }, [businessId, permissions])

  if (loading) {
    return (
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" />
        Cargando permisos...
      </div>
    )
  }

  if (visibleItems.length === 0) {
    return null
  }

  return (
    <div className="flex flex-wrap gap-2">
      {visibleItems.map((item) => {
        const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`)
        return (
          <Button key={item.href} asChild size="sm" variant={isActive ? 'default' : 'outline'}>
            <Link href={item.href}>{item.label}</Link>
          </Button>
        )
      })}
    </div>
  )
}
