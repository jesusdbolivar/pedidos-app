'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { signOut } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'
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
    title: 'Panel Admin',
    href: '/dashboard/admin',
    icon: Shield,
  },
]

export function DashboardNav() {
  const pathname = usePathname()
  const router = useRouter()
  const [isAdminUser, setIsAdminUser] = useState(false)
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
        setIsAdminUser(data?.is_super_admin ?? false)
      }
    }
    checkAdmin()
  }, [])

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

  const allNavItems = isAdminUser ? [...navItems, ...adminNavItems] : navItems

  return (
    <aside className="w-64 border-r bg-white dark:bg-slate-950">
      <div className="flex h-full flex-col">
        <div className="border-b p-6">
          <h2 className="text-2xl font-bold">Pedidos App</h2>
          <p className="text-sm text-muted-foreground">Gestión de Pedidos</p>
        </div>

        <nav className="flex-1 space-y-1 p-4">
          {allNavItems.map((item) => {
            const Icon = item.icon
            const isActive = pathname === item.href || pathname.startsWith(item.href + '/')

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
