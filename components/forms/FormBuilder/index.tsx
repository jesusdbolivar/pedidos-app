'use client'

import { useState, useCallback, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { formTemplateSchema, stripHtml, type FormTemplateFormData, type TimeSlotData } from '@/lib/validations/form'
import type { Product, FormField } from '@/types/database'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Badge } from '@/components/ui/badge'
import { RichTextEditor } from '@/components/ui/rich-text-editor'
import { Loader2, Trash2, Eye, Lock, ChevronDown, Paintbrush, Pencil, X, Youtube } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import type { CustomCardTemplate } from '@/types/database'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'
import { FormFieldsBuilder } from './FormFieldsBuilder'
import { FormPreviewDialog } from './FormPreviewDialog'
import { LockedFieldPreview } from './LockedFieldPreview'
import { PromoImagesEditor } from '../PromoImagesEditor'
import { DEFAULT_CONTACT_SECTION } from '@/lib/constants/default-form-fields'
import { CardTemplateMiniature } from './CardTemplateMiniature'
import Link from 'next/link'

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
  const [promoUrls, setPromoUrls] = useState<string[]>((existingForm as any)?.promo_image_urls || [])
  // Excluir campos bloqueados al editar (solo mostrar los personalizados)
  const [fields, setFields] = useState<any[]>(existingFields?.filter(f => !f.is_locked) || [])
  const [showPreview, setShowPreview] = useState(false)
  const [isContactSectionOpen, setIsContactSectionOpen] = useState(false)
  const [isSlugManuallyEdited, setIsSlugManuallyEdited] = useState(!!existingForm?.slug)
  const [customCardTemplate, setCustomCardTemplate] = useState<CustomCardTemplate | null>(
    (existingForm?.custom_card_template as CustomCardTemplate) ?? null
  )
  const [isDeletingTemplate, setIsDeletingTemplate] = useState(false)
  const router = useRouter()
  const supabase = createClient()

  const handleDeleteCustomTemplate = async () => {
    if (!existingForm?.id) return
    if (!confirm('¿Estás seguro de eliminar el diseño personalizado? Esta acción no se puede deshacer.')) return
    setIsDeletingTemplate(true)
    try {
      const { error } = await supabase
        .from('form_templates')
        .update({ custom_card_template: null })
        .eq('id', existingForm.id)
      if (error) throw error
      setCustomCardTemplate(null)
      toast.success('Diseño personalizado eliminado')
    } catch {
      toast.error('Error al eliminar el diseño')
    } finally {
      setIsDeletingTemplate(false)
    }
  }

  const {
    register,
    handleSubmit,
    formState: { errors },
    watch,
    setValue,
    setError,
    clearErrors,
    reset,
  } = useForm({
    resolver: zodResolver(formTemplateSchema),
    defaultValues: existingForm ? {
      name: existingForm.name,
      description: existingForm.description,
      slug: existingForm.slug,
      type: existingForm.type,
      delivery_min_hours: existingForm.delivery_min_hours,
      // delivery_time_slots removed; schedule defined per-day
      delivery_time_by_day: existingForm.delivery_time_by_day || {},
      delivery_date_type: existingForm?.delivery_date_type || 'date',
      wholesale_min_total_quantity: existingForm.wholesale_min_total_quantity,
      gdrive_folder_id: existingForm.gdrive_folder_id,
      delivery_price: existingForm.delivery_price || 0,
      show_payment_proof: existingForm.show_payment_proof ?? true,
      is_active: existingForm.is_active,
      default_view_mode: existingForm.default_view_mode ?? 'grid',
      status: existingForm.status ?? 'open',
      auto_close_by_schedule: existingForm.auto_close_by_schedule ?? false,
      whatsapp_message_template: existingForm.whatsapp_message_template || 'Hola {customer_name}, \n\nTe contactamos sobre tu pedido #{order_number} programado para el {delivery_date}.\n\nPuedes ver el estado de tu pedido aquí: {tracking_link}\n\n¿Tienes alguna pregunta?',
    } : {
      type: 'normal' as const,
      delivery_min_hours: 0,
      // delivery_time_slots removed; schedule defined per-day
      delivery_time_by_day: {},
      delivery_date_type: 'date' as const,
      delivery_price: 0,
      show_payment_proof: true,
      is_active: true,
      default_view_mode: 'grid' as const,
      status: 'open' as const,
      auto_close_by_schedule: false,
      whatsapp_message_template: 'Hola {customer_name}, \n\nTe contactamos sobre tu pedido #{order_number} programado para el {delivery_date}.\n\nPuedes ver el estado de tu pedido aquí: {tracking_link}\n\n¿Tienes alguna pregunta?',
      description: '',
    },
  })

  

  const formType = watch('type')
  const formName = watch('name')
  const deliveryDateType = watch('delivery_date_type')

  // when switching to "date" only mode, reset the anticipation hours field
  useEffect(() => {
    if (deliveryDateType === 'date') {
      setValue('delivery_min_hours', 0)
    }
  }, [deliveryDateType, setValue])

  // Memoized handlers for Select components to avoid unstable inline callbacks
  const handleTypeChange = useCallback((value: any) => setValue('type', value), [setValue])
  const handleDefaultViewModeChange = useCallback((value: any) => setValue('default_view_mode', value), [setValue])
  const handleDeliveryDateTypeChange = useCallback((value: any) => setValue('delivery_date_type', value), [setValue])
  const handleStatusChange = useCallback((value: 'open' | 'busy' | 'closed') => setValue('status', value), [setValue])
  const handlePromoUrlsChange = useCallback((urls: string[]) => setPromoUrls(urls), [setPromoUrls])

  const descriptionHtml = watch('description') || ''
  // reuse shared helper to ensure client and schema count match
  const descriptionCount = stripHtml(descriptionHtml).length

  const DAY_LIST = [
    { key: 'monday', label: 'Lun' },
    { key: 'tuesday', label: 'Mar' },
    { key: 'wednesday', label: 'Mié' },
    { key: 'thursday', label: 'Jue' },
    { key: 'friday', label: 'Vie' },
    { key: 'saturday', label: 'Sáb' },
    { key: 'sunday', label: 'Dom' },
  ] as const

  const [deliveryTimeByDay, setDeliveryTimeByDay] = useState<Record<string, TimeSlotData[]>>(() => {
    // prefer explicit per-day schedule saved in form; otherwise keep empty
    return (existingForm?.delivery_time_by_day as Record<string, TimeSlotData[]>) || {}
  })

  const [showScheduleModal, setShowScheduleModal] = useState(false)
  const activeDaysCount = Object.keys(deliveryTimeByDay || {}).length

  const updateDaySlot = (day: string, index: number, field: 'start' | 'end', value: string) => {
    setDeliveryTimeByDay((prev) => {
      const next = { ...(prev || {}) }
      const arr = next[day] ? [...next[day]] : []
      arr[index] = { ...(arr[index] || { start: '08:00', end: '12:00' }), [field]: value }

      const toMin = (t: string) => { const [h, m] = (t || '00:00').split(':').map(Number); return h * 60 + m }

      // Validate only the slot being edited (index). If start or end is missing, allow (user typing).
      const cur = arr[index]
      // only validate the slot being edited when it has two valid HH:mm endpoints
      const validTime = (t: string) => /^([01]?\d|2[0-3]):[0-5]\d$/.test(t)
      if (cur && validTime(cur.start) && validTime(cur.end)) {
        const sStart = toMin(cur.start)
        const sEnd = toMin(cur.end)
        if (sEnd <= sStart) {
          setError('delivery_time_by_day', { type: 'manual', message: 'La hora de fin debe ser posterior a la de inicio' })
          return prev || {}
        }
      }
      // if no issues were set earlier, clear any previous errors everywhere
      clearErrors && clearErrors()
      // if exactly two fully-defined slots exist with valid times, ensure they don't overlap
      if (arr.length === 2) {
        const [a, b] = arr
        if (a && validTime(a.start) && validTime(a.end) && b && validTime(b.start) && validTime(b.end)) {
          const aStart = toMin(a.start)
          const aEnd = toMin(a.end)
          const bStart = toMin(b.start)
          const bEnd = toMin(b.end)
          // overlap if a starts before b ends AND b starts before a ends
          if (aStart < bEnd && bStart < aEnd) {
            setError('delivery_time_by_day', { type: 'manual', message: 'Las franjas se solapan' })
            return prev || {}
          }
        }
      }

      next[day] = arr
      // keep react-hook-form in sync so zod resolver sees updates
      setValue('delivery_time_by_day', next)
      return next
    })
  }

  const addSlotToDay = (day: string) => {
    setDeliveryTimeByDay((prev) => {
      const next = { ...(prev || {}) }
      const arr = next[day] ? [...next[day]] : []
      if (arr.length >= 2) {
        // keep form value in sync even if we bail out
        setValue('delivery_time_by_day', next)
        return next
      }

      const toMin = (t: string) => { const [h, m] = (t || '00:00').split(':').map(Number); return h * 60 + m }
      // Suggest a non-overlapping slot: after last end or default 14:00-16:00
      let suggestedStart = 14 * 60
      if (arr.length > 0) {
        const last = arr[arr.length - 1]
        suggestedStart = Math.min(toMin(last.end) + 60, 22 * 60)
      }
      const suggestedEnd = Math.min(suggestedStart + 120, 23 * 60 + 59)
      arr.push({ start: `${String(Math.floor(suggestedStart/60)).padStart(2,'0')}:${String(suggestedStart%60).padStart(2,'0')}`, end: `${String(Math.floor(suggestedEnd/60)).padStart(2,'0')}:${String(suggestedEnd%60).padStart(2,'0')}` })
      next[day] = arr
      setValue('delivery_time_by_day', next)
      return next
    })
  }

  const removeSlotFromDay = (day: string, index: number) => {
    setDeliveryTimeByDay((prev) => {
      const next = { ...(prev || {}) }
      const arr = next[day] ? [...next[day]] : []
      if (arr.length <= 1) {
        delete next[day]
        setValue('delivery_time_by_day', next)
        return next
      }
      arr.splice(index, 1)
      next[day] = arr
      setValue('delivery_time_by_day', next)
      return next
    })
  }

  const toggleDayActive = (day: string, active: boolean) => {
    setDeliveryTimeByDay((prev) => {
      const next = { ...(prev || {}) }
      if (active) {
        // If enabling the day, ensure it has a single default time slot
        if (!next[day] || !Array.isArray(next[day]) || next[day].length === 0) {
          next[day] = [{ start: '08:00', end: '12:00' }]
        }
      } else {
        delete next[day]
      }
+      setValue('delivery_time_by_day', next)
      return next
    })
  }

  const generateSlug = (name: string) => {
    return name
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '')
  }

  const checkSlugExists = async (slug: string, businessId: string, existingFormId?: string): Promise<boolean> => {
    const query = supabase
      .from('form_templates')
      .select('id')
      .eq('business_id', businessId)
      .eq('slug', slug)

    // Si estamos editando, excluir el formulario actual
    if (existingFormId) {
      query.neq('id', existingFormId)
    }

    const { data } = await query
    return data !== null && data.length > 0
  }

  const handleNameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const name = e.target.value
    setValue('name', name)
    if (!isSlugManuallyEdited) {
      setValue('slug', generateSlug(name))
    }
  }

  const handleSlugChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const slug = e.target.value
    setValue('slug', slug)
    setIsSlugManuallyEdited(true)
  }

  const onSubmit = async (data: FormTemplateFormData) => {
    console.log('onSubmit called', data)
    // Los campos fijos siempre están presentes, los personalizados son opcionales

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

    // Validar que el diseño custom exista si el modo es 'custom'
    if (data.default_view_mode === 'custom' && !customCardTemplate) {
      toast.error('Debes diseñar la tarjeta personalizada antes de guardar con este modo de vista.')
      return
    }

    setIsLoading(true)

    try {
      if (isEditing && existingForm) {
        // Actualizar formulario existente
        // Verificar si el slug ya existe (excluyendo el formulario actual)
        const slugExists = await checkSlugExists(data.slug, businessId, existingForm.id)
        if (slugExists) {
          console.warn('slug conflict detected', data.slug)
          toast.error(`Ya existe otro formulario con el slug "${data.slug}". Por favor, usa un nombre diferente.`)
          setIsLoading(false)
          return
        }

        const { error: formError } = await supabase
          .from('form_templates')
          .update({
            name: data.name,
            description: data.description || null,
            type: data.type,
            slug: data.slug,
            delivery_min_hours: data.delivery_min_hours,
                        // only include days with slots; omitted keys mean closed days
            delivery_time_by_day: (() => {
              const clean: Record<string, TimeSlotData[]> = {}
              for (const [d, slots] of Object.entries(deliveryTimeByDay || {})) {
                if (Array.isArray(slots) && slots.length > 0) {
                  clean[d] = slots
                }
              }
              return Object.keys(clean).length ? clean : null
            })(),
            delivery_date_type: data.delivery_date_type,
            wholesale_min_total_quantity: data.type === 'wholesale' ? data.wholesale_min_total_quantity : null,
            gdrive_folder_id: data.gdrive_folder_id || null,
            delivery_price: data.delivery_price,
            show_payment_proof: data.show_payment_proof,
            is_active: data.is_active,
            default_view_mode: data.default_view_mode,
            whatsapp_message_template: data.whatsapp_message_template,
            status: data.status,
            auto_close_by_schedule: data.auto_close_by_schedule,
          })
          .eq('id', existingForm.id)

        if (formError) throw formError

        // Remove any validation errors, sync form values and local schedule state
        clearErrors && clearErrors()
        reset && reset(data)
        setDeliveryTimeByDay(data.delivery_time_by_day || {})
        const { error: deleteError } = await supabase
          .from('form_fields')
          .delete()
          .eq('form_template_id', existingForm.id)
          .eq('is_locked', false)

        if (deleteError) throw deleteError

        // Crear nuevos campos personalizados
        const fieldsToInsert = fields.map((field, index) => ({
          form_template_id: existingForm.id,
          section_name: field.section_name,
          field_type: field.field_type,
          field_label: field.field_label,
          field_name: field.field_name,
          is_required: field.is_required,
          order_index: index + 100, // Offset para que vayan después de los fijos
          placeholder: field.placeholder || null,
          is_locked: false,
          is_conditional: false
        }))

        const { error: fieldsError } = await supabase
          .from('form_fields')
          .insert(fieldsToInsert)

        if (fieldsError) throw fieldsError

        console.log('update result', formError)
        toast.success('Formulario actualizado exitosamente')
        // cuando se edita un formulario, dejamos al usuario en la misma página
        // y confiamos en que utilizará el botón "Cancelar" o el back del navegador
        // para regresar a la lista. Anteriormente hacíamos push/refresh aquí.
        // router.push(`/dashboard/businesses/${businessId}/forms`)
        // router.refresh()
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

        const maxForms = features?.max_forms_per_business ?? 10
        if (maxForms !== 0 && formCount !== null && formCount >= maxForms) {
          throw new Error(`Has alcanzado el límite de ${maxForms} formularios por negocio`)
        }

        // Verificar si el slug ya existe
        const slugExists = await checkSlugExists(data.slug, businessId)
        if (slugExists) {
          toast.error(`Ya existe un formulario con el slug "${data.slug}". Por favor, usa un nombre diferente.`)
          setIsLoading(false)
          return
        }

        const { data: formData, error: formError } = await supabase
          .from('form_templates')
          .insert({
            business_id: businessId,
            name: data.name,
            description: data.description || null,
            type: data.type,
            slug: data.slug,
            delivery_min_hours: data.delivery_min_hours,
                        // only include days with slots; omitted keys mean closed days
            delivery_time_by_day: (() => {
              const clean: Record<string, TimeSlotData[]> = {}
              for (const [d, slots] of Object.entries(deliveryTimeByDay || {})) {
                if (Array.isArray(slots) && slots.length > 0) {
                  clean[d] = slots
                }
              }
              return Object.keys(clean).length ? clean : null
            })(),
            delivery_date_type: data.delivery_date_type,
            wholesale_min_total_quantity: data.type === 'wholesale' ? data.wholesale_min_total_quantity : null,
            gdrive_folder_id: data.gdrive_folder_id || null,
            delivery_price: data.delivery_price,
            promo_image_urls: promoUrls.filter((u) => u && u.trim() !== '') ,
            default_view_mode: data.default_view_mode,
            show_payment_proof: data.show_payment_proof,
            is_active: data.is_active,
            whatsapp_message_template: data.whatsapp_message_template,
            status: data.status,
            auto_close_by_schedule: data.auto_close_by_schedule,
          })
          .select()
          .single()

        if (formError) throw formError

        clearErrors && clearErrors()
        setDeliveryTimeByDay(data.delivery_time_by_day || {})

        // 2. Crear campos PERSONALIZADOS del usuario
        const fieldsToInsert = fields.map((field, index) => ({
          form_template_id: formData.id,
          section_name: field.section_name,
          field_type: field.field_type,
          field_label: field.field_label,
          field_name: field.field_name,
          is_required: field.is_required,
          order_index: index + 100, // Offset para que vayan después de los fijos
          placeholder: field.placeholder || null,
          is_locked: false,
          is_conditional: false
        }))

        const { error: fieldsError } = await supabase
          .from('form_fields')
          .insert(fieldsToInsert)

        if (fieldsError) throw fieldsError

        console.log('insert result', formData)
        toast.success('Formulario creado exitosamente')
        router.push(`/dashboard/businesses/${businessId}/forms`)
        router.refresh()
      }
    } catch (_error) {
      toast.error(_error instanceof Error ? _error.message : `Error al ${isEditing ? 'actualizar' : 'crear'} formulario`)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <>
      <div>
        <PromoImagesEditor
          formId={(existingForm as any)?.id}
          initialUrls={(existingForm as any)?.promo_image_urls || promoUrls}
          onChange={handlePromoUrlsChange}
        />
      </div>
      <form onSubmit={handleSubmit(onSubmit, (errs) => { console.log('validation errors', errs); toast.error('Si has habilitado la opción de cierre automático por horario, asegúrate de haber definido almenos un horario de atención'); })} className="space-y-6">
        <Tabs defaultValue="config" className="w-full">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="config">Configuración</TabsTrigger>
            <TabsTrigger value="fields">Campos</TabsTrigger>
            <TabsTrigger value="preview">Vista Previa</TabsTrigger>
          </TabsList>

          <TabsContent value="config" className="space-y-4">
            {/* Card 1 — Identidad del formulario */}
            <Card>
              <CardHeader>
                <CardTitle>Identidad del formulario</CardTitle>
                <CardDescription>Define las propiedades básicas del formulario</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    <Label htmlFor="slug">Link del formulario (URL) *</Label>
                    <Input
                      id="slug"
                      placeholder="pedido-regular"
                      {...register('slug')}
                      onChange={handleSlugChange}
                    />
                    {errors.slug && (
                      <p className="text-sm text-red-500">{errors.slug.message}</p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      URL: /f/{businessSlug || 'negocio'}/{watch('slug') || 'tu-slug'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                    <Label htmlFor="type">Tipo de Formulario *</Label>
                      <Link href="https://youtu.be/hPROgD-9QwA?t=723" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                        <Youtube className="h-5 w-5 text-red-600" />
                      </Link>
                    </div>
                    <Select
                      value={watch('type')}
                      onValueChange={handleTypeChange}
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
                    <div className="flex items-center gap-2">
                    <Label htmlFor="default_view_mode">Vista por defecto</Label>
                    <Link href="https://youtu.be/S7xLzbA2hmo?t=1226" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                      <Youtube className="h-5 w-5 text-red-600" />
                    </Link>
                  </div>
                    <Select
                      value={watch('default_view_mode')}
                      onValueChange={handleDefaultViewModeChange}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="grid">Cuadrícula</SelectItem>
                        <SelectItem value="list">Lista</SelectItem>
                        <SelectItem value="custom">Personalizado</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <AnimatePresence>
                  {watch('default_view_mode') === 'custom' && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: 'auto' }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.2 }}
                      className="overflow-hidden"
                    >
                      <div className="rounded-lg border bg-muted/30 p-4 space-y-3">
                        {customCardTemplate ? (
                          <>
                            <p className="text-sm text-muted-foreground">Diseño personalizado guardado:</p>
                            <CardTemplateMiniature template={customCardTemplate} product={products[0]} />
                            <div className="flex gap-2">
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => router.push(`/dashboard/businesses/${businessId}/forms/${existingForm.id}/card-builder`)}
                              >
                                <Pencil className="mr-2 h-4 w-4" />
                                Editar diseño
                              </Button>
                              <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:text-destructive hover:bg-destructive/10"
                                onClick={handleDeleteCustomTemplate}
                                disabled={isDeletingTemplate}
                              >
                                {isDeletingTemplate ? (
                                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                ) : (
                                  <X className="mr-2 h-4 w-4" />
                                )}
                                Eliminar diseño
                              </Button>
                            </div>
                          </>
                        ) : (
                          <>
                            <p className="text-sm text-muted-foreground">
                              Diseña cómo se verán las tarjetas de productos en la vista pública.
                            </p>
                            <Button
                              type="button"
                              variant="outline"
                              size="sm"
                              disabled={!isEditing || !existingForm?.id}
                              onClick={() => existingForm?.id && router.push(`/dashboard/businesses/${businessId}/forms/${existingForm.id}/card-builder`)}
                              title={!isEditing || !existingForm?.id ? 'Primero guarda el formulario' : undefined}
                            >
                              <Paintbrush className="mr-2 h-4 w-4" />
                              Diseñar tarjeta
                            </Button>
                            {(!isEditing || !existingForm?.id) && (
                              <p className="text-xs text-amber-600">Primero guarda el formulario para habilitar el diseñador.</p>
                            )}
                          </>
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                    <Label htmlFor="description">Descripción (opcional)</Label>
                    <Link href="https://youtu.be/S7xLzbA2hmo?t=1002" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                      <Youtube className="h-5 w-5 text-red-600" />
                    </Link>
                  </div>
                  <RichTextEditor
                    value={watch('description') || ''}
                    onChange={(html) => {
                      const plain = stripHtml(html)
                      if (plain.length <= 2000) {
                        setValue('description', html)
                      }
                    }}
                    placeholder="Descripción breve del formulario para tus clientes"
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {descriptionCount}/2000 caracteres
                  </p>
                  {errors.description && (
                    <p className="text-sm text-red-500">{errors.description.message}</p>
                  )}
                  <p className="text-xs text-muted-foreground">
                    Puedes usar negrita, cursiva, subrayado, enlaces e imágenes
                  </p>
                </div>
              </CardContent>
            </Card>

            {/* Card 2 — Entrega y pedidos */}
            <Card>
              <CardHeader>
                <CardTitle>Entrega y pedidos</CardTitle>
                <CardDescription>Configura las opciones de entrega y cantidades mínimas</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="delivery_date_type">Tipo de Fecha de Entrega</Label>
                    <Select
                      value={watch('delivery_date_type')}
                      onValueChange={handleDeliveryDateTypeChange}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="datetime">Fecha y Hora</SelectItem>
                        <SelectItem value="date">Solo Fecha</SelectItem>
                      </SelectContent>
                    </Select>
                    <p className="text-xs text-muted-foreground">
                      Elige si los clientes deben seleccionar fecha y hora, o solo la fecha de entrega.
                    </p>
                  </div>

                  {watch('delivery_date_type') === 'datetime' && (
                    <div className="space-y-2">
                      <Label htmlFor="delivery_min_hours">Horas Mínimas de Anticipación *</Label>
                      <Input
                        id="delivery_min_hours"
                        type="number"
                        min="0"
                        {...register('delivery_min_hours')}
                      />
                      {errors.delivery_min_hours && (
                        <p className="text-sm text-red-500">{errors.delivery_min_hours.message}</p>
                      )}
                    </div>
                  )}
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
                  <div className="space-y-2">
                    <Label htmlFor="delivery_price">Precio del Domicilio (Opcional)</Label>
                    <div className="flex items-center gap-2">
                      <span className="text-muted-foreground">$</span>
                      <Input
                        id="delivery_price"
                        type="number"
                        min="0"
                        step="100"
                        placeholder="5000"
                        {...register('delivery_price')}
                      />
                    </div>
                    {(watch('delivery_price') as number) > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Formato: ${Number(watch('delivery_price')).toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })}
                      </p>
                    )}
                    <p className="text-xs text-muted-foreground">
                      Si ofrece servicio de domicilio, ingrese el costo. Si no aplica, deje en 0.
                    </p>
                    {errors.delivery_price && (
                      <p className="text-sm text-red-500">{errors.delivery_price.message}</p>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Card 3 — Comunicación */}
            <Card>
              <CardHeader>
                <CardTitle>Comunicación</CardTitle>
                <CardDescription>Configura los mensajes y comprobantes para tus clientes</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                  <div className="space-y-2">
                    <div className="flex items-center gap-2">
                      <Label htmlFor="whatsapp_message_template">Mensaje de WhatsApp</Label>
                      <Link href="https://youtu.be/hPROgD-9QwA?t=2080" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                        <Youtube className="h-5 w-5 text-red-600" />
                      </Link>
                    </div>
                  <Textarea
                    id="whatsapp_message_template"
                    rows={5}
                    placeholder="Hola {customer_name}, &#10;&#10;Te contactamos sobre tu pedido #{order_number} programado para el {delivery_date}.&#10;&#10;Puedes ver el estado de tu pedido aquí: {tracking_link}&#10;&#10;¿Tienes alguna pregunta?"
                    {...register('whatsapp_message_template')}
                  />
                  <p className="text-xs text-muted-foreground">
                    Variables disponibles: {'{customer_name}'}, {'{order_number}'}, {'{delivery_date}'}, {'{tracking_link}'}
                  </p>
                </div>

                <div className="flex items-center space-x-2">
                  <Switch
                    id="show_payment_proof"
                    checked={watch('show_payment_proof')}
                    onCheckedChange={(checked) => setValue('show_payment_proof', checked)}
                  />
                  <Label htmlFor="show_payment_proof">
                    Mostrar campo de comprobante de pago
                  </Label>
                </div>
              </CardContent>
            </Card>

            {/* Card 4 — Estado y disponibilidad */}
            <Card>
              <CardHeader>
                <CardTitle>Estado y disponibilidad</CardTitle>
                <CardDescription>Controla cuándo está disponible tu formulario para recibir pedidos</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="flex items-center space-x-2">
                  <Switch
                    id="is_active"
                    checked={watch('is_active')}
                    onCheckedChange={(checked) => setValue('is_active', checked)}
                  />
                  <Label htmlFor="is_active">Formulario activo</Label>
                </div>

                {/* Control 1: Estado manual */}
                <div className="space-y-2">
                  <Label htmlFor="status">Estado manual</Label>
                  <Select
                    value={watch('status')}
                    onValueChange={handleStatusChange}
                  >
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="open">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-green-500" />
                          Abierto — aceptando pedidos
                        </span>
                      </SelectItem>
                      <SelectItem value="busy">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-orange-500" />
                          Ocupado — sin nuevos pedidos por ahora
                        </span>
                      </SelectItem>
                      <SelectItem value="closed">
                        <span className="flex items-center gap-2">
                          <span className="h-2.5 w-2.5 rounded-full bg-red-500" />
                          Cerrado — no se aceptan pedidos
                        </span>
                      </SelectItem>
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">
                    Puedes cerrar o pausar manualmente tu formulario en cualquier momento independientemente del horario.
                  </p>
                </div>

                {/* Control 2: Cierre automático por horario */}
                <div className="space-y-2">
                  <div className="flex items-center space-x-2">
                    <Switch
                      id="auto_close_by_schedule"
                      checked={watch('auto_close_by_schedule')}
                      onCheckedChange={(checked) => setValue('auto_close_by_schedule', checked)}
                    />
                    <div className="flex items-center gap-2">
                      <Label htmlFor="auto_close_by_schedule">
                        Cerrar automáticamente según el horario de entrega y los días disponibles
                      </Label>
                      <Link href="https://youtu.be/S7xLzbA2hmo?t=1123" target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                        <Youtube className="h-5 w-5 text-red-600" />
                      </Link>
                    </div>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Cuando está activado y el estado es &quot;Abierto&quot;, el formulario se cerrará automáticamente fuera de los bloques horarios definidos arriba y fuera de los días disponibles.
                  </p>
                </div>

                {/* Control 3: Días disponibles — edición por día con hasta 2 franjas */}
                {watch('auto_close_by_schedule') && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <div>
                        <Label>Días disponibles y franjas por día</Label>
                        <p className="text-xs text-muted-foreground">
                          Habilita los días y define hasta dos franjas horarias por día.
                        </p>
                        <div className="flex items-center gap-3 pt-2">
                          <Button type="button" variant="outline" size="sm" className='cursor-pointer' onClick={() => setShowScheduleModal(true)}>
                            Configurar horarios
                          </Button>
                          {activeDaysCount > 0 && (
                            <p className="text-xs text-muted-foreground">{activeDaysCount} días activos</p>
                          )}
                        </div>
                      </div>
                    </div>

                    <Dialog open={showScheduleModal} onOpenChange={setShowScheduleModal}>
                      <DialogContent className="max-w-3xl">
                        <DialogHeader>
                          <DialogTitle>Configurar días y franjas</DialogTitle>
                        </DialogHeader>

                        <div className="space-y-3 mt-3">
                          {DAY_LIST.map(({ key, label }) => {
                            const slots = deliveryTimeByDay?.[key] || []
                            const isActive = Array.isArray(slots) && slots.length > 0
                            return (
                              <div key={key} className="mb-4">
                                <div className="flex items-center justify-between">
                                  <div className="flex items-center gap-2">
                                    <div className="w-12 font-medium">{label}</div>
                                    <Switch
                                      id={`day_${key}`}
                                      checked={isActive}
                                      onCheckedChange={(checked) => toggleDayActive(key, checked as boolean)}
                                    />
                                  </div>
                                </div>

                                <div className="mt-2 space-y-2">
                                  {slots.map((s, idx) => (
                                    <div key={idx} className="flex items-center gap-2">
                                      <div className="flex flex-col">
                                        <div className="text-xs text-muted-foreground">Inicio</div>
                                        <Input
                                          type="time"
                                          step="900"
                                          value={s?.start || ''}
                                          onChange={(_e) => updateDaySlot(key, idx, 'start', e.target.value)}
                                          disabled={!isActive}
                                          className="w-full"
                                        />
                                      </div>
                                      <div className="flex flex-col">
                                        <div className="text-xs text-muted-foreground">Fin</div>
                                        <Input
                                          type="time"
                                          step="900"
                                          value={s?.end || ''}
                                          onChange={(_e) => updateDaySlot(key, idx, 'end', e.target.value)}
                                          disabled={!isActive}
                                          className="w-full"
                                        />
                                      </div>
                                      {isActive && (
                                        <Button
                                          type="button"
                                          variant="destructive"
                                          size="sm"
                                          onClick={() => removeSlotFromDay(key, idx)}
                                        >
                                          <Trash2 className="h-4 w-4" />
                                        </Button>
                                      )}
                                    </div>
                                  ))}

                                  <div className="flex items-center gap-2">
                                    {isActive && slots.length < 2 && (
                                      <Button type="button" variant="outline" size="sm" onClick={() => addSlotToDay(key)}>
                                        Agregar franja
                                      </Button>
                                    )}
                                  </div>
                                </div>
                              </div>
                            )
                          })}
                        </div>

                        <div className="flex justify-end mt-4">
                          <Button onClick={() => setShowScheduleModal(false)}>Cerrar</Button>
                        </div>
                      </DialogContent>
                    </Dialog>
                  </div>
                )}
              </CardContent>
            </Card>

            {/* Global time slots removed — schedule is configured per-day via `delivery_time_by_day` */}
          </TabsContent>

          <TabsContent value="fields">
            {/* SECCIÓN FIJA - NO EDITABLE - COLAPSABLE */}
            <Collapsible
              open={isContactSectionOpen}
              onOpenChange={setIsContactSectionOpen}
              className="mb-6"
            >
              <Card className="border-2 border-blue-500 bg-blue-50/50">
                <CardHeader className="pb-3">
                  <CollapsibleTrigger className="w-full hover:bg-blue-100/50 rounded-md p-2 -m-2 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Lock className="h-5 w-5 text-blue-600" />
                        <CardTitle className="text-xl">
                          {DEFAULT_CONTACT_SECTION.section_name}
                        </CardTitle>
                        <Badge variant="secondary" className="bg-blue-600 text-white">
                          Sección Fija
                        </Badge>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-muted-foreground">
                          {isContactSectionOpen ? 'Ocultar' : 'Mostrar'}
                        </span>
                        <ChevronDown
                          className={`h-5 w-5 text-blue-600 transition-transform duration-200 ${isContactSectionOpen ? 'transform rotate-180' : ''
                            }`}
                        />
                      </div>
                    </div>
                  </CollapsibleTrigger>
                </CardHeader>
                <CollapsibleContent>
                  <CardContent>
                    <p className="text-sm text-muted-foreground mb-4">
                      Esta sección es obligatoria y siempre aparece en todos los formularios.
                      No puede editarse ni eliminarse.
                    </p>

                    {/* Mostrar campos bloqueados */}
                    <div className="space-y-4">
                      {DEFAULT_CONTACT_SECTION.fields.map((field) => (
                        <LockedFieldPreview
                          key={field.id}
                          field={field}
                        />
                      ))}
                    </div>
                  </CardContent>
                </CollapsibleContent>
              </Card>
            </Collapsible>

            {/* SECCIONES PERSONALIZADAS DEL USUARIO */}
            <div>
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-lg font-semibold">Campos Personalizados</h3>
                <p className="text-sm text-muted-foreground">
                  Agrega campos adicionales según tus necesidades
                </p>
              </div>
              <FormFieldsBuilder fields={fields} setFields={setFields} />
            </div>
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
            {isEditing ? 'Actualizar Formulario' : 'Crear Formulario'}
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
