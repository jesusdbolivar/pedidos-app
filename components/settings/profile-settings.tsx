'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'
import { Loader2 } from 'lucide-react'
import { useRouter } from 'next/navigation'

interface ProfileSettingsProps {
  user: any
  tenant: any
}

export function ProfileSettings({ user, tenant }: ProfileSettingsProps) {
  const [name, setName] = useState(tenant?.name || '')
  const [notificationThreshold, setNotificationThreshold] = useState<number>(tenant?.notification_threshold ?? 100)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()
  const router = useRouter()

  async function handleUpdateProfile(e: React.FormEvent) {
    e.preventDefault()
    setLoading(true)

    try {
      // Actualizar metadata del usuario en auth
      const { error: authError } = await supabase.auth.updateUser({
        data: { name }
      })

      if (authError) throw authError

      // Actualizar tenant
      const { error: tenantError } = await supabase
        .from('tenants')
        .update({ name, notification_threshold: notificationThreshold })
        .eq('id', user.id)

      if (tenantError) throw tenantError

      toast.success('Perfil actualizado correctamente')
      router.refresh()
    } catch (error) {
      console.error('Error updating profile:', error)
      toast.error('Error al actualizar perfil')
    } finally {
      setLoading(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Información del Perfil</CardTitle>
        <CardDescription>
          Actualiza tu información personal
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleUpdateProfile} className="space-y-6">
          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              value={user.email}
              disabled
              className="bg-muted"
            />
            <p className="text-xs text-muted-foreground">
              El email no se puede cambiar
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="name">Nombre del empresario/emprendedor</Label>
            <Input
              id="name"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Mi Empresa"
              required
            />
          </div>

          <div className="space-y-2">
            <Label>Fecha de Registro</Label>
            <Input
              type="text"
              value={new Date(tenant?.created_at).toLocaleDateString('es-ES', {
                year: 'numeric',
                month: 'long',
                day: 'numeric',
              })}
              disabled
              className="bg-muted"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="notificationThreshold">Umbral de notificaciones (faltantes)</Label>
            <Input
              id="notificationThreshold"
              type="number"
              min={1}
              value={notificationThreshold}
              onChange={(e) => setNotificationThreshold(Number(e.target.value))}
              placeholder="100"
              required
            />
            <p className="text-xs text-muted-foreground">
              Cuando los pedidos faltantes lleguen a este número se enviará una notificación a Google Chat, Telegram y push. Valor por defecto: 100. Las notificaciones por cada pedido enviado seguirán enviándose.
            </p>
          </div>

          <Button type="submit" disabled={loading}>
            {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Guardar Cambios
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
