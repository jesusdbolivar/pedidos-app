import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { DeletedTenantsList } from '@/components/admin/deleted-tenants-list'

export default async function DeletedTenantsPage() {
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

  // Obtener tenants eliminados con sus feature flags
  const { data: deletedTenants } = await supabase
    .from('tenants')
    .select(`
      id,
      email,
      name,
      status,
      created_at,
      deleted_at,
      feature_flags (
        max_businesses,
        max_products_per_business,
        max_forms_per_business,
        max_orders_per_month,
        feature_custom_form_builder,
        feature_email_notifications,
        feature_telegram_notifications,
        feature_google_chat_notifications,
        feature_wholesale_forms,
        feature_multiple_businesses
      )
    `)
    .not('deleted_at', 'is', null)
    .order('deleted_at', { ascending: false })

  return (
    <div className="container mx-auto py-8">
      <div className="mb-8">
        <h1 className="text-3xl font-bold">Usuarios Eliminados</h1>
        <p className="text-muted-foreground mt-2">
          Recupera o elimina permanentemente usuarios que han sido desactivados
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Usuarios Desactivados</CardTitle>
          <CardDescription>
            {deletedTenants?.length || 0} usuario(s) eliminado(s)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <DeletedTenantsList tenants={deletedTenants || []} />
        </CardContent>
      </Card>
    </div>
  )
}
