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
  feature_realtime_enabled: boolean
  feature_email_notifications: boolean
  feature_telegram_notifications: boolean
  feature_google_chat_notifications: boolean
  feature_wholesale_forms: boolean
  feature_custom_form_builder: boolean
  feature_multiple_businesses: boolean
}

interface DefaultSettingsFormProps {
  initialSettings: DefaultSettings
}

export function DefaultSettingsForm({ initialSettings }: DefaultSettingsFormProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [settings, setSettings] = useState<DefaultSettings>(initialSettings)
  const router = useRouter()
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    setIsLoading(true)

    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) throw new Error('No autenticado')

      

      // Actualizar system_settings
      const { data, error } = await supabase
        .from('system_settings')
        .update({
          value: settings,
          updated_by: user.id,
          updated_at: new Date().toISOString(),
        })
        .eq('key', 'default_feature_flags')
        .select()

      

      if (error) {
        console.error('Error de Supabase:', error)
        throw new Error(`Error al actualizar: ${error.message || JSON.stringify(error)}`)
      }

      if (!data || data.length === 0) {
        throw new Error('No se pudo actualizar la configuración. Verifica que tengas permisos de superadmin.')
      }

      toast.success('Configuración actualizada exitosamente')
      router.refresh()
    } catch (error) {
      console.error('Error completo:', error)
      toast.error(error instanceof Error ? error.message : 'Error al actualizar configuración')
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
                onChange={(e) => setSettings({ ...settings, max_businesses: parseInt(e.target.value) || 0 })}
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
                onChange={(e) => setSettings({ ...settings, max_products_per_business: parseInt(e.target.value) || 0 })}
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
                onChange={(e) => setSettings({ ...settings, max_forms_per_business: parseInt(e.target.value) || 0 })}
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
                onChange={(e) => setSettings({ ...settings, max_orders_per_month: parseInt(e.target.value) || 0 })}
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
                onChange={(e) => setSettings({ ...settings, additional_orders: parseInt(e.target.value) || 0 })}
                disabled={isLoading}
              />
              <p className="text-sm text-muted-foreground">Pool de pedidos que el admin puede asignar y que se descuentan por cada pedido cuando se agota la cuota mensual.</p>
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
