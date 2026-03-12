'use client'

import { useState, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Loader2, Send, Youtube } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import type { NotificationSettings } from '@/types/database'
import Link from 'next/link'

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

  const [isPushEnabling, setIsPushEnabling] = useState(false)
  const [isPushEnabledLocal, setIsPushEnabledLocal] = useState(false)
  const [isPushEnabledServer, setIsPushEnabledServer] = useState(false)

  useEffect(() => {
    if (typeof window === 'undefined') return
    if (!('serviceWorker' in navigator) || !('PushManager' in window) || typeof Notification === 'undefined') return

    // Verificar si ya hay una suscripción activa en el Service Worker
    navigator.serviceWorker.getRegistration().then(async (reg) => {
      try {
        let hasLocal = false
        if (reg) {
          const sub = await reg.pushManager.getSubscription()
          hasLocal = !!sub && Notification.permission === 'granted'
        }
        setIsPushEnabledLocal(hasLocal)

        // Consultar al servidor si hay suscripciones para este business
        try {
          // Check subscription at tenant level (global)
          const resp = await fetch(`/api/notifications/has-subscription?tenantId=${encodeURIComponent(userId)}`)
          const json = await resp.json()
          setIsPushEnabledServer(!!json.hasSubscription)
        } catch (_e) {
          console.error('Error checking server subscription:', _e)
        }
      } catch (_e) {
        console.error('Error comprobando suscripción push:', _e)
      }
    })
  }, [userId])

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

    // Normalize chat ids string: trim each entry and remove empties
    if (data.telegram_chat_id && typeof data.telegram_chat_id === 'string') {
      data.telegram_chat_id = data.telegram_chat_id
        .split(',')
        .map((s: string) => s.trim())
        .filter((s: string) => s)
        .join(', ')
    }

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
    } catch (_error) {
      toast.error('Error al guardar configuración')
    } finally {
      setIsLoading(false)
    }
  }

  const testNotification = async (type: 'telegram' | 'gchat' | 'email' | 'push') => {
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
    } catch (_error) {
      toast.error('Error al enviar notificación de prueba')
    } finally {
      setIsTesting(null)
    }
  }

  const urlBase64ToUint8Array = (base64String: string) => {
    const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
    const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
    const rawData = window.atob(base64)
    const outputArray = new Uint8Array(rawData.length)
    for (let i = 0; i < rawData.length; ++i) {
      outputArray[i] = rawData.charCodeAt(i)
    }
    return outputArray
  }

  const enablePush = async () => {
    setIsPushEnabling(true)
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        toast.error('Push no soportado en este navegador')
        return
      }

      // Si ya está habilitado tanto local como en servidor, hacemos un unsubscribe
      if (isPushEnabledLocal && isPushEnabledServer) {
        const readyReg = await navigator.serviceWorker.ready
        const subscription = await readyReg.pushManager.getSubscription()
        if (subscription) {
          const endpoint = subscription.endpoint
          const unsubbed = await subscription.unsubscribe()
          if (!unsubbed) {
            console.error('No se pudo desuscribir localmente')
            toast.error('Error al deshabilitar push localmente')
            return
          }

          // Informar al servidor para borrar la suscripción
          const resp = await fetch('/api/notifications/unsubscribe', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ endpoint }),
          })

          let respJson: any = null
          try {
            respJson = await resp.json()
          } catch (_err) {
            const text = await resp.text().catch(() => '')
            console.error('Unsubscribe response not JSON:', resp.status, text)
          }

          if (resp.ok && respJson && respJson.success) {
            toast.success('Suscripción push eliminada')
            setIsPushEnabledLocal(false)
            setIsPushEnabledServer(false)
          } else {
            console.error('Unsubscribe failed:', resp.status, respJson)
            toast.error('Error al deshabilitar suscripción push en servidor')
          }
        } else {
          // No había suscripción local, sincronizar estado con el servidor
          setIsPushEnabledLocal(false)
          setIsPushEnabledServer(false)
        }

        return
      }

      // Pedir permiso si aún no se ha concedido
      if (Notification.permission === 'default') {
        const p = await Notification.requestPermission()
        if (p !== 'granted') {
          toast.error('Permiso de notificaciones denegado')
          return
        }
      }

      const res = await fetch('/api/notifications/vapid')
      const json = await res.json()
      if (!json.publicKey) {
        toast.error('Clave VAPID no disponible en el servidor')
        return
      }

      // Registrar service worker y esperar a que esté activo
      await navigator.serviceWorker.register('/sw.js')
      const readyReg = await navigator.serviceWorker.ready

      // Revisar si ya existe suscripción localmente
      let subscription = await readyReg.pushManager.getSubscription()
      if (!subscription) {
        subscription = await readyReg.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(json.publicKey),
        })
      }

      // Enviar suscripción al servidor
      const subToSend = subscription && typeof (subscription as any).toJSON === 'function' ? (subscription as any).toJSON() : subscription
      const save = await fetch('/api/notifications/subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tenantId: userId, businessId, subscription: subToSend }),
      })

      let saveJson: any = null
      try {
        saveJson = await save.json()
      } catch (_err) {
        const text = await save.text().catch(() => '')
        console.error('Subscribe response not JSON:', save.status, text)
      }

      if (save.ok && saveJson && saveJson.success) {
        toast.success('Suscripción push guardada')
        setIsPushEnabledLocal(true)
        setIsPushEnabledServer(true)
      } else {
        console.error('Subscribe response:', save.status, saveJson)
        toast.error('Error guardando suscripción push')
        // Si el servidor devolvió que no pudo guardar, podríamos eliminar la suscripción local
      }
    } catch (_e) {
      console.error('Error al habilitar/gestionar push:', _e)
      toast.error('Error al habilitar push')
    } finally {
      setIsPushEnabling(false)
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
                <Label htmlFor="telegram_chat_id">Chat ID(s)</Label>
                <Input
                  id="telegram_chat_id"
                  type="text"
                  placeholder="-1001234567890, -1009876543210"
                  {...register('telegram_chat_id')}
                  autoComplete="off"
                />
                <p className="text-xs text-muted-foreground">
                  Uno o varios IDs de chat separados por coma. Se enviarán notificaciones a cada chat.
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

      <div className="space-y-4 mt-6">
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <CardTitle>Notificaciones Push</CardTitle>
                  <Link href="https://youtu.be/hPROgD-9QwA?t=2521" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                    <Youtube className="h-5 w-5 text-red-600" />
                  </Link>
                </div>
                <CardDescription>Recibe notificaciones en el navegador incluso cuando estás fuera de la pestaña.</CardDescription>
              </div>
              <div>
                <Button
                  type="button"
                  variant={isPushEnabledLocal && isPushEnabledServer ? 'secondary' : 'default'}
                  onClick={enablePush}
                  disabled={isPushEnabling}
                  >
                    {isPushEnabling ? 'Habilitando...' : (isPushEnabledLocal && isPushEnabledServer) ? 'Push habilitado' : (isPushEnabledLocal && !isPushEnabledServer) ? 'Sincronizar Push' : 'Habilitar Push'}
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => testNotification('push')}
                disabled={!isPushEnabledServer}
              >
                Enviar prueba Push
              </Button>
              <p className="text-sm text-muted-foreground">Para probar, habilita Push y usa este botón.</p>
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-4">
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Guardar Configuración
          </Button>
        </div>
      </div>
    </form>
  )
}
