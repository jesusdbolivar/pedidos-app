'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Settings, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

interface Tenant {
  id: string
  email: string
  created_at: string
  feature_flags: {
    max_businesses: number
    max_products_per_business: number
    max_forms_per_business: number
    feature_custom_form_builder: boolean
    feature_email_notifications: boolean
  }[]
}

interface AdminTenantsListProps {
  tenants: Tenant[]
}

export function AdminTenantsList({ tenants }: AdminTenantsListProps) {
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [formData, setFormData] = useState({
    max_businesses: 3,
    max_products_per_business: 50,
    max_forms_per_business: 10,
    max_orders_per_month: 500,
    feature_custom_form_builder: true,
    feature_email_notifications: true,
  })
  const router = useRouter()
  const supabase = createClient()

  const handleOpenDialog = (tenant: Tenant) => {
    setSelectedTenant(tenant)
    if (tenant.feature_flags && tenant.feature_flags.length > 0) {
      const flags = tenant.feature_flags[0]
      setFormData({
        max_businesses: flags.max_businesses,
        max_products_per_business: flags.max_products_per_business,
        max_forms_per_business: flags.max_forms_per_business,
        max_orders_per_month: flags.max_orders_per_month ?? 500,
        feature_custom_form_builder: flags.feature_custom_form_builder,
        feature_email_notifications: flags.feature_email_notifications,
      })
    } else {
        setFormData({
            max_businesses: 3,
            max_products_per_business: 50,
            max_forms_per_business: 10,
            max_orders_per_month: 500,
            feature_custom_form_builder: true,
            feature_email_notifications: true,
        })
    }
  }

  const handleCloseDialog = () => {
      setSelectedTenant(null)
  }

  const handleSave = async () => {
    if (!selectedTenant) return

    setIsLoading(true)
    try {
      const { error } = await supabase
        .from('feature_flags')
        .update(formData)
        .eq('tenant_id', selectedTenant.id)

      if (error) throw error

      toast.success('Límites actualizados')
      handleCloseDialog()
      router.refresh()
    } catch (error) {
      console.error(error)
      toast.error('Error al actualizar límites')
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <div className="space-y-2">
        {tenants.map((tenant) => {
          const flags = tenant.feature_flags?.[0]
          
          return (
            <div
              key={tenant.id}
              className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
            >
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <p className="font-medium">{tenant.email}</p>
                  <Badge variant="outline" className="text-xs">
                    {format(new Date(tenant.created_at), 'd MMM yyyy', { locale: es })}
                  </Badge>
                </div>
                {flags && (
                  <div className="flex gap-2 text-xs text-muted-foreground flex-wrap">
                    <span>Negocios: {flags.max_businesses}</span>
                    <span>•</span>
                    <span>Productos: {flags.max_products_per_business}</span>
                    <span>•</span>
                    <span>Formularios: {flags.max_forms_per_business}</span>
                    <span>•</span>
                    <span>Pedidos: {flags.max_orders_per_month ?? 500}</span>
                    {!flags.feature_custom_form_builder && (
                      <>
                        <span>•</span>
                        <span className="text-red-500">Form Builder OFF</span>
                      </>
                    )}
                    {!flags.feature_email_notifications && (
                      <>
                        <span>•</span>
                        <span className="text-red-500">Notificaciones OFF</span>
                      </>
                    )}
                  </div>
                )}
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleOpenDialog(tenant)}
              >
                <Settings className="h-4 w-4 mr-2" />
                Configurar
              </Button>
            </div>
          )
        })}

        <Dialog open={!!selectedTenant} onOpenChange={(open) => !open && handleCloseDialog()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Configurar Límites</DialogTitle>
              <DialogDescription>{selectedTenant?.email}</DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="max_businesses">Máximo de Negocios</Label>
                <Input
                  id="max_businesses"
                  type="number"
                  min="1"
                  value={formData.max_businesses}
                  onChange={(e) =>
                    setFormData({ ...formData, max_businesses: parseInt(e.target.value) })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_products_per_business">
                  Máximo de Productos por Negocio
                </Label>
                <Input
                  id="max_products_per_business"
                  type="number"
                  min="1"
                  value={formData.max_products_per_business}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      max_products_per_business: parseInt(e.target.value),
                    })
                  }
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_forms_per_business">
                  Máximo de Formularios por Negocio
                </Label>
                <Input
                  id="max_forms_per_business"
                  type="number"
                  min="1"
                  value={formData.max_forms_per_business}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      max_forms_per_business: parseInt(e.target.value),
                    })
                  }
                />
              </div>

              <div className="space-y-2">
                 <Label htmlFor="max_orders_per_month">
                   Máximo de Pedidos por Mes
                 </Label>
                 <Input
                   id="max_orders_per_month"
                   type="number"
                   min="0"
                   value={formData.max_orders_per_month}
                   onChange={(e) =>
                     setFormData({
                       ...formData,
                       max_orders_per_month: parseInt(e.target.value),
                     })
                   }
                 />
               </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="feature_custom_form_builder">Form Builder</Label>
                <Switch
                  id="feature_custom_form_builder"
                  checked={formData.feature_custom_form_builder}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, feature_custom_form_builder: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="feature_email_notifications">Email Notificaciones</Label>
                <Switch
                  id="feature_email_notifications"
                  checked={formData.feature_email_notifications}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, feature_email_notifications: checked })
                  }
                />
              </div>
            </div>

            <DialogFooter>
              <Button variant="outline" onClick={handleCloseDialog}>
                Cancelar
              </Button>
              <Button onClick={handleSave} disabled={isLoading}>
                {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                Guardar
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>

        {tenants.length === 0 && (
          <p className="text-center text-muted-foreground py-8">
            No hay tenants registrados aún
          </p>
        )}
      </div>
    </>
  )
}
