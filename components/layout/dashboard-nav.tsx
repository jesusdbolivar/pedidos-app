// PASO 1 — Sidebar desplegable en desktop
// Depende de: /workspaces/devcontainers/pedidos-app/app/(dashboard)/layout.tsx
// Es importado por: /workspaces/devcontainers/pedidos-app/app/(dashboard)/layout.tsx
'use client'

import { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { usePathname, useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import { signOut } from '@/lib/auth'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible'
import { cn } from '@/lib/utils'
import { useUserRole } from '@/lib/hooks/useUserRole'
import {
  Building2,
  Settings,
  LogOut,
  LayoutDashboard,
  UserCog,
  ShieldCheck,
  Boxes,
  ChevronDown,
  ChevronRight,
  RefreshCw,
  Menu,
  X,
} from 'lucide-react'
import { toast } from 'sonner'
import type { Business } from '@/types/database'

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
  const [businesses, setBusinesses] = useState<Business[]>([])
  const [isBusinessesOpen, setIsBusinessesOpen] = useState(false)
  const [loadingBusinesses, setLoadingBusinesses] = useState(true)
  const [isMobile, setIsMobile] = useState(() => {
    if (typeof window === 'undefined') return false
    return window.innerWidth < 768
  })
  const [isSidebarOpen, setIsSidebarOpen] = useState(() => {
    if (typeof window === 'undefined') return true
    return window.innerWidth >= 768
  })

  const loadBusinesses = useCallback(async () => {
    setLoadingBusinesses(true)
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      setLoadingBusinesses(false)
      return
    }
    
    let query = supabase
      .from('businesses')
      .select('id, name')
      .is('deleted_at', null)
      .order('name')
    
    // Filtrar siempre por tenant_id del usuario (incluso superadmins)
    query = query.eq('tenant_id', user.id)
    
    const { data } = await query
    
    if (data) {
      setBusinesses(data as Business[])
    }
    setLoadingBusinesses(false)
  }, [supabase])

  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 768)
    }

    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  useEffect(() => {
    // Al pasar a desktop, mantener menú visible inicialmente.
    if (!isMobile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsSidebarOpen(true)
    }
  }, [isMobile])

  useEffect(() => {
    // Cerrar sidebar al cambiar de ruta en móvil
    if (isMobile) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsSidebarOpen(false)
    }
  }, [pathname, isMobile])

  useEffect(() => {
    if (!loading) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      loadBusinesses()
    }
  }, [isSuperAdmin, loading, loadBusinesses])

  // Escuchar cambios globales en negocios (creación/actualización) para recargar sidebar
  useEffect(() => {
    const handler = () => loadBusinesses()
    window.addEventListener('businesses:changed', handler as any)
    return () => window.removeEventListener('businesses:changed', handler as any)
  }, [loadBusinesses])

  // Auto-expandir negocios si estamos en una ruta de negocio
  useEffect(() => {
    if (pathname.startsWith('/dashboard/businesses/') && pathname !== '/dashboard/businesses') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setIsBusinessesOpen(true)
    }
  }, [pathname])

  const handleLogout = async () => {
    try {
      await signOut()
      toast.success('Sesión cerrada')
      router.push('/login')
      router.refresh()
    } catch (_error) {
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

  const isCollapsedDesktop = !isMobile && !isSidebarOpen

  return (
    <>
      {/* External toggle only for opening when sidebar is closed */}
      {isMobile && !isSidebarOpen && (
        <div className="fixed top-4 left-4 z-40">
          <Button
            variant="outline"
            size="icon"
            onClick={() => setIsSidebarOpen(true)}
            className="bg-white dark:bg-slate-950"
          >
            <Menu className="h-5 w-5" />
          </Button>
        </div>
      )}

      {/* Mobile Overlay */}
      {isSidebarOpen && isMobile && (
        <div
          className="fixed inset-0 bg-black/50 z-30 md:hidden"
          onClick={() => setIsSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          'fixed md:relative top-0 left-0 z-40 h-screen border-r bg-white dark:bg-slate-950 transition-[transform,width] duration-300',
          isMobile ? 'w-64' : 'md:w-64',
          isMobile
            ? (isSidebarOpen ? 'translate-x-0' : '-translate-x-full')
            : (isSidebarOpen
              ? 'md:w-64 md:translate-x-0'
              : 'md:w-20 md:translate-x-0')
        )}
      >
        <div className="flex h-full flex-col">
          <div className={cn('border-b flex items-start justify-between gap-3', isCollapsedDesktop ? 'p-3' : 'p-6')}>
            <div className={cn(isCollapsedDesktop && 'hidden')}>
              <h2 className="text-2xl font-bold">Oasis</h2>
              <p className="text-sm text-muted-foreground">Gestión de Pedidos</p>
            </div>
            <Button
              variant="outline"
              size="icon"
              onClick={() => setIsSidebarOpen(!isSidebarOpen)}
              className="h-8 w-8 shrink-0 rounded-full border-slate-200/80 bg-white/90 text-slate-500 shadow-sm backdrop-blur transition-all hover:bg-slate-100 hover:text-slate-700 dark:border-slate-700 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
              aria-label={isSidebarOpen ? 'Cerrar menú' : 'Abrir menú'}
            >
              {isSidebarOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            </Button>
          </div>

          <nav className={cn('flex-1 space-y-1 overflow-y-auto', isCollapsedDesktop ? 'p-2' : 'p-4')}>
          {/* Dashboard Link */}
          <Link
            href="/dashboard"
            title={isCollapsedDesktop ? 'Dashboard' : undefined}
            className={cn(
              'flex items-center rounded-lg px-3 py-2 text-sm transition-colors',
              isCollapsedDesktop ? 'justify-center' : 'gap-3',
              isLinkActive('/dashboard')
                ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-50'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
            )}
          >
            <LayoutDashboard className="h-5 w-5" />
            {!isCollapsedDesktop && 'Dashboard'}
          </Link>

          {/* Businesses Collapsible */}
          {isCollapsedDesktop ? (
            <Link
              href="/dashboard/businesses"
              title="Negocios"
              className={cn(
                'flex items-center justify-center rounded-lg px-3 py-2 text-sm transition-colors',
                pathname.startsWith('/dashboard/businesses')
                  ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-50'
                  : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
              )}
            >
              <Building2 className="h-5 w-5" />
            </Link>
          ) : (
            <Collapsible
              open={isBusinessesOpen}
              onOpenChange={setIsBusinessesOpen}
            >
              <CollapsibleTrigger asChild suppressHydrationWarning>
                <Button
                  variant="ghost"
                  className={cn(
                    'w-full justify-between px-3 py-2 h-auto font-normal',
                    pathname.startsWith('/dashboard/businesses') &&
                    'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-50'
                  )}
                  suppressHydrationWarning
                >
                  <div className="flex items-center gap-3">
                    <Building2 className="h-5 w-5" />
                    <span className="text-sm">Negocios</span>
                  </div>
                  {isBusinessesOpen ? (
                    <ChevronDown className="h-4 w-4" />
                  ) : (
                    <ChevronRight className="h-4 w-4" />
                  )}
                </Button>
              </CollapsibleTrigger>

              <CollapsibleContent className="ml-6 space-y-1 mt-1" suppressHydrationWarning>
                <Link href="/dashboard/businesses">
                  <Button
                    variant="ghost"
                    size="sm"
                    className={cn(
                      'w-full justify-start text-sm',
                      pathname === '/dashboard/businesses' && 'bg-slate-100/50 dark:bg-slate-800/50'
                    )}
                  >
                    Ver todos
                  </Button>
                </Link>

                {loadingBusinesses ? (
                  <div className="px-3 py-2 text-xs text-muted-foreground">
                    Cargando...
                  </div>
                ) : businesses.length > 0 ? (
                  <>
                    <div className="flex items-center justify-between px-2 py-1">
                      <span className="text-xs text-muted-foreground">Mis Negocios</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-5 w-5"
                        onClick={(e) => {
                          e.stopPropagation()
                          loadBusinesses()
                        }}
                      >
                        <RefreshCw className="h-3 w-3" />
                      </Button>
                    </div>
                    {businesses.map((business) => (
                      <Link
                        key={business.id}
                        href={`/dashboard/businesses/${business.id}`}
                      >
                        <Button
                          variant="ghost"
                          size="sm"
                          className={cn(
                            'w-full justify-start text-sm truncate',
                            pathname.includes(business.id) && 'bg-slate-100/50 dark:bg-slate-800/50'
                          )}
                          title={business.name}
                        >
                          {business.name}
                        </Button>
                      </Link>
                    ))}
                  </>
                ) : (
                  <p className="text-xs text-muted-foreground px-2 py-1">
                    No hay negocios
                  </p>
                )}
              </CollapsibleContent>
            </Collapsible>
          )}

          {/* Settings Link */}
          <Link
            href="/dashboard/settings"
            title={isCollapsedDesktop ? 'Configuración' : undefined}
            className={cn(
              'flex items-center rounded-lg px-3 py-2 text-sm transition-colors',
              isCollapsedDesktop ? 'justify-center' : 'gap-3',
              isLinkActive('/dashboard/settings')
                ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-50'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
            )}
          >
            <Settings className="h-5 w-5" />
            {!isCollapsedDesktop && 'Configuración'}
          </Link>

          <Link
            href="/dashboard/roles"
            title={isCollapsedDesktop ? 'Roles' : undefined}
            className={cn(
              'flex items-center rounded-lg px-3 py-2 text-sm transition-colors',
              isCollapsedDesktop ? 'justify-center' : 'gap-3',
              isLinkActive('/dashboard/roles')
                ? 'bg-slate-100 text-slate-900 dark:bg-slate-800 dark:text-slate-50'
                : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
            )}
          >
            <ShieldCheck className="h-5 w-5" />
            {!isCollapsedDesktop && 'Roles'}
          </Link>

          <Button
            variant="ghost"
            title={isCollapsedDesktop ? 'Cerrar Sesión' : undefined}
            className={cn(
              'flex items-center rounded-lg px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800 w-full',
              isCollapsedDesktop ? 'justify-center' : 'justify-start gap-3'
            )}
            onClick={handleLogout}
          >
            <LogOut className={cn('h-5 w-5', !isCollapsedDesktop && 'mr-2')} />
            {!isCollapsedDesktop && 'Cerrar Sesión'}
          </Button>

          {isSuperAdmin && !loading && (
            <>
              <Separator className="my-4" />
              <div className="space-y-1">
                {!isCollapsedDesktop && (
                  <div className="px-3 py-2">
                    <h3 className="text-xs font-semibold text-red-600 dark:text-red-400 uppercase tracking-wider">
                      Panel Administrativo
                    </h3>
                  </div>
                )}
                {adminNavItems.map((item) => {
                  const Icon = item.icon
                  const isActive = isLinkActive(item.href)

                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      title={isCollapsedDesktop ? item.title : undefined}
                      className={cn(
                        'flex items-center rounded-lg px-3 py-2 text-sm transition-colors',
                        isCollapsedDesktop ? 'justify-center' : 'gap-3',
                        isActive
                          ? 'bg-red-50 text-red-900 dark:bg-red-900/20 dark:text-red-50'
                          : 'text-slate-600 hover:bg-red-50/50 dark:text-slate-400 dark:hover:bg-red-900/10'
                      )}
                    >
                      <Icon className="h-5 w-5" />
                      {!isCollapsedDesktop && item.title}
                    </Link>
                  )
                })}
              </div>
            </>
          )}
        </nav>

        {/* logout button moved into nav below configuration */}
        
      </div>
    </aside>
    </>
  )
}
