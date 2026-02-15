'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Loader2, Send } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import type { NotificationSettings } from '@/types/database'

interface NotificationSettingsFormProps {
  businessId: string
  userId: string
  initialSettings: NotificationSettings | null
  features: {
    feature_telegram_notifications: boolean
    feature_google_chat_notifications: boolean
    feature_email_notifications: boolean
  }
}

export function NotificationSettingsForm({
  businessId,
  userId,
  initialSettings,
  features,
}: NotificationSettingsFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [isTesting, setIsTesting] = useState<string | null>(null)
  const router = useRouter()
  const supabase = createClient()

  const { register, handleSubmit, watch, setValue } = useForm({
    defaultValues: {
      telegram_enabled: initialSettings?.telegram_enabled || false,
      telegram_bot_token: initialSettings?.telegram_bot_token || '',
      telegram_chat_id: initialSettings?.telegram_chat_id || '',
      google_chat_enabled: initialSettings?.google_chat_enabled || false,
      google_chat_webhook_url: initialSettings?.google_chat_webhook_url || '',
      email_enabled: initialSettings?.email_enabled || false,
    },
  })

  // Determine which tab to show by default
  const defaultTab = features.feature_telegram_notifications 
    ? 'telegram' 
    : features.feature_google_chat_notifications 
      ? 'gchat' 
      : ''

  if (!defaultTab) {
    return (
        <div className="p-8 text-center border rounded-lg bg-muted/20">
            <h2 className="text-xl font-semibold mb-2">No hay canales de notificación disponibles</h2>
            <p className="text-muted-foreground">
                Tu plan actual no incluye notificaciones por Telegram o Google Chat.
            </p>
        </div>
    )
  }


  const onSubmit = async (data: any) => {
    setIsLoading(true)

    try {
      // Intentar actualizar configuración específica del negocio
      const { data: updated, error: updateError } = await supabase
        .from('notification_settings')
        .update(data)
        .eq('business_id', businessId)
        .select()

      if (updateError) throw updateError

      // Si no existe configuración por negocio, crearla (inserción)
      if (!updated || (Array.isArray(updated) && updated.length === 0)) {
        const { error: insertError } = await supabase
          .from('notification_settings')
          .insert({ ...data, business_id: businessId, tenant_id: userId })

        if (insertError) throw insertError
      }

      toast.success('Configuración guardada')
      router.refresh()
    } catch (error) {
      toast.error('Error al guardar configuración')
    } finally {
      setIsLoading(false)
    }
  }

  const testNotification = async (type: 'telegram' | 'gchat' | 'email') => {
    setIsTesting(type)

    try {
      const response = await fetch('/api/notifications/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, businessId }),
      })

      const result = await response.json()

      if (result.success) {
        toast.success('Notificación de prueba enviada')
      } else {
        toast.error(result.error || 'Error al enviar notificación de prueba')
      }
    } catch (error) {
      toast.error('Error al enviar notificación de prueba')
    } finally {
      setIsTesting(null)
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)}>
      <Tabs defaultValue={defaultTab} className="w-full">
        <TabsList className="grid w-full grid-cols-2">
          <TabsTrigger value="telegram" disabled={!features.feature_telegram_notifications}>Telegram</TabsTrigger>
          <TabsTrigger value="gchat" disabled={!features.feature_google_chat_notifications}>Google Chat</TabsTrigger>
        </TabsList>

        {features.feature_telegram_notifications && (
          <TabsContent value="telegram" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Configuración de Telegram</CardTitle>
                  <CardDescription>
                    Recibe notificaciones instantáneas en Telegram
                  </CardDescription>
                </div>
                <Switch
                  checked={watch('telegram_enabled')}
                  onCheckedChange={(checked: boolean) => setValue('telegram_enabled', checked)}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="telegram_bot_token">Bot Token</Label>
                <Input
                  id="telegram_bot_token"
                  type="text"
                  placeholder="1234567890:ABCdefGHIjklMNOpqrsTUVwxyz"
                  {...register('telegram_bot_token')}
                  autoComplete="off"
                />
                <p className="text-xs text-muted-foreground">
                  Obtén el token de @BotFather en Telegram
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="telegram_chat_id">Chat ID</Label>
                <Input
                  id="telegram_chat_id"
                  type="text"
                  placeholder="-1001234567890"
                  {...register('telegram_chat_id')}
                  autoComplete="off"
                />
                <p className="text-xs text-muted-foreground">
                  ID del chat donde se enviarán las notificaciones
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => testNotification('telegram')}
                disabled={!watch('telegram_enabled') || isTesting === 'telegram'}
              >
                {isTesting === 'telegram' ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Enviar Prueba
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
        )}

        {features.feature_google_chat_notifications && (
          <TabsContent value="gchat" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Configuración de Google Chat</CardTitle>
                  <CardDescription>
                    Notificaciones en espacios de Google Chat
                  </CardDescription>
                </div>
                <Switch
                  checked={watch('google_chat_enabled')}
                  onCheckedChange={(checked: boolean) => setValue('google_chat_enabled', checked)}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="google_chat_webhook_url">Webhook URL</Label>
                <Input
                  id="google_chat_webhook_url"
                  type="url"
                  placeholder="https://chat.googleapis.com/v1/spaces/..."
                  {...register('google_chat_webhook_url')}
                  autoComplete="off"
                />
                <p className="text-xs text-muted-foreground">
                  URL del webhook del espacio de Google Chat
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => testNotification('gchat')}
                disabled={!watch('google_chat_enabled') || isTesting === 'gchat'}
              >
                {isTesting === 'gchat' ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enviando...
                  </>
                ) : (
                  <>
                    <Send className="mr-2 h-4 w-4" />
                    Enviar Prueba
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        </TabsContent>
        )}
      </Tabs>

      <div className="flex justify-end gap-4 mt-6">
        <Button type="submit" disabled={isLoading}>
          {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
          Guardar Configuración
        </Button>
      </div>
    </form>
  )
}
