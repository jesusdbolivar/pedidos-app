// PASO 3 — Página de tenants admin con datos de auth enriquecidos
// Depende de: lib/supabase/server.ts, lib/supabase/admin.ts
// Es importado por: app/(dashboard)/dashboard/admin/layout.tsx (routing)

import { createClient } from '@/lib/supabase/server'
import { createServiceClient, createAuthAdminClient } from '@/lib/supabase/admin'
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
import type { AuthUserInfo } from '@/components/admin/admin-user-actions'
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
          additional_orders,
          feature_custom_form_builder,
          feature_email_notifications,
          feature_telegram_notifications,
          feature_google_chat_notifications,
          feature_wholesale_forms,
          feature_realtime_enabled,
          feature_multiple_businesses
        )
      `)
    .is('deleted_at', null)
    .order('created_at', { ascending: false })

  if (error) {
    console.error('Error loading tenants:', JSON.stringify(error, null, 2))
  }

  // Obtener datos de auth y admins via service role
  const authAdmin = await createAuthAdminClient()
  const { data: authData } = await authAdmin.auth.admin.listUsers({ perPage: 1000 })
  const authUsersMap: Record<string, AuthUserInfo> = {}
  if (authData?.users) {
    for (const u of authData.users) {
      authUsersMap[u.id] = {
        email: u.email ?? null,
        email_confirmed_at: u.email_confirmed_at ?? null,
        last_sign_in_at: u.last_sign_in_at ?? null,
        banned_until: (u as any).banned_until ?? null,
        providers: u.app_metadata?.providers ?? [],
      }
    }
  }

  // Obtener lista de admin user IDs (bypass RLS para ver todos)
  const dbAdmin = createServiceClient()
  const { data: admins } = await dbAdmin
    .from('admin_users')
    .select('user_id')

  const adminUserIds = admins?.map(a => a.user_id) ?? []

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
          <AdminTenantsList
            tenants={tenants || []}
            authUsersMap={authUsersMap}
            adminUserIds={adminUserIds}
          />
        </CardContent>
      </Card>
    </div>
  )
}
