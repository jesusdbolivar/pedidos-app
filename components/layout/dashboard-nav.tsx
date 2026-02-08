'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { signOut } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { cn } from '@/lib/utils'
import { useUserRole } from '@/lib/hooks/useUserRole'
import {
  Building2,
  FileText,
  Package,
  ShoppingCart,
  Users,
  Settings,
  LogOut,
  LayoutDashboard,
  Shield,
  UserCog,
  Boxes,
} from 'lucide-react'
import { toast } from 'sonner'

const navItems = [
  {
    title: 'Dashboard',
    href: '/dashboard',
    icon: LayoutDashboard,
  },
  {
    title: 'Negocios',
    href: '/dashboard/businesses',
    icon: Building2,
  },
  {
    title: 'Configuración',
    href: '/dashboard/settings',
    icon: Settings,
  },
]

const adminNavItems = [
  {
    title: 'Gestionar Usuarios',
    href: '/dashboard/admin/tenants',
    icon: UserCog,
  },
  {
    title: 'Gestionar Funcionalidades',
    href: '/dashboard/admin/features',
    icon: Boxes,
  },
]

export function DashboardNav() {
  const pathname = usePathname()
  const router = useRouter()
  const { isSuperAdmin, loading } = useUserRole()
  const supabase = createClient()

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data } = await supabase
          .from('admin_users')
          .select('is_super_admin')
          .eq('user_id', user.id)
          .single()
      }
    }
    checkAdmin()
  }, [supabase])

  const handleLogout = async () => {
    try {
      await signOut()
      toast.success('Sesión cerrada')
      router.push('/login')
      router.refresh()
    } catch (error) {
      toast.error('Error al cerrar sesión')
    }
  }

  // Función para determinar si un link está activo
  const isLinkActive = (href: string) => {
    // Exact match para dashboard home
    if (href === '/dashboard') {
      return pathname === '/dashboard'
    }
    
    // Para otros paths, verificar que empiece con el href
    // pero asegurarse de que no sea solo /dashboard
    return pathname.startsWith(href + '/') || pathname === href
  }

  return (
    <aside className="w-64 border-r bg-white dark:bg-slate-950">
      <div className="flex h-full flex-col">
        <div className="border-b p-6">
          <h2 className="text-2xl font-bold">Pedidos App</h2>
          <p className="text-sm text-muted-foreground">Gestión de Pedidos</p>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {navItems.map((item) => {
            const Icon = item.icon
            const isActive = isLinkActive(item.href)

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                  isActive
                    ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-50'
                    : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
                )}
              >
                <Icon className="h-5 w-5" />
                {item.title}
              </Link>
            )
          })}

          {isSuperAdmin && !loading && (
            <>
              <Separator className="my-4" />
              <div className="space-y-1">
                <div className="px-3 py-2">
                  <h3 className="text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wider">
                    Panel Administrativo
                  </h3>
                </div>
                {adminNavItems.map((item) => {
                  const Icon = item.icon
                  const isActive = isLinkActive(item.href)

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className={cn(
                        'flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                        isActive
                          ? 'bg-red-50 text-red-900 dark:bg-red-900/20 dark:text-red-50'
                          : 'text-slate-600 hover:bg-red-50/50 dark:text-slate-400 dark:hover:bg-red-900/10'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      {item.title}
                    </Link>
                  )
                })}
              </div>
            </>
          )}
        </nav>

        <div className="border-t p-4">
          <Button
            variant="ghost"
            className="w-full justify-start"
            onClick={handleLogout}
          >
            <LogOut className="mr-2 h-5 w-5" />
            Cerrar Sesión
          </Button>
        </div>
      </div>
    </aside>
  )
}
