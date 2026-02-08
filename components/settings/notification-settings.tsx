'use client'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Info } from 'lucide-react'

interface NotificationSettingsProps {
  userId: string
}

export function NotificationSettings({ userId }: NotificationSettingsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Configuración de Notificaciones</CardTitle>
        <CardDescription>
          Gestiona cómo recibes las notificaciones
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Alert>
          <Info className="h-4 w-4" />
          <AlertDescription>
            Las notificaciones se configuran por negocio. Ve a un negocio específico y luego a{' '}
            <strong>Configuración de Notificaciones</strong> para configurar alertas de pedidos.
          </AlertDescription>
        </Alert>

        <div className="mt-6 space-y-4">
          <div className="border rounded-lg p-4">
            <h3 className="font-medium mb-2">Notificaciones por Telegram</h3>
            <p className="text-sm text-muted-foreground">
              Recibe alertas instantáneas de nuevos pedidos en tu canal de Telegram.
              Configura el bot y el chat ID en cada negocio.
            </p>
          </div>

          <div className="border rounded-lg p-4">
            <h3 className="font-medium mb-2">Notificaciones por Google Chat</h3>
            <p className="text-sm text-muted-foreground">
              Envía notificaciones a espacios de Google Chat.
              Configura el webhook URL en cada negocio.
            </p>
          </div>

          <div className="border rounded-lg p-4">
            <h3 className="font-medium mb-2">Notificaciones por Email</h3>
            <p className="text-sm text-muted-foreground">
              Recibe resúmenes de pedidos por correo electrónico.
              Se enviarán al email: <strong>{userId}</strong>
            </p>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
