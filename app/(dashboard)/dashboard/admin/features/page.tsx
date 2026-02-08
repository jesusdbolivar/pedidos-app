import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { Badge } from '@/components/ui/badge'

export default async function FeaturesPage() {
  const supabase = await createClient()
  
  // Verificar autenticación y permisos
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect('/login')
  }

  const { data: adminUser } = await supabase
    .from('admin_users')
    .select('is_super_admin')
    .eq('user_id', user.id)
    .single()

  if (!adminUser?.is_super_admin) {
    redirect('/dashboard')
  }

  // Obtener feature flags y estadísticas en paralelo
  const [featureFlagsRes, statsRes] = await Promise.all([
    supabase
      .from('feature_flags')
      .select(`
        *,
        tenants (
          name,
          email
        )
      `)
      .order('created_at', { ascending: false }),
    supabase
      .from('tenant_usage_stats')
      .select('*')
  ])

  const featureFlags = featureFlagsRes.data
  const stats = statsRes.data
  const error = featureFlagsRes.error || statsRes.error

  if (error) {
    console.error('Error loading data:', error)
  }

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Gestión de Funcionalidades</h1>
        <p className="text-muted-foreground mt-2">
          Administra las funcionalidades habilitadas para cada usuario
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Feature Flags por Usuario</CardTitle>
          <CardDescription>
            Configuración de características disponibles
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuario</TableHead>
                <TableHead>Email</TableHead>
                <TableHead className="text-center">Max Negocios</TableHead>
                <TableHead className="text-center">Max Productos</TableHead>
                <TableHead className="text-center">Max Formularios</TableHead>
                <TableHead className="text-center">Max Pedidos/Mes</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {featureFlags && featureFlags.length > 0 ? (
                featureFlags.map((flag) => {
                  const tenantStats = stats?.find(s => s.tenant_id === flag.tenant_id)
                  
                  return (
                    <TableRow key={flag.tenant_id}>
                      <TableCell className="font-medium">
                        {(flag.tenants as any)?.name || 'N/A'}
                      </TableCell>
                      <TableCell>
                        {(flag.tenants as any)?.email || 'N/A'}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">
                          {tenantStats?.businesses_count || 0} / {flag.max_businesses}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">
                          {tenantStats?.products_count || 0} / {flag.max_products_per_business}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">
                          {tenantStats?.forms_count || 0} / {flag.max_forms_per_business}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="secondary">
                          {tenantStats?.orders_month_count || 0} / {flag.max_orders_per_month ?? 500}
                        </Badge>
                      </TableCell>
                    </TableRow>
                  )
                })
              ) : (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-muted-foreground">
                    No hay configuraciones de funcionalidades
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Valores por Defecto</CardTitle>
          <CardDescription>
            Configuración aplicada a nuevos usuarios
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="border rounded-lg p-4">
              <div className="text-sm text-muted-foreground">Negocios</div>
              <div className="text-2xl font-bold">3</div>
            </div>
            <div className="border rounded-lg p-4">
              <div className="text-sm text-muted-foreground">Productos</div>
              <div className="text-2xl font-bold">100</div>
            </div>
            <div className="border rounded-lg p-4">
              <div className="text-sm text-muted-foreground">Formularios</div>
              <div className="text-2xl font-bold">10</div>
            </div>
            <div className="border rounded-lg p-4">
              <div className="text-sm text-muted-foreground">Pedidos/Mes</div>
              <div className="text-2xl font-bold">500</div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
