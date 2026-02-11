import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { AdminTenantsList } from '@/components/admin/admin-tenants-list'
import { Trash2 } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function TenantsPage() {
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

  // Obtener todos los tenants activos (no eliminados)
  const { data: tenants, error } = await supabase
    .from('tenants')
    .select(`
        *,
        feature_flags (
          max_businesses,
          max_products_per_business,
          max_forms_per_business,
          max_orders_per_month,
          feature_custom_form_builder,
          feature_email_notifications,
          feature_telegram_notifications,
          feature_google_chat_notifications
        )
      `)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error loading tenants:', JSON.stringify(error, null, 2))
  }

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8 flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">Gestión de Usuarios</h1>
          <p className="text-muted-foreground mt-2">
            Administra todos los usuarios y tenants del sistema
          </p>
        </div>
        <Button variant="outline" asChild>
          <Link href="/dashboard/admin/deleted-tenants">
            <Trash2 className="h-4 w-4 mr-2" />
            Ver Eliminados
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Usuarios Registrados</CardTitle>
          <CardDescription>
            Total de usuarios: {tenants?.length || 0}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <AdminTenantsList tenants={tenants || []} />
        </CardContent>
      </Card>
    </div>
  )
}
