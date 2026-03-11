import { createClient } from '@/lib/supabase/server'
import { notFound, redirect } from 'next/navigation'
import { NotificationSettingsForm } from '@/components/notifications/notification-settings-form'
import { TelegramTokenLink } from '@/components/notifications/TelegramTokenLink'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { ArrowLeft, Youtube } from 'lucide-react'
import Link from 'next/link'
import { Button } from '@/components/ui/button'

interface NotificationsPageProps {
  params: Promise<{
    businessId: string
  }>
}

export default async function NotificationsPage({ params }: NotificationsPageProps) {
  const { businessId } = await params
  const supabase = await createClient()

  // Verificar autenticación y permisos
  const { data: userData } = await supabase.auth.getUser()
  const user = userData.user

  if (!user) {
    redirect('/login')
  }

  // Verificar features
  const { data: features } = await supabase
    .from('feature_flags')
    .select('*')
    .eq('tenant_id', user.id)
    .single()

  // Verificar que el negocio pertenece al usuario
  const { data: business } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', businessId)
    .eq('tenant_id', user.id)
    .single()

  if (!business) notFound()

  // Intentar cargar configuración específica por negocio; fallback a tenant
  let { data: settings } = await supabase
    .from('notification_settings')
    .select('*')
    .eq('business_id', businessId)
    .single()

  if (!settings) {
    const { data: tenantSettings } = await supabase
      .from('notification_settings')
      .select('*')
      .eq('tenant_id', user.id)
      .single()

    // Si no hay settings a nivel tenant, crear defaults a nivel tenant
    if (!tenantSettings) {
      const { data: newSettings } = await supabase
        .from('notification_settings')
        .insert({
          tenant_id: user.id,
          telegram_enabled: false,
          google_chat_enabled: false,
          email_enabled: false,
        })
        .select()
        .single()

      settings = newSettings
    } else {
      settings = tenantSettings
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="sm" asChild>
          <Link href={`/dashboard/businesses/${businessId}`}>
            <ArrowLeft className="h-4 w-4 mr-2" />
            Volver
          </Link>
        </Button>
      </div>

      <div>
        <h1 className="text-3xl font-bold">Notificaciones - {business.name}</h1>
        <p className="text-muted-foreground">
          Configura cómo recibir alertas de nuevos pedidos
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        {features?.feature_telegram_notifications && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
              <CardTitle>Telegram</CardTitle>
              <Link href="https://youtu.be/hPROgD-9QwA?t=3039" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                <Youtube className="h-5 w-5 text-red-600" />
              </Link>
            </div>
              <CardDescription>
                Recibe notificaciones instantáneas en Telegram
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <ol className="list-decimal list-inside space-y-1">
                <li>Crea un bot con @BotFather Ej: pedidos_[nombre_negocio]_<b>bot</b></li>
                <li>Copia el token del bot</li>
                <li>Envía un mensaje al bot</li>
                <li>Busca tu chat_id usando el siguiente enlace:
                  <TelegramTokenLink />
                </li>
              </ol>
            </CardContent>
          </Card>
        )}

        {features?.feature_google_chat_notifications && (
          <Card>
            <CardHeader>
              <div className="flex items-center gap-2">
              <CardTitle>Google Chat</CardTitle>
              <Link href="https://youtu.be/hPROgD-9QwA?t=2351" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                <Youtube className="h-5 w-5 text-red-600" />
              </Link>
            </div>
              <CardDescription>
                Notificaciones en espacios de Google Chat
              </CardDescription>
            </CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              <ol className="list-decimal list-inside space-y-1">
                <li>Abre Google Chat</li>
                <li>Crea un espacio</li>
                <li>Configura webhook</li>
                <li>Copia la URL del webhook</li>
              </ol>
            </CardContent>
          </Card>
        )}
      </div>

      <NotificationSettingsForm
        businessId={businessId}
        userId={user.id}
        initialSettings={settings}
        features={{
            feature_telegram_notifications: features?.feature_telegram_notifications ?? false,
            feature_google_chat_notifications: features?.feature_google_chat_notifications ?? false,
            feature_email_notifications: features?.feature_email_notifications ?? false
        }}
      />
    </div>
  )
}
