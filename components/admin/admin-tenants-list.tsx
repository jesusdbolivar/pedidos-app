// PASO 3 — Lista de tenants admin con acciones avanzadas
// Depende de: app/(dashboard)/dashboard/admin/tenants/actions.ts, admin-actions.ts
// Es importado por: app/(dashboard)/dashboard/admin/tenants/page.tsx

'use client'

import { useState, useEffect, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import Link from 'next/link'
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
} from '@/components/ui/dialog'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { Settings, Loader2, Trash2, BadgeCheck, Ban, ShieldCheck } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { Pagination } from '@/components/ui/pagination'
import { FormattedDate } from '@/components/ui/formatted-date'
import { DeleteTenantDialog } from './delete-tenant-dialog'
import { AdminUserActions, type AuthUserInfo } from './admin-user-actions'
import { updateTenantSettings } from '@/app/(dashboard)/dashboard/admin/tenants/actions'

interface Tenant {
  id: string
  email: string
  name: string
  status: 'active' | 'suspended' | 'inactive'
  created_at: string
  feature_flags: {
    max_businesses: number
    max_products_per_business: number
    max_forms_per_business: number
    max_orders_per_month?: number
    additional_orders?: number
    max_product_images?: number
    max_business_images?: number  // nuevo
    feature_custom_form_builder: boolean
    feature_email_notifications: boolean
    feature_telegram_notifications: boolean
    feature_google_chat_notifications: boolean
    feature_wholesale_forms: boolean
    feature_realtime_enabled?: boolean
    feature_multiple_businesses: boolean
  }[]
}

interface AdminTenantsListProps {
  tenants: Tenant[]
  /** Auth user info keyed by user ID, fetched server-side via admin API */
  authUsersMap?: Record<string, AuthUserInfo>
  /** Array of user IDs that are admins */
  adminUserIds?: string[]
}

export function AdminTenantsList({ tenants, authUsersMap = {}, adminUserIds = [] }: AdminTenantsListProps) {
  const adminSet = useMemo(() => new Set(adminUserIds), [adminUserIds])
  const [selectedTenant, setSelectedTenant] = useState<Tenant | null>(null)
  const [tenantToDelete, setTenantToDelete] = useState<Tenant | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [currentPage, setCurrentPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  type FlagsFormData = {
    status: 'active' | 'suspended' | 'inactive'
    max_businesses: number
    max_products_per_business: number
    max_forms_per_business: number
    max_orders_per_month: number
    additional_orders: number
    max_product_images: number
    max_business_images: number  // nuevo
    feature_custom_form_builder: boolean
    feature_email_notifications: boolean
    feature_telegram_notifications: boolean
    feature_google_chat_notifications: boolean
    feature_wholesale_forms: boolean
    feature_realtime_enabled: boolean
    feature_multiple_businesses: boolean
  }

  const [formData, setFormData] = useState<FlagsFormData>({
    status: 'active',
    max_businesses: 3,
    max_products_per_business: 50,
    max_forms_per_business: 10,
    max_orders_per_month: 500,
    additional_orders: 0,
    max_product_images: 3,
    max_business_images: 3,  // nuevo
    feature_custom_form_builder: true,
    feature_email_notifications: true,
    feature_telegram_notifications: true,
    feature_google_chat_notifications: true,
    feature_wholesale_forms: true,
    feature_realtime_enabled: false,
    feature_multiple_businesses: true,
  })
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    const fetchFlags = async () => {
        if (!selectedTenant) return

        // Fetch fresh flags directly from DB to avoid staleness issues
        const { data } = await supabase
            .from('feature_flags')
            .select('*')
            .eq('tenant_id', selectedTenant.id)
            .single()

        if (data) {
            
            setFormData({
                status: selectedTenant.status || 'active',
                max_businesses: data.max_businesses,
                max_products_per_business: data.max_products_per_business,
                max_forms_per_business: data.max_forms_per_business,
            max_orders_per_month: data.max_orders_per_month ?? 500,
            additional_orders: data.additional_orders ?? 0,
            max_product_images: data.max_product_images ?? 3,
            max_business_images: data.max_business_images ?? 3,  // nuevo
                feature_custom_form_builder: data.feature_custom_form_builder,
                feature_email_notifications: data.feature_email_notifications,
                feature_telegram_notifications: data.feature_telegram_notifications,
                feature_google_chat_notifications: data.feature_google_chat_notifications,
                feature_wholesale_forms: data.feature_wholesale_forms,
            feature_realtime_enabled: data.feature_realtime_enabled ?? false,
                feature_multiple_businesses: data.feature_multiple_businesses,
            })
        } else {
            
            setFormData({
                status: selectedTenant.status || 'active',
                max_businesses: 3,
                max_products_per_business: 50,
                max_forms_per_business: 10,
            max_orders_per_month: 500,
            additional_orders: 0,
            max_product_images: 3,
            max_business_images: 3,  // nuevo
                feature_custom_form_builder: true,
                feature_email_notifications: true,
                feature_telegram_notifications: true,
                feature_google_chat_notifications: true,
                feature_wholesale_forms: true,
              feature_realtime_enabled: false,
              feature_multiple_businesses: true,
            })
        }
    }
    
    fetchFlags()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedTenant])

  const handleOpenDialog = (tenant: Tenant) => {
    setSelectedTenant(tenant)
  }

  const handleCloseDialog = () => {
      setSelectedTenant(null)
  }

  const handleSave = async () => {
    if (!selectedTenant) return

    setIsLoading(true)
    try {
      const result = await updateTenantSettings(selectedTenant.id, formData)

      if (result.error) {
        throw new Error(result.error)
      }

      toast.success('Configuración actualizada')
      handleCloseDialog()
      router.refresh()
    } catch (_error) {
      console.error('Full error:', JSON.stringify(_error, null, 2))
      toast.error('Error al actualizar: ' + (_error as any)?.message)
    } finally {
      setIsLoading(false)
    }
  }

  // Calcular paginación
  const totalPages = Math.ceil(tenants.length / pageSize)
  const paginatedTenants = useMemo(() => {
    const startIndex = (currentPage - 1) * pageSize
    return tenants.slice(startIndex, startIndex + pageSize)
  }, [tenants, currentPage, pageSize])

  const handlePageChange = (page: number) => {
    setCurrentPage(page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const handlePageSizeChange = (newPageSize: number) => {
    setPageSize(newPageSize)
    setCurrentPage(1)
  }

  return (
    <TooltipProvider>
      <div className="space-y-2">
        {paginatedTenants.map((tenant) => {
          const flags = tenant.feature_flags?.[0]
          const authInfo = authUsersMap[tenant.id] ?? null
          const isBanned = authInfo?.banned_until
            ? new Date(authInfo.banned_until) > new Date()
            : false
          const isEmailConfirmed = !!authInfo?.email_confirmed_at
          const isAdminUser = adminSet.has(tenant.id)
          // Usar email de auth (fuente de verdad) si está disponible
          const displayEmail = authInfo?.email || tenant.email
          
          return (
            <div
              key={tenant.id}
              className="flex items-center justify-between p-4 border rounded-lg hover:bg-accent/50 transition-colors"
            >
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 mb-1 flex-wrap">
                  <p className="font-medium truncate">{displayEmail}</p>
                  <Badge variant="outline" className="text-xs shrink-0">
                    <FormattedDate date={tenant.created_at} />
                  </Badge>
                  <Badge 
                    variant={tenant.status === 'active' ? 'default' : tenant.status === 'suspended' ? 'destructive' : 'secondary'}
                    className="text-xs capitalize shrink-0"
                  >
                    {tenant.status === 'active' ? 'Activo' : tenant.status === 'suspended' ? 'Suspendido' : 'Inactivo'}
                  </Badge>
                  {/* Auth status badges */}
                  {isEmailConfirmed ? (
                    <Tooltip>
                      <TooltipTrigger>
                        <BadgeCheck className="h-4 w-4 text-green-600 shrink-0" />
                      </TooltipTrigger>
                      <TooltipContent>Email verificado</TooltipContent>
                    </Tooltip>
                  ) : authInfo ? (
                    <Tooltip>
                      <TooltipTrigger>
                        <Badge variant="outline" className="text-xs text-amber-600 border-amber-300 shrink-0">
                          Sin verificar
                        </Badge>
                      </TooltipTrigger>
                      <TooltipContent>Email no verificado</TooltipContent>
                    </Tooltip>
                  ) : null}
                  {isBanned && (
                    <Tooltip>
                      <TooltipTrigger>
                        <Ban className="h-4 w-4 text-destructive shrink-0" />
                      </TooltipTrigger>
                      <TooltipContent>Usuario baneado</TooltipContent>
                    </Tooltip>
                  )}
                  {isAdminUser && (
                    <Tooltip>
                      <TooltipTrigger>
                        <ShieldCheck className="h-4 w-4 text-blue-600 shrink-0" />
                      </TooltipTrigger>
                      <TooltipContent>Super Admin</TooltipContent>
                    </Tooltip>
                  )}
                </div>
                <div className="flex gap-2 text-xs text-muted-foreground flex-wrap">
                  {authInfo?.last_sign_in_at && (
                    <>
                      <span>Último login: <FormattedDate date={authInfo.last_sign_in_at} /></span>
                      <span>•</span>
                    </>
                  )}
                  {authInfo?.providers && authInfo.providers.length > 0 && (
                    <>
                      <span>Auth: {authInfo.providers.join(', ')}</span>
                      <span>•</span>
                    </>
                  )}
                  {flags && (
                    <>
                      <span>Negocios: {flags.max_businesses}</span>
                      <span>•</span>
                      <span>Productos: {flags.max_products_per_business}</span>
                      <span>•</span>
                      <span>Formularios: {flags.max_forms_per_business}</span>
                      <span>•</span>
                      <span>Pedidos: {flags.max_orders_per_month ?? 500}</span>
                      <span>•</span>
                      <span>Imgs bucket: {flags.max_product_images ?? 3}</span>
                      <span>•</span>
                      <span>Imgs negocio: {flags.max_business_images ?? 3}</span>
                      {flags.feature_realtime_enabled && (
                        <>
                          <span>•</span>
                          <span className="text-green-600">Realtime ON</span>
                        </>
                      )}
                      {typeof flags.additional_orders !== 'undefined' && (
                        <>
                          <span>•</span>
                          <span>Adicionales: {flags.additional_orders}</span>
                        </>
                      )}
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
                      {!flags.feature_telegram_notifications && (
                        <>
                          <span>•</span>
                          <span className="text-red-500">Telegram OFF</span>
                        </>
                      )}
                      {!flags.feature_google_chat_notifications && (
                        <>
                          <span>•</span>
                          <span className="text-red-500">Google Chat OFF</span>
                        </>
                      )}
                    </>
                  )}
                </div>
              </div>
              <div className="flex gap-2 items-center shrink-0">
                <Button asChild variant="secondary" size="sm">
                  <Link href={`/dashboard/admin/tenants/${tenant.id}/account`}>Ver detalle</Link>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => handleOpenDialog(tenant)}
                >
                  <Settings className="h-4 w-4 mr-2" />
                  Configurar
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setTenantToDelete(tenant)}
                  className="text-destructive hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
                <AdminUserActions
                  userId={tenant.id}
                  email={displayEmail}
                  isAdmin={isAdminUser}
                  authInfo={authInfo}
                />
              </div>
            </div>
          )
        })}
      </div>

      {tenants.length > 0 && (
        <Pagination
          currentPage={currentPage}
          totalPages={totalPages}
          pageSize={pageSize}
          totalItems={tenants.length}
          onPageChange={handlePageChange}
          onPageSizeChange={handlePageSizeChange}
        />
      )}

      <Dialog open={!!selectedTenant} onOpenChange={(open) => !open && handleCloseDialog()}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Configurar Límites</DialogTitle>
              <DialogDescription>{selectedTenant?.email}</DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="status">Estado del Usuario</Label>
                <Select
                  value={formData.status}
                  onValueChange={(value) => 
                    setFormData({ ...formData, status: value as 'active' | 'suspended' | 'inactive' })
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Seleccionar estado" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Activo</SelectItem>
                    <SelectItem value="suspended">Suspendido</SelectItem>
                    <SelectItem value="inactive">Inactivo</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_businesses">Máximo de Negocios</Label>
                <Input
                  id="max_businesses"
                  type="number"
                  min="1"
                  value={formData.max_businesses.toString()}
                  onChange={(e) =>
                    setFormData({ ...formData, max_businesses: parseInt(e.target.value) || 0 })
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
                  value={formData.max_products_per_business.toString()}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      max_products_per_business: parseInt(e.target.value) || 0,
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
                  value={formData.max_forms_per_business.toString()}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      max_forms_per_business: parseInt(e.target.value) || 0,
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
                   value={formData.max_orders_per_month.toString()}
                   onChange={(e) =>
                     setFormData({
                       ...formData,
                       max_orders_per_month: parseInt(e.target.value) || 0,
                     })
                   }
                 />
               </div>

              <div className="space-y-2">
                <Label htmlFor="additional_orders">Pedidos Adicionales (pool)</Label>
                <Input
                  id="additional_orders"
                  type="number"
                  min="0"
                  value={formData.additional_orders.toString()}
                  onChange={(e) =>
                    setFormData({ ...formData, additional_orders: parseInt(e.target.value) || 0 })
                  }
                />
                <p className="text-sm text-muted-foreground">Pool que se descontará por cada pedido cuando se agote la cuota mensual.</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_product_images">
                  Máximo de imágenes al bucket (por negocio)
                </Label>
                <Input
                  id="max_product_images"
                  type="number"
                  min="0"
                  value={formData.max_product_images.toString()}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      max_product_images: parseInt(e.target.value) || 0,
                    })
                  }
                />
                <p className="text-sm text-muted-foreground">
                  Al superar este número, el usuario deberá pegar una URL externa en vez de subir archivo.
                </p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="max_business_images">
                  Máximo de imágenes al bucket (para logos/portadas de negocios)
                </Label>
                <Input
                  id="max_business_images"
                  type="number"
                  min="0"
                  value={formData.max_business_images.toString()}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      max_business_images: parseInt(e.target.value) || 0,
                    })
                  }
                />
                <p className="text-sm text-muted-foreground">
                  Al superar este número de imágenes subidas al storage de negocios, el usuario deberá pegar una URL externa.
                </p>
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

              <div className="flex items-center justify-between">
                <Label htmlFor="feature_telegram_notifications">Telegram Notificaciones</Label>
                <Switch
                  id="feature_telegram_notifications"
                  checked={formData.feature_telegram_notifications}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, feature_telegram_notifications: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="feature_google_chat_notifications">Google Chat Notificaciones</Label>
                <Switch
                  id="feature_google_chat_notifications"
                  checked={formData.feature_google_chat_notifications}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, feature_google_chat_notifications: checked })
                  }
                />
              </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="feature_wholesale_forms">Formularios Mayoristas</Label>
                <Switch
                  id="feature_wholesale_forms"
                  checked={formData.feature_wholesale_forms}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, feature_wholesale_forms: checked })
                  }
                />
              </div>

                <div className="flex items-center justify-between">
                  <Label htmlFor="feature_realtime_enabled">Tiempo real</Label>
                  <Switch
                    id="feature_realtime_enabled"
                    checked={formData.feature_realtime_enabled}
                    onCheckedChange={(checked) =>
                      setFormData({ ...formData, feature_realtime_enabled: checked })
                    }
                  />
                </div>

              <div className="flex items-center justify-between">
                <Label htmlFor="feature_multiple_businesses">Múltiples Negocios</Label>
                <Switch
                  id="feature_multiple_businesses"
                  checked={formData.feature_multiple_businesses}
                  onCheckedChange={(checked) =>
                    setFormData({ ...formData, feature_multiple_businesses: checked })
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

      <DeleteTenantDialog
        tenant={tenantToDelete}
        open={!!tenantToDelete}
        onOpenChange={(open) => !open && setTenantToDelete(null)}
      />

        {tenants.length === 0 && (
          <p className="text-center text-muted-foreground py-8">
            No hay tenants registrados aún
          </p>
        )}
    </TooltipProvider>
  )
}
