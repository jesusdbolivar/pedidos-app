'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { useForm, useFieldArray } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { formTemplateSchema, type FormTemplateFormData, type TimeSlotData } from '@/lib/validations/form'
import type { Product, FormField } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Loader2, Plus, Trash2, Eye } from 'lucide-react'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { FormFieldsBuilder } from './FormFieldsBuilder'
import { FormPreviewDialog } from './FormPreviewDialog'

interface FormBuilderProps {
  businessId: string
  businessSlug?: string
  products: Product[]
  existingForm?: any
  existingFields?: FormField[]
  isEditing?: boolean
}

export function FormBuilder({ businessId, businessSlug, products, existingForm, existingFields, isEditing = false }: FormBuilderProps) {
  const [isLoading, setIsLoading] = useState(false)
  const [fields, setFields] = useState<any[]>(existingFields || [])
  const [showPreview, setShowPreview] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const {
    register,
    handleSubmit,
    formState: { errors },
    control,
    watch,
    setValue,
  } = useForm({
    resolver: zodResolver(formTemplateSchema),
    defaultValues: existingForm ? {
      name: existingForm.name,
      slug: existingForm.slug,
      type: existingForm.type,
      delivery_min_hours: existingForm.delivery_min_hours,
      delivery_time_slots: existingForm.delivery_time_slots || [{ start: '07:00', end: '11:00' }, { start: '14:00', end: '19:00' }],
      wholesale_min_total_quantity: existingForm.wholesale_min_total_quantity,
      gdrive_folder_id: existingForm.gdrive_folder_id,
      is_active: existingForm.is_active,
    } : {
      type: 'normal' as const,
      delivery_min_hours: 72,
      delivery_time_slots: [{ start: '07:00', end: '11:00' }, { start: '14:00', end: '19:00' }],
      is_active: true,
    },
  })

  const { fields: timeSlots, append: appendTimeSlot, remove: removeTimeSlot } = useFieldArray({
    name: 'delivery_time_slots',
    control,
  })

  const formType = watch('type')
  const formName = watch('name')

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value
    setValue('name', name)
    if (!watch('slug')) {
      setValue('slug', generateSlug(name))
    }
  }

  const onSubmit = async (data: FormTemplateFormData) => {
    if (fields.length === 0) {
      toast.error('Agrega al menos un campo al formulario')
      return
    }

    // Validar si puede crear formularios mayoristas
    if (data.type === 'wholesale') {
      const { data: { user } } = await supabase.auth.getUser()
      if (user) {
        const { data: features } = await supabase
          .from('feature_flags')
          .select('feature_wholesale_forms')
          .eq('tenant_id', user.id)
          .single()

        if (!features?.feature_wholesale_forms) {
          toast.error('No tienes habilitada la funcionalidad de formularios mayoristas')
          return
        }
      }
    }

    // Validar restricciones de campos
    const datetimeFields = fields.filter(f => f.field_type === 'datetime-local')
    const fileFields = fields.filter(f => f.field_type === 'file')

    if (datetimeFields.length > 1) {
      toast.error('Solo puedes tener un campo de fecha y hora')
      return
    }

    if (fileFields.length > 1) {
      toast.error('Solo puedes tener un campo de archivo')
      return
    }

    setIsLoading(true)

    try {
      if (isEditing && existingForm) {
        // Actualizar formulario existente
        const { error: formError } = await supabase
          .from('form_templates')
          .update({
            name: data.name,
            type: data.type,
            slug: data.slug,
            delivery_min_hours: data.delivery_min_hours,
            delivery_time_slots: data.delivery_time_slots,
            wholesale_min_total_quantity: data.type === 'wholesale' ? data.wholesale_min_total_quantity : null,
            gdrive_folder_id: data.gdrive_folder_id || null,
            is_active: data.is_active,
          })
          .eq('id', existingForm.id)

        if (formError) throw formError

        // Eliminar campos existentes
        const { error: deleteError } = await supabase
          .from('form_fields')
          .delete()
          .eq('form_template_id', existingForm.id)

        if (deleteError) throw deleteError

        // Crear nuevos campos
        const fieldsToInsert = fields.map((field, index) => ({
          form_template_id: existingForm.id,
          section_name: field.section_name,
          field_type: field.field_type,
          field_label: field.field_label,
          field_name: field.field_name,
          is_required: field.is_required,
          order_index: index,
          placeholder: field.placeholder || null,
        }))

        const { error: fieldsError } = await supabase
          .from('form_fields')
          .insert(fieldsToInsert)

        if (fieldsError) throw fieldsError

        toast.success('Formulario actualizado exitosamente')
        router.push(`/dashboard/businesses/${businessId}/forms`)
        router.refresh()
      } else {
        // Crear formulario nuevo
        // Verificar límite de formularios
        const { data: { user } } = await supabase.auth.getUser()
        if (!user) throw new Error('No autenticado')

        const { data: features } = await supabase
          .from('feature_flags')
          .select('max_forms_per_business')
          .eq('tenant_id', user.id)
          .single()

        const { count: formCount } = await supabase
          .from('form_templates')
          .select('*', { count: 'exact', head: true })
          .eq('business_id', businessId)

        const maxForms = features?.max_forms_per_business || 10
        if (formCount !== null && formCount >= maxForms) {
          throw new Error(`Has alcanzado el límite de ${maxForms} formularios por negocio`)
        }

        const { data: formData, error: formError } = await supabase
          .from('form_templates')
          .insert({
            business_id: businessId,
            name: data.name,
            type: data.type,
            slug: data.slug,
            delivery_min_hours: data.delivery_min_hours,
            delivery_time_slots: data.delivery_time_slots,
            wholesale_min_total_quantity: data.type === 'wholesale' ? data.wholesale_min_total_quantity : null,
            gdrive_folder_id: data.gdrive_folder_id || null,
            is_active: data.is_active,
          })
          .select()
          .single()

        if (formError) throw formError

        // Crear campos del formulario
        const fieldsToInsert = fields.map((field, index) => ({
          form_template_id: formData.id,
          section_name: field.section_name,
          field_type: field.field_type,
          field_label: field.field_label,
          field_name: field.field_name,
          is_required: field.is_required,
          order_index: index,
          placeholder: field.placeholder || null,
        }))

        const { error: fieldsError } = await supabase
          .from('form_fields')
          .insert(fieldsToInsert)

        if (fieldsError) throw fieldsError

        toast.success('Formulario creado exitosamente')
        router.push(`/dashboard/businesses/${businessId}/forms`)
        router.refresh()
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : `Error al ${isEditing ? 'actualizar' : 'crear'} formulario`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        <Tabs defaultValue="config" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="config">Configuración</TabsTrigger>
            <TabsTrigger value="fields">Campos</TabsTrigger>
            <TabsTrigger value="preview">Vista Previa</TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Configuración General</CardTitle>
                <CardDescription>Define las propiedades básicas del formulario</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nombre del Formulario *</Label>
                    <Input
                      id="name"
                      placeholder="Pedido Regular"
                      {...register('name')}
                      onChange={handleNameChange}
                    />
                    {errors.name && (
                      <p className="text-sm text-red-500">{errors.name.message}</p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="slug">Slug (URL) *</Label>
                    <Input
                      id="slug"
                      placeholder="pedido-regular"
                      {...register('slug')}
                    />
                    {errors.slug && (
                      <p className="text-sm text-red-500">{errors.slug.message}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      URL: /f/{businessSlug || 'negocio'}/{watch('slug') || 'tu-slug'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="type">Tipo de Formulario *</Label>
                    <Select
                      value={watch('type')}
                      onValueChange={(value: any) => setValue('type', value)}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="normal">Normal</SelectItem>
                        <SelectItem value="wholesale">Por Mayor</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="delivery_min_hours">Horas Mínimas de Anticipación *</Label>
                    <Input
                      id="delivery_min_hours"
                      type="number"
                      min="1"
                      {...register('delivery_min_hours')}
                    />
                    {errors.delivery_min_hours && (
                      <p className="text-sm text-red-500">{errors.delivery_min_hours.message}</p>
                    )}
                  </div>
                </div>

                {formType === 'wholesale' && (
                  <div className="space-y-2">
                    <Label htmlFor="wholesale_min_total_quantity">Cantidad Mínima Total de Productos</Label>
                    <Input
                      id="wholesale_min_total_quantity"
                      type="number"
                      min="1"
                      placeholder="10"
                      {...register('wholesale_min_total_quantity')}
                    />
                    <p className="text-xs text-muted-foreground">
                      Cantidad mínima total que debe ordenar el cliente
                    </p>
                  </div>
                )}

                <div className="flex items-center space-x-2">
                  <Switch
                    id="is_active"
                    checked={watch('is_active')}
                    onCheckedChange={(checked) => setValue('is_active', checked)}
                  />
                  <Label htmlFor="is_active">Formulario activo</Label>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Horarios de Entrega</CardTitle>
                <CardDescription>Define los bloques de horarios disponibles</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {watch('delivery_time_slots')?.map((slot: any, index: number) => (
                  <div key={index} className="flex items-end gap-4">
                    <div className="flex-1 space-y-2">
                      <Label>Inicio</Label>
                      <Input
                        type="time"
                        value={slot.start}
                        onChange={(e) => {
                          const slots = [...watch('delivery_time_slots')]
                          slots[index].start = e.target.value
                          setValue('delivery_time_slots', slots)
                        }}
                      />
                    </div>
                    <div className="flex-1 space-y-2">
                      <Label>Fin</Label>
                      <Input
                        type="time"
                        value={slot.end}
                        onChange={(e) => {
                          const slots = [...watch('delivery_time_slots')]
                          slots[index].end = e.target.value
                          setValue('delivery_time_slots', slots)
                        }}
                      />
                    </div>
                    <Button
                      type="button"
                      variant="destructive"
                      size="icon"
                      onClick={() => {
                        const slots = watch('delivery_time_slots').filter((_, i) => i !== index)
                        setValue('delivery_time_slots', slots)
                      }}
                      disabled={watch('delivery_time_slots').length === 1}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setValue('delivery_time_slots', [
                      ...watch('delivery_time_slots'),
                      { start: '09:00', end: '13:00' }
                    ])
                  }}
                >
                  <Plus className="mr-2 h-4 w-4" />
                  Agregar Horario
                </Button>
                {errors.delivery_time_slots && (
                  <p className="text-sm text-red-500">
                    {errors.delivery_time_slots.message as string}
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="fields">
            <FormFieldsBuilder fields={fields} setFields={setFields} />
          </TabsContent>

          <TabsContent value="preview">
            <Card>
              <CardHeader>
                <CardTitle>Vista Previa</CardTitle>
                <CardDescription>
                  Así verán el formulario tus clientes
                </CardDescription>
              </CardHeader>
              <CardContent>
                <Button
                  type="button"
                  onClick={() => setShowPreview(true)}
                  disabled={fields.length === 0}
                >
                  <Eye className="mr-2 h-4 w-4" />
                  Ver Vista Previa
                </Button>
                {fields.length === 0 && (
                  <p className="text-sm text-muted-foreground mt-2">
                    Agrega campos en la pestaña "Campos" para ver la vista previa
                  </p>
                )}
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <div className="flex justify-end gap-4">
          <Button
            type="button"
            variant="outline"
            onClick={() => router.back()}
            disabled={isLoading}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isLoading}>
            {isLoading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Crear Formulario
          </Button>
        </div>
      </form>

      <FormPreviewDialog
        open={showPreview}
        onOpenChange={setShowPreview}
        formData={{
          name: formName || 'Vista Previa',
          fields: fields,
          products: products,
        }}
      />
    </>
  )
}
