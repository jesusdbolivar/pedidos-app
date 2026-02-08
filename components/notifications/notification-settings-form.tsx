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
  initialSettings: NotificationSettings | null
}

export function NotificationSettingsForm({
  businessId,
  initialSettings,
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
      gchat_enabled: initialSettings?.gchat_enabled || false,
      gchat_webhook_url: initialSettings?.gchat_webhook_url || '',
      email_enabled: initialSettings?.email_enabled || false,
      notification_email: initialSettings?.notification_email || '',
    },
  })

  const onSubmit = async (data: any) => {
    setIsLoading(true)

    try {
      const { error } = await supabase
        .from('notification_settings')
        .update(data)
        .eq('business_id', businessId)

      if (error) throw error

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
      // Crear un pedido de prueba
      const testData = {
        businessId,
        orderNumber: 'TEST-001',
        customerName: 'Cliente de Prueba',
        totalAmount: 150.0,
        deliveryDate: new Date().toLocaleDateString('es', {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }),
        products: [
          { name: 'Producto 1', quantity: 2 },
          { name: 'Producto 2', quantity: 1 },
        ],
      }

      let result
      if (type === 'telegram') {
        const { sendTelegramNotification } = await import('@/lib/notifications')
        result = await sendTelegramNotification(testData)
      } else if (type === 'gchat') {
        const { sendGoogleChatNotification } = await import('@/lib/notifications')
        result = await sendGoogleChatNotification(testData)
      } else {
        const { sendEmailNotification } = await import('@/lib/notifications')
        result = await sendEmailNotification(testData)
      }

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
      <Tabs defaultValue="telegram" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="telegram">Telegram</TabsTrigger>
          <TabsTrigger value="gchat">Google Chat</TabsTrigger>
          <TabsTrigger value="email">Email</TabsTrigger>
        </TabsList>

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
                  onCheckedChange={(checked) => setValue('telegram_enabled', checked)}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="telegram_bot_token">Bot Token</Label>
                <Input
                  id="telegram_bot_token"
                  placeholder="1234567890:ABCdefGHIjklMNOpqrsTUVwxyz"
                  {...register('telegram_bot_token')}
                  disabled={!watch('telegram_enabled')}
                />
                <p className="text-xs text-muted-foreground">
                  Obtén el token de @BotFather en Telegram
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="telegram_chat_id">Chat ID</Label>
                <Input
                  id="telegram_chat_id"
                  placeholder="-1001234567890"
                  {...register('telegram_chat_id')}
                  disabled={!watch('telegram_enabled')}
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
                  checked={watch('gchat_enabled')}
                  onCheckedChange={(checked) => setValue('gchat_enabled', checked)}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="gchat_webhook_url">Webhook URL</Label>
                <Input
                  id="gchat_webhook_url"
                  placeholder="https://chat.googleapis.com/v1/spaces/..."
                  {...register('gchat_webhook_url')}
                  disabled={!watch('gchat_enabled')}
                />
                <p className="text-xs text-muted-foreground">
                  URL del webhook del espacio de Google Chat
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => testNotification('gchat')}
                disabled={!watch('gchat_enabled') || isTesting === 'gchat'}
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

        <TabsContent value="email" className="space-y-4">
          <Card>
            <CardHeader>
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Configuración de Email</CardTitle>
                  <CardDescription>
                    Recibe notificaciones por correo electrónico
                  </CardDescription>
                </div>
                <Switch
                  checked={watch('email_enabled')}
                  onCheckedChange={(checked) => setValue('email_enabled', checked)}
                />
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="notification_email">Email</Label>
                <Input
                  id="notification_email"
                  type="email"
                  placeholder="pedidos@negocio.com"
                  {...register('notification_email')}
                  disabled={!watch('email_enabled')}
                />
                <p className="text-xs text-muted-foreground">
                  Email donde recibirás las notificaciones de pedidos
                </p>
              </div>

              <Button
                type="button"
                variant="outline"
                onClick={() => testNotification('email')}
                disabled={!watch('email_enabled') || isTesting === 'email'}
              >
                {isTesting === 'email' ? (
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
