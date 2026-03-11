'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { Loader2, Save } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'

interface DefaultSettings {
  max_businesses: number
  max_products_per_business: number
  max_forms_per_business: number
  max_orders_per_month: number
  additional_orders: number
  max_product_images: number
  max_business_images: number  // nuevo
  feature_realtime_enabled: boolean
  feature_email_notifications: boolean
  feature_telegram_notifications: boolean
  feature_google_chat_notifications: boolean
  feature_wholesale_forms: boolean
  feature_custom_form_builder: boolean
  feature_multiple_businesses: boolean
}

interface DefaultSettingsWithImageDomains extends DefaultSettings {
  allowed_image_domains?: string[] | string
}

interface DefaultSettingsFormProps {
  initialSettings: DefaultSettings
  initialImageDomains?: string[]
}

export function DefaultSettingsForm({ initialSettings, initialImageDomains = ['https://image2url.com'] }: DefaultSettingsFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [settings, setSettings] = useState<DefaultSettings>(initialSettings)
  const [allowedImageDomainsText, setAllowedImageDomainsText] = useState<string>(
    (Array.isArray(initialImageDomains) ? initialImageDomains : []).join(', ')
  )
  const router = useRouter()
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('No autenticado')

      // Procesar dominios: separar por coma y limpiar espacios en blanco
      const domains = allowedImageDomainsText
        .split(',')
        .map(d => d.trim())
        .filter(d => d.length > 0)
        .map(d => (d.startsWith('http://') || d.startsWith('https://') ? d : 'https://' + d))

      if (domains.length === 0) {
        throw new Error('Debe especificar al menos un dominio permitido')
      }

      // Actualizar feature_flags en system_settings
      const { error: flagsError } = await supabase
        .from('system_settings')
        .update({
          value: settings,
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq('key', 'default_feature_flags')
        .select()

      if (flagsError) {
        console.error('Error de Supabase:', flagsError)
        throw new Error(`Error al actualizar flags: ${flagsError.message || JSON.stringify(flagsError)}`)
      }

      // Actualizar dominios permitidos en system_settings
      const { error: domainsError } = await supabase
        .from('system_settings')
        .upsert(
          {
            key: 'allowed_image_domains',
            value: domains,
            updated_by: user.id,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        )
        .select()

      if (domainsError) {
        console.error('Error al guardar dominios:', domainsError)
        throw new Error(`Error al actualizar dominios: ${domainsError.message || JSON.stringify(domainsError)}`)
      }

      toast.success('Configuración actualizada exitosamente')
      router.refresh()
    } catch (_error) {
      console.error('Error completo:', error)
      toast.error(_error instanceof Error ? _error.message : 'Error al actualizar configuración')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <form onSubmit={handleSubmit}>
      <Card>
        <CardHeader>
          <CardTitle>Configuración por Defecto para Nuevos Usuarios</CardTitle>
          <CardDescription>
            Estos valores se aplicarán automáticamente cuando se registre un nuevo usuario | 0 = Ilimitado
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {/* Límites Numéricos */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="max_businesses">Máximo de Negocios</Label>
              <Input
                id="max_businesses"
                type="number"
                min="0"
                value={settings.max_businesses.toString()}
                onChange={(_e) => setSettings({ ...settings, max_businesses: parseInt(e.target.value) || 0 })}
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="max_products_per_business">Máximo de Productos por Negocio</Label>
              <Input
                id="max_products_per_business"
                type="number"
                min="0"
                value={settings.max_products_per_business.toString()}
                onChange={(_e) => setSettings({ ...settings, max_products_per_business: parseInt(e.target.value) || 0 })}
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="max_forms_per_business">Máximo de Formularios por Negocio</Label>
              <Input
                id="max_forms_per_business"
                type="number"
                min="0"
                value={settings.max_forms_per_business.toString()}
                onChange={(_e) => setSettings({ ...settings, max_forms_per_business: parseInt(e.target.value) || 0 })}
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="max_orders_per_month">Máximo de Pedidos por Mes</Label>
              <Input
                id="max_orders_per_month"
                type="number"
                min="0"
                value={settings.max_orders_per_month.toString()}
                onChange={(_e) => setSettings({ ...settings, max_orders_per_month: parseInt(e.target.value) || 0 })}
                disabled={isLoading}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="additional_orders">Pedidos Adicionales (pool)</Label>
              <Input
                id="additional_orders"
                type="number"
                min="0"
                value={(settings as any).additional_orders?.toString() || '0'}
                onChange={(_e) => setSettings({ ...settings, additional_orders: parseInt(e.target.value) || 0 })}
                disabled={isLoading}
              />
              <p className="text-sm text-muted-foreground">Pool de pedidos que el admin puede asignar y que se descuentan por cada pedido cuando se agota la cuota mensual.</p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="max_product_images">
                Máximo de imágenes al bucket por negocio
              </Label>
              <Input
                id="max_product_images"
                type="number"
                min="0"
                value={settings.max_product_images?.toString() ?? '3'}
                onChange={(_e) =>
                  setSettings({
                    ...settings,
                    max_product_images: parseInt(e.target.value) || 0,
                  })
                }
                disabled={isLoading}
              />
              <p className="text-xs text-muted-foreground">
                Número de imágenes que un negocio puede subir al Storage. Al superar este límite, los usuarios deberán pegar una URL externa. Valor 0 = no permitir ninguna subida al bucket.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="max_business_images">
                Máximo de imágenes de negocios (logo/portada) al bucket
              </Label>
              <Input
                id="max_business_images"
                type="number"
                min="0"
                value={settings.max_business_images?.toString() ?? '3'}
                onChange={(_e) =>
                  setSettings({
                    ...settings,
                    max_business_images: parseInt(e.target.value) || 0,
                  })
                }
                disabled={isLoading}
              />
              <p className="text-xs text-muted-foreground">
                Número de imágenes de negocios (logos/portadas) que cada usuario puede subir al Storage. Al superar este límite, deberá pegar URLs externas. Valor 0 = no permitir ninguna subida al bucket.
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="allowed_image_domains">
                Dominios permitidos para URLs de imágenes externas
              </Label>
              <Input
                id="allowed_image_domains"
                type="text"
                placeholder="https://image2url.com, https://otro-dominio.com"
                value={allowedImageDomainsText}
                onChange={(_e) => setAllowedImageDomainsText(e.target.value)}
                disabled={isLoading}
              />
              <p className="text-xs text-muted-foreground">
                Dominios separados por coma. Cuando un usuario alcanza el límite de imágenes al bucket, solo podrá pegar URLs de estos dominios. Los dominios sin http/https se convertirán automáticamente a https://
              </p>
            </div>
          </div>

          {/* Funcionalidades */}
          <div className="space-y-4">
            <h3 className="text-lg font-semibold">Funcionalidades Habilitadas</h3>
            
            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="feature_email_notifications">Notificaciones por Email</Label>
                <p className="text-sm text-muted-foreground">Permite enviar notificaciones por correo</p>
              </div>
              <Switch
                id="feature_email_notifications"
                checked={settings.feature_email_notifications}
                onCheckedChange={(checked) => setSettings({ ...settings, feature_email_notifications: checked })}
                disabled={isLoading}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="feature_telegram_notifications">Notificaciones por Telegram</Label>
                <p className="text-sm text-muted-foreground">Permite enviar notificaciones por Telegram</p>
              </div>
              <Switch
                id="feature_telegram_notifications"
                checked={settings.feature_telegram_notifications}
                onCheckedChange={(checked) => setSettings({ ...settings, feature_telegram_notifications: checked })}
                disabled={isLoading}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="feature_google_chat_notifications">Notificaciones por Google Chat</Label>
                <p className="text-sm text-muted-foreground">Permite enviar notificaciones por Google Chat</p>
              </div>
              <Switch
                id="feature_google_chat_notifications"
                checked={settings.feature_google_chat_notifications}
                onCheckedChange={(checked) => setSettings({ ...settings, feature_google_chat_notifications: checked })}
                disabled={isLoading}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="feature_custom_form_builder">Constructor de Formularios Personalizado</Label>
                <p className="text-sm text-muted-foreground">Permite crear formularios personalizados</p>
              </div>
              <Switch
                id="feature_custom_form_builder"
                checked={settings.feature_custom_form_builder}
                onCheckedChange={(checked) => setSettings({ ...settings, feature_custom_form_builder: checked })}
                disabled={isLoading}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="feature_wholesale_forms">Formularios de Venta al Por Mayor</Label>
                <p className="text-sm text-muted-foreground">Permite crear formularios para ventas mayoristas</p>
              </div>
              <Switch
                id="feature_wholesale_forms"
                checked={settings.feature_wholesale_forms}
                onCheckedChange={(checked) => setSettings({ ...settings, feature_wholesale_forms: checked })}
                disabled={isLoading}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="feature_realtime_enabled">Tiempo real para usuarios</Label>
                <p className="text-sm text-muted-foreground">Permite que usuarios con la opción activada reciban actualizaciones en tiempo real</p>
              </div>
              <Switch
                id="feature_realtime_enabled"
                checked={settings.feature_realtime_enabled}
                onCheckedChange={(checked) => setSettings({ ...settings, feature_realtime_enabled: checked })}
                disabled={isLoading}
              />
            </div>

            <div className="flex items-center justify-between">
              <div className="space-y-0.5">
                <Label htmlFor="feature_multiple_businesses">Múltiples Negocios</Label>
                <p className="text-sm text-muted-foreground">Permite crear más de un negocio</p>
              </div>
              <Switch
                id="feature_multiple_businesses"
                checked={settings.feature_multiple_businesses}
                onCheckedChange={(checked) => setSettings({ ...settings, feature_multiple_businesses: checked })}
                disabled={isLoading}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={isLoading}>
              {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
              <Save className="mr-2 h-4 w-4" />
              Guardar Configuración
            </Button>
          </div>
        </CardContent>
      </Card>
    </form>
  )
}
