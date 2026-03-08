import { createClient } from '@/lib/supabase/server'
import { createAuthAdminClient } from '@/lib/supabase/admin'
import { redirect } from 'next/navigation'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { DefaultSettingsForm } from '@/components/admin/default-settings-form'
import { FeaturesTable } from '@/components/admin/features-table'
import DonationSettings from '@/components/admin/donation-settings'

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

  // Obtener feature flags, estadísticas y configuración por defecto en paralelo
  const [featureFlagsRes, statsRes, systemSettingsRes, allowedDomainsRes] = await Promise.all([
    supabase
      .from('feature_flags')
      .select(`
        *,
        tenants!inner (
          name,
          email,
          deleted_at
        )
      `)
      .is('tenants.deleted_at', null)
      .order('created_at', { ascending: false }),
    supabase
      .from('tenant_usage_stats')
      .select('*'),
    supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'default_feature_flags')
      .single(),
    supabase
      .from('system_settings')
      .select('value')
      .eq('key', 'allowed_image_domains')
      .single()
  ])

  // Obtener emails de auth (source of truth)
  const authAdmin = await createAuthAdminClient()
  const { data: authData } = await authAdmin.auth.admin.listUsers({ perPage: 1000 })
  const authEmailsMap: Record<string, string> = {}
  if (authData?.users) {
    for (const u of authData.users) {
      if (u.email) authEmailsMap[u.id] = u.email
    }
  }

  const featureFlags = featureFlagsRes.data
  const stats = statsRes.data
  const defaultSettings = systemSettingsRes.data?.value || {
    max_businesses: 3,
    max_products_per_business: 100,
    max_forms_per_business: 10,
    max_orders_per_month: 500,
    additional_orders: 0,
    max_product_images: 3,
    feature_realtime_enabled: false,
    feature_email_notifications: true,
    feature_telegram_notifications: true,
    feature_google_chat_notifications: true,
    feature_wholesale_forms: true,
    feature_custom_form_builder: true,
    feature_multiple_businesses: true,
  }

  // Procesar dominios permitidos
  let allowedImageDomains: string[] = ['https://image2url.com']
  const domainsData = allowedDomainsRes.data?.value
  if (domainsData) {
    if (Array.isArray(domainsData)) {
      allowedImageDomains = domainsData
    } else if (typeof domainsData === 'string') {
      try {
        allowedImageDomains = JSON.parse(domainsData)
      } catch {
        allowedImageDomains = ['https://image2url.com']
      }
    }
  }
  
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
          <FeaturesTable featureFlags={featureFlags || []} stats={stats} authEmailsMap={authEmailsMap} />
        </CardContent>
      </Card>

      <div className='mt-6'>
        <DefaultSettingsForm initialSettings={defaultSettings} initialImageDomains={allowedImageDomains} />
      </div>

      <div className='mt-6'>
        <DonationSettings />
      </div>
    </div>
  )
}
