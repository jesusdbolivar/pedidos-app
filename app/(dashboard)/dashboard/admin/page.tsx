import { getUser, isAdmin } from '@/lib/auth-server'
import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Users, Building2, FileText, ShoppingCart, TrendingUp } from 'lucide-react'
import { AdminTenantsList } from '@/components/admin/admin-tenants-list'

export default async function AdminPage() {
  const user = await getUser()
  if (!user) redirect('/login')

  const supabase = await createClient()
  const isAdminUser = await isAdmin(user.id)
  if (!isAdminUser) redirect('/dashboard')

  // Obtener estadísticas generales
  const { count: tenantsCount } = await supabase
    .from('tenants')
    .select('*', { count: 'exact', head: true })

  const { count: businessesCount } = await supabase
    .from('businesses')
    .select('*', { count: 'exact', head: true })

  const { count: formsCount } = await supabase
    .from('form_templates')
    .select('*', { count: 'exact', head: true })

  const { count: ordersCount } = await supabase
    .from('orders')
    .select('*', { count: 'exact', head: true })

  const { data: ordersTotal } = await supabase
    .from('orders')
    .select('total_amount')

  const totalRevenue = ordersTotal?.reduce((sum, order) => sum + order.total_amount, 0) || 0

  // Obtener todos los tenants con sus estadísticas
  const { data: tenants } = await supabase
    .from('tenants')
    .select(`
      *,
      feature_flags(*)
    `)
    .order('created_at', { ascending: false })

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Panel de Administración</h1>
        <p className="text-muted-foreground">
          Gestión global de la plataforma
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Tenants</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{tenantsCount || 0}</div>
            <p className="text-xs text-muted-foreground">Total de usuarios</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Negocios</CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{businessesCount || 0}</div>
            <p className="text-xs text-muted-foreground">Total de negocios</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Formularios</CardTitle>
            <FileText className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{formsCount || 0}</div>
            <p className="text-xs text-muted-foreground">Formularios creados</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pedidos</CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">{ordersCount || 0}</div>
            <p className="text-xs text-muted-foreground">Total de pedidos</p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Ingresos</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">${totalRevenue.toFixed(2)}</div>
            <p className="text-xs text-muted-foreground">Volumen total</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Gestión de Tenants</CardTitle>
          <CardDescription>
            Administra los límites y permisos de cada usuario
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AdminTenantsList tenants={tenants || []} />
        </CardContent>
      </Card>
    </div>
  )
}
