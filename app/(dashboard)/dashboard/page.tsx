import { getUser, getTenant } from '@/lib/auth-server'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Building2, Package, ShoppingCart, Users } from 'lucide-react'

export default async function DashboardPage() {
  const user = await getUser()
  const tenant = user ? await getTenant(user.id) : null

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">
          Bienvenido, {tenant?.name || 'Usuario'}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Total Negocios
            </CardTitle>
            <Building2 className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              Crea tu primer negocio
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Productos
            </CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              Total de productos
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Pedidos
            </CardTitle>
            <ShoppingCart className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              Este mes
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">
              Clientes
            </CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">0</div>
            <p className="text-xs text-muted-foreground">
              Total de clientes
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Comenzar</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <h3 className="font-semibold">1. Crea tu primer negocio</h3>
            <p className="text-sm text-muted-foreground">
              Ve a la sección de Negocios y crea tu primer negocio para comenzar a gestionar pedidos.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">2. Agrega productos</h3>
            <p className="text-sm text-muted-foreground">
              Una vez creado el negocio, agrega los productos que vas a ofrecer con sus precios.
            </p>
          </div>
          <div className="space-y-2">
            <h3 className="font-semibold">3. Crea un formulario</h3>
            <p className="text-sm text-muted-foreground">
              Diseña un formulario personalizado para recibir pedidos de tus clientes.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
