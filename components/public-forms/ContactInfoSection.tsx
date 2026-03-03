'use client'

import React, { useState, useEffect } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { InfoIcon, Loader2 } from 'lucide-react'
import { toast } from 'sonner'
import { addHours, format } from 'date-fns'
import { es } from 'date-fns/locale'
import type { FormTemplate } from '@/types/database'
import { compressImage } from '@/lib/image-compression'

interface ContactInfoSectionProps {
  deliveryPrice: number
  form: FormTemplate
  onComplete: (info: {
    nombre: string
    whatsapp: string
    direccion: string
    requiere_domicilio: boolean
    delivery_date: string
    delivery_time_slot: string
  }) => void
  onBack: () => void
  initialData?: {
    nombre: string
    whatsapp: string
    direccion: string
    requiere_domicilio: boolean
    delivery_date: string
    delivery_time_slot: string
  }
  hasCustomFields?: boolean
  isSubmitting?: boolean
  onSubmitDirect?: () => void
  showPaymentProof: boolean
  setPaymentProofFile: (file: File | null) => void
  register: any
  setValue: (name: string, value: any) => void
  watch?: (name: string) => any
  onDeliveryChange?: (needsDelivery: boolean, cost: number) => void
}

export function ContactInfoSection({ 
  deliveryPrice,
  form,
  onComplete,
  onBack,
  initialData,
  hasCustomFields = false,
  isSubmitting = false,
  onSubmitDirect,
  showPaymentProof,
  setPaymentProofFile,
  register,
  setValue,
  watch,
  onDeliveryChange,
}: ContactInfoSectionProps) {
  
  // Función para convertir hora de 24h a 12h
  const formatTime12h = (time24: string) => {
    const [hour, min] = time24.split(':').map(Number)
    const period = hour >= 12 ? 'PM' : 'AM'
    const hour12 = hour % 12 || 12
    return `${hour12}:${min.toString().padStart(2, '0')} ${period}`
  }

  // CAMBIO CLAVE: Inicializar estados desde watch() primero, luego desde initialData
  const watchedData = watch ? watch('customer_data') : undefined
  const watchedObservaciones = watch ? watch('observaciones') : undefined
  
  const [nombre, setNombre] = useState(watchedData?.nombre || initialData?.nombre || '')
  const [whatsapp, setWhatsapp] = useState(watchedData?.whatsapp || watchedData?.phone || initialData?.whatsapp || '')
  const [whatsappError, setWhatsappError] = useState<string | undefined>(undefined)
  const [direccion, setDireccion] = useState(watchedData?.contact_direccion || watchedData?.direccion || initialData?.direccion || '')
  const [requiereDomicilio, setRequiereDomicilio] = useState<boolean | null>(() => {
    if (watchedData?.contact_requiere_domicilio !== undefined) {
      return watchedData.contact_requiere_domicilio === 'Si'
    }
    if (typeof initialData?.requiere_domicilio === 'boolean') {
      return initialData.requiere_domicilio
    }
    return null
  })

  // Clear address when user says no domicilio
  useEffect(() => {
    if (requiereDomicilio === false) {
      setDireccion('')
    }
  }, [requiereDomicilio])
  const [deliveryDate, setDeliveryDate] = useState(watchedData?.delivery_date || initialData?.delivery_date || '')
  const [wantsEmail, setWantsEmail] = useState<string>(watchedData?.contact_enviar_correo || 'No')
  const [email, setEmail] = useState<string>(watchedData?.contact_email || '')
  const [formaDePago, setFormaDePago] = useState<string>(
    watchedData?.forma_de_pago || watchedData?.payment_method || ''
  )
  
  const [minDateTimeString, setMinDateTimeString] = useState('')
  const [showAdditional, setShowAdditional] = useState(() => {
    return !!(watchedObservaciones || watchedData?.contact_payment_proof_name)
  })
  const [nextValidDateTime, setNextValidDateTime] = useState<string>('')
  const [showDateWarning, setShowDateWarning] = useState(false)
  const [selectedFileName, setSelectedFileName] = useState<string>(
    watchedData?.contact_payment_proof_name || 
    watchedData?.payment_proof_name || 
    watchedData?.payment_proof_filename || 
    ''
  )

  // etiqueta legible para anticipación mínima (ej. "8 horas" o "2 días")
  const minAnticipationLabel = form.delivery_min_hours >= 24
    ? `${(form.delivery_min_hours / 24)
        .toFixed(2)
        .replace(/\.00$/, '')} días`
    : `${form.delivery_min_hours} horas`;

  // Sincronizar estados locales con los valores del formulario cuando cambien
  useEffect(() => {
    const watchedCustomer = watch ? watch('customer_data') : undefined
    if (!watchedCustomer) return

    // Actualizar todos los estados si hay datos en watch
    if (watchedCustomer.nombre && watchedCustomer.nombre !== nombre) {
      setNombre(watchedCustomer.nombre)
    }
    
    const phoneValue = watchedCustomer.whatsapp || watchedCustomer.phone
    if (phoneValue && phoneValue !== whatsapp) {
      setWhatsapp(phoneValue)
    }
    
    const addressValue = watchedCustomer.contact_direccion || watchedCustomer.direccion
    if (addressValue && addressValue !== direccion) {
      setDireccion(addressValue)
    }

    if (watchedCustomer.contact_requiere_domicilio !== undefined) {
      const needsDelivery = watchedCustomer.contact_requiere_domicilio === 'Si'
      if (needsDelivery !== requiereDomicilio) {
        setRequiereDomicilio(needsDelivery)
      }
    }

    if (watchedCustomer.delivery_date && watchedCustomer.delivery_date !== deliveryDate) {
      setDeliveryDate(watchedCustomer.delivery_date)
    }

    if (watchedCustomer.contact_enviar_correo && watchedCustomer.contact_enviar_correo !== wantsEmail) {
      setWantsEmail(watchedCustomer.contact_enviar_correo)
    }

    if (watchedCustomer.contact_email && watchedCustomer.contact_email !== email) {
      setEmail(watchedCustomer.contact_email)
    }

    if (watchedCustomer.forma_de_pago && watchedCustomer.forma_de_pago !== formaDePago) {
      setFormaDePago(watchedCustomer.forma_de_pago)
    }

    const proofName = watchedCustomer.contact_payment_proof_name || 
                     watchedCustomer.payment_proof_name || 
                     watchedCustomer.payment_proof_filename
    if (proofName && proofName !== selectedFileName) {
      setSelectedFileName(proofName)
      setShowAdditional(true)
    }
  }, [watch?.('customer_data')])


  // Calcular fecha mínima y próxima fecha válida
  useEffect(() => {
    if (form.delivery_date_type === 'date') {
      const today = new Date()
      setMinDateTimeString(format(today, "yyyy-MM-dd"))
    } else {
      const minDateTime = addHours(new Date(), form.delivery_min_hours)
      setMinDateTimeString(format(minDateTime, "yyyy-MM-dd'T'HH:mm"))
    }
    
    if (form.delivery_date_type === 'date') {
      const today = new Date()
      const nextValid = format(today, "dd/MM/yyyy", { locale: es })
      setNextValidDateTime(`A partir del ${nextValid}`)
    } else {
      const minDateTime = addHours(new Date(), form.delivery_min_hours)
      const nextValid = format(minDateTime, "dd/MM/yyyy 'a las' HH:mm", { locale: es })
      setNextValidDateTime(nextValid)
    }
  }, [form.delivery_min_hours, form.delivery_date_type])

  // Validar fecha seleccionada
  useEffect(() => {
    if (!deliveryDate) return

    const selectedDateTime = new Date(deliveryDate)
    const minDateTime = addHours(new Date(), form.delivery_min_hours)
    
    if (form.delivery_date_type === 'date') {
      const selectedDate = new Date(deliveryDate + 'T00:00')
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      setShowDateWarning(selectedDate < today)
      setNextValidDateTime(`A partir del ${format(today, "dd/MM/yyyy", { locale: es })}`)
    } else {
      let suggested = new Date(minDateTime)
      let suggestedMins = suggested.getHours() * 60 + suggested.getMinutes()

      const timeSlots = form.delivery_time_slots && form.delivery_time_slots.length > 0
        ? form.delivery_time_slots
        : [
            { start: '07:00', end: '11:00', label: 'Mañana' },
            { start: '14:00', end: '19:00', label: 'Tarde' }
          ]

      const timeRanges = timeSlots.map(slot => {
        const [startHour, startMin] = slot.start.split(':').map(Number)
        const [endHour, endMin] = slot.end.split(':').map(Number)
        const endMinutes = endHour * 60 + endMin
        return {
          start: startHour * 60 + startMin,
          end: endMinutes === 0 ? 1440 : endMinutes,
        }
      })

      const sortedRanges = [...timeRanges].sort((a, b) => a.start - b.start)

      let foundSlot = false
      for (const range of sortedRanges) {
        if (suggestedMins < range.start) {
          suggested.setHours(Math.floor(range.start / 60), range.start % 60, 0, 0)
          foundSlot = true
          break
        } else if (suggestedMins >= range.start && suggestedMins <= range.end) {
          foundSlot = true
          break
        }
      }

      if (!foundSlot && sortedRanges.length > 0) {
        suggested.setDate(suggested.getDate() + 1)
        const firstSlot = sortedRanges[0]
        suggested.setHours(Math.floor(firstSlot.start / 60), firstSlot.start % 60, 0, 0)
      }

      const hour = selectedDateTime.getHours()
      const minutes = selectedDateTime.getMinutes()
      const timeInMinutes = hour * 60 + minutes
      const matchingRange = timeRanges.find(range => 
        timeInMinutes >= range.start && timeInMinutes <= range.end
      )

      if (form.delivery_min_hours === 0) {
        setShowDateWarning(!matchingRange)
      } else {
        if (selectedDateTime < minDateTime || !matchingRange) {
          setShowDateWarning(true)
        } else {
          setShowDateWarning(false)
        }
      }

      setNextValidDateTime(format(suggested, "EEEE d 'de' MMMM 'de' yyyy 'a las' h:mm a", { locale: es }))
    }
  }, [deliveryDate, form.delivery_time_slots, form.delivery_min_hours, form.delivery_date_type])

  // NUEVO: Sincronizar cambios locales con setValue inmediatamente
  useEffect(() => {
    const currentData = watch ? watch('customer_data') || {} : {}
    setValue('customer_data', {
      ...currentData,
      nombre,
      phone: whatsapp,
      whatsapp,
      contact_direccion: direccion,
      contact_requiere_domicilio: requiereDomicilio !== null ? (requiereDomicilio ? 'Si' : 'No') : undefined,
      delivery_date: deliveryDate,
      forma_de_pago: formaDePago,
      contact_enviar_correo: wantsEmail,
      contact_email: wantsEmail === 'Si' ? email : '',
    })
  }, [nombre, whatsapp, direccion, requiereDomicilio, deliveryDate, wantsEmail, email, formaDePago])
  
  // Validación WhatsApp
  function validateWhatsApp(value: string): string | undefined {
    if (!value) return 'El número de WhatsApp es requerido'
    
    const cleanValue = value.replace(/\D/g, '')
    const phoneRegex = /^[0-9]{10}$/
    
    if (!phoneRegex.test(cleanValue)) {
      return 'El número debe tener exactamente 10 dígitos'
    }
    
    return undefined
  }

  const handleContinue = () => {
    // Validaciones
    if (!nombre.trim()) {
      toast.error('El nombre completo es requerido')
      return
    }

    const whatsappError = validateWhatsApp(whatsapp)
    if (whatsappError) {
      toast.error(whatsappError)
      return
    }

    if (requiereDomicilio === null) {
      toast.error('Por favor indica si requieres domicilio')
      return
    }

    if (requiereDomicilio && !direccion.trim()) {
      toast.error('La dirección es requerida cuando solicitas domicilio')
      return
    }

    if (!deliveryDate) {
      toast.error('La fecha y hora de entrega es requerida')
      return
    }

    if (!formaDePago || formaDePago.trim() === '') {
      toast.error('Selecciona la forma de pago')
      return
    }

    if (wantsEmail === 'Si') {
      if (!email.trim()) {
        toast.error('El correo electrónico es requerido si deseas recibir resumen')
        return
      }
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
      if (!emailRegex.test(email)) {
        toast.error('El correo electrónico no es válido')
        return
      }
    }

    // Los datos ya están en customer_data por el useEffect, solo llamar al callback
    onComplete({
      nombre,
      whatsapp,
      direccion: requiereDomicilio ? direccion : '',
      requiere_domicilio: requiereDomicilio,
      delivery_date: deliveryDate,
      delivery_time_slot: '',
    })
    
    if (!hasCustomFields && onSubmitDirect) {
      setTimeout(() => {
        onSubmitDirect()
      }, 100)
    }
  }

  return (
    <Card className="shadow-lg">
      <CardHeader>
        <CardTitle>Información de Contacto</CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="bg-pink-50 border-l-4 border-pink-500 p-4 rounded">
          <div className="flex items-start gap-3">
            <InfoIcon className="h-5 w-5 text-pink-500 mt-0.5 flex-shrink-0" />
            <p className="text-sm text-gray-700">
              <strong>Nota:</strong> Puede enviar el formulario sin haber pagado. 
              Nos comunicaremos para validar su pedido.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Nombre Completo */}
          <div className="space-y-2">
            <Label htmlFor="contact_nombre" className="text-base font-semibold">
              Nombre Completo <span className="text-red-500">*</span>
            </Label>
            <Input
              id="contact_nombre"
              type="text"
              placeholder="Ej: Juan Pérez"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>

          {/* WhatsApp */}
          <div className="space-y-2">
            <Label htmlFor="contact_whatsapp" className="text-base font-semibold">
              Número de WhatsApp <span className="text-red-500">*</span>
            </Label>
            <Input
              id="contact_whatsapp"
              type="tel"
              placeholder="3001234567"
              maxLength={10}
              value={whatsapp}
              onChange={(e) => {
                const value = e.target.value.replace(/\D/g, '')
                setWhatsapp(value)
                const err = validateWhatsApp(value)
                setWhatsappError(err)
                try {
                  setValue && setValue('customer_data.whatsapp', value)
                  setValue && setValue('customer_data.phone', value)
                } catch (e) {
                  // ignore if nested setValue isn't supported
                }
              }}
            />
            <p className="text-xs text-muted-foreground">
              Debe empezar con 3 y tener 10 dígitos
            </p>
            {whatsappError && (
              <p className="text-xs text-red-600 mt-1" aria-live="polite">{whatsappError}</p>
            )}
          </div>
            {/* Fecha y Horario de Entrega */}          
          <div className="">
            <div className="space-y-2">
              <Label htmlFor="delivery_date" className="text-base font-semibold">
                {form.delivery_date_type === 'date' ? 'Fecha de Entrega' : 'Fecha y Hora de Entrega'} <span className="text-red-500">*</span>
              </Label>
              <div className="flex items-center gap-2">
                <Input
                  id="delivery_date"
                  type={form.delivery_date_type === 'date' ? 'date' : 'datetime-local'}
                  min={form.delivery_date_type === 'date' ? minDateTimeString.split('T')[0] : minDateTimeString}
                  value={deliveryDate}
                  onChange={(e) => setDeliveryDate(e.target.value)}
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    if (form.delivery_date_type === 'date') {
                      const todayStr = format(new Date(), "yyyy-MM-dd")
                      setDeliveryDate(todayStr)
                    } else {
                      setDeliveryDate(minDateTimeString)
                    }
                  }}
                >
                  Hoy
                </Button>
              </div>
              {showDateWarning ? (
                <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-red-800 text-sm mt-2">
                  <p className="font-medium">
                    ⚠️ {form.delivery_date_type === 'date' ? 'Fecha inválida' : 'Fecha u hora inválida'}. Verifica que tu pedido cumpla con:
                  </p>
                  <ul className="list-disc list-inside mt-2 space-y-1">
                    {form.delivery_date_type === 'date' ? (
                      <li>La fecha debe ser hoy o en el futuro</li>
                    ) : (
                      <>
                        <li>
                          Mínimo {minAnticipationLabel} de anticipación ({form.delivery_min_hours} horas)
                        </li>
                        <li>Horarios de atención: {
                          form.delivery_time_slots && form.delivery_time_slots.length > 0
                            ? form.delivery_time_slots.map((slot, idx) => (
                                idx === form.delivery_time_slots!.length - 1
                                  ? `${formatTime12h(slot.start)}-${formatTime12h(slot.end)}`
                                  : `${formatTime12h(slot.start)}-${formatTime12h(slot.end)}, `
                              ))
                            : '7:00am-11:00am y 2:00pm-7:00pm'
                        }</li>
                      </>
                    )}
                  </ul>
                  <p className="mt-2 font-bold">
                    {form.delivery_date_type === 'date' 
                      ? 'Fecha válida a partir de hoy'
                      : `La fecha más pronta posible dentro de nuestro horario es: ${nextValidDateTime}`
                    }
                  </p>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground mt-2">
                  {form.delivery_date_type === 'date' 
                    ? 'Selecciona la fecha deseada para tu entrega'
                    : `Mínimo ${minAnticipationLabel} de anticipación. Horarios: ${
                        form.delivery_time_slots && form.delivery_time_slots.length > 0
                          ? form.delivery_time_slots.map((slot, idx) => (
                              idx === form.delivery_time_slots!.length - 1
                                ? `${formatTime12h(slot.start)}-${formatTime12h(slot.end)}`
                                : `${formatTime12h(slot.start)}-${formatTime12h(slot.end)}, `
                            ))
                          : '7:00am-11:00am y 2:00pm-7:00pm'
                      }`                  }.
                </p>
              )}
            </div>
          </div>
          {/* ¿Requiere domicilio? */}
          <div className="space-y-2">
            <Label htmlFor="contact_requiere_domicilio" className="text-base font-semibold">
              ¿Requiere Domicilio? <span className="text-red-500">*</span>
              {deliveryPrice > 0 && (
                <span className="text-pink-600 ml-1">
                  (+${deliveryPrice.toLocaleString('es-CO', { minimumFractionDigits: 0, maximumFractionDigits: 0 })})
                </span>
              )}
            </Label>
            <Select
              value={requiereDomicilio === null ? undefined : requiereDomicilio ? 'Si' : 'No'}
              onValueChange={(value) => {
                const needsDelivery = value === 'Si'
                setRequiereDomicilio(needsDelivery)
                if (onDeliveryChange) {
                  onDeliveryChange(needsDelivery, needsDelivery ? deliveryPrice : 0)
                }
              }}
            >
              <SelectTrigger id="contact_requiere_domicilio">
                <SelectValue placeholder="Seleccione una opción" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="No">No, lo recojo</SelectItem>
                <SelectItem value="Si">Sí, por favor</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-xs text-pink-500 mt-1 italic">
              <strong>Importante:</strong> El costo final puede variar según la zona de entrega, el horario u otras condiciones.
            </p>
          </div>
          {/* Dirección */}
          {requiereDomicilio && (
            <div className="space-y-2">
              <Label htmlFor="contact_direccion" className="text-base font-semibold">
                Dirección de Entrega <span className="text-red-500">*</span>
              </Label>
              <Input
                id="contact_direccion"
                type="text"
                placeholder="Calle 123 #45-67, Apto 101"
                value={direccion}
                onChange={(e) => setDireccion(e.target.value)}
              />
            </div>
          )}
          {/* Forma de pago */}
          <div className="space-y-2">
            <Label htmlFor="forma_de_pago" className="text-base font-semibold">
              Forma de pago <span className="text-red-500">*</span>
            </Label>
            <Select value={formaDePago} onValueChange={(val) => setFormaDePago(val)}>
              <SelectTrigger id="forma_de_pago">
                <SelectValue placeholder="Selecciona..." />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="Efectivo">Efectivo</SelectItem>
                <SelectItem value="Transferencia">Transferencia</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {/* Campos de Email */}
        <div className="border-t pt-6 mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="contact_enviar_correo" className="text-base font-semibold">
                ¿Desea recibir resumen por correo? (Opcional)
              </Label>
              <Select
                value={wantsEmail}
                onValueChange={(value) => {
                  setWantsEmail(value)
                  if (value === 'No') {
                    setEmail('')
                  }
                }}
              >
                <SelectTrigger id="contact_enviar_correo">
                  <SelectValue placeholder="Seleccione una opción" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="No">No, gracias</SelectItem>
                  <SelectItem value="Si">Sí, por favor</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {wantsEmail === 'Si' && (
              <div className="space-y-2">
                <Label htmlFor="contact_email" className="text-base font-semibold">
                  Correo Electrónico <span className="text-red-500">*</span>
                </Label>
                <Input
                  id="contact_email"
                  type="email"
                  placeholder="ejemplo@correo.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required={wantsEmail === 'Si'}
                />
                <p className="text-xs text-muted-foreground">
                  Recibirás un resumen de tu pedido en este correo
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Información Adicional (Opcional) */}
        <div className="border-t pt-6 mt-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-lg font-semibold">Información Adicional</h3>
              <p className="text-sm text-muted-foreground">
                ¿Desea agregar información adicional como comprobante de pago o descripción de entrega?
              </p>
            </div>
            <Switch
              checked={showAdditional}
              onCheckedChange={setShowAdditional}
            />
          </div>

          {showAdditional && (
            <div className="space-y-6 bg-gray-50 p-4 rounded-lg border">
              {/* Comprobante de pago */}
              {showPaymentProof && (
                <div className="space-y-2">
                  <Label htmlFor="comprobante" className="text-base font-semibold">
                    Comprobante de Pago
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Máximo 10MB. Formatos: JPG, PNG, WEBP, PDF
                  </p>
                  <div className="flex items-center gap-2">
                    <Input
                      id="comprobante"
                      type="file"
                      accept="image/png, image/jpeg, image/jpg, image/webp, application/pdf"
                      className="flex-1"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (file) {
                          const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf']
                          if (!allowedTypes.includes(file.type)) {
                            toast.error('Solo se permiten imágenes (PNG, JPG, WEBP) o PDF')
                            e.target.value = ''
                            setPaymentProofFile(null)
                            setSelectedFileName('')
                            return
                          }

                          const maxSize = 10 * 1024 * 1024
                          if (file.size > maxSize) {
                            toast.error('El archivo no puede superar los 10MB')
                            e.target.value = ''
                            setPaymentProofFile(null)
                            setSelectedFileName('')
                            return
                          }

                          if (file.type.startsWith('image/')) {
                            try {
                              toast.loading('Comprimiendo imagen...')
                              const compressedFile = await compressImage(file, 1200, 1200, 0.85)
                              toast.dismiss()
                              
                              const originalSizeKB = (file.size / 1024).toFixed(2)
                              const compressedSizeKB = (compressedFile.size / 1024).toFixed(2)
                              const savings = ((1 - compressedFile.size / file.size) * 100).toFixed(0)
                              
                              toast.success(`Imagen optimizada: ${originalSizeKB}KB → ${compressedSizeKB}KB (${savings}% menos)`)
                              
                              setPaymentProofFile(compressedFile)
                              setSelectedFileName(compressedFile.name)
                              
                              // NUEVO: Guardar el nombre del archivo en customer_data
                              const currentData = watch ? watch('customer_data') || {} : {}
                              setValue('customer_data', {
                                ...currentData,
                                contact_payment_proof_name: compressedFile.name
                              })
                            } catch (error) {
                              toast.dismiss()
                              toast.error('Error al comprimir la imagen')
                              console.error(error)
                            }
                          } else {
                            setPaymentProofFile(file)
                            setSelectedFileName(file.name)
                            
                            // NUEVO: Guardar el nombre del archivo en customer_data
                            const currentData = watch ? watch('customer_data') || {} : {}
                            setValue('customer_data', {
                              ...currentData,
                              contact_payment_proof_name: file.name
                            })
                          }
                        }
                      }}
                    />
                    {selectedFileName && (
                      <Button
                        type="button"
                        variant="outline"
                        size="icon"
                        onClick={() => {
                          const fileInput = document.getElementById('comprobante') as HTMLInputElement
                          if (fileInput) {
                            fileInput.value = ''
                          }
                          setPaymentProofFile(null)
                          setSelectedFileName('')
                          
                          // NUEVO: Limpiar el nombre del archivo en customer_data
                          const currentData = watch ? watch('customer_data') || {} : {}
                          const { contact_payment_proof_name, ...rest } = currentData
                          setValue('customer_data', rest)
                          
                          toast.success('Archivo eliminado')
                        }}
                        title="Eliminar archivo"
                      >
                        ✕
                      </Button>
                    )}
                  </div>
                  <p className="text-sm text-gray-700">
                    <strong>Nota:</strong> Puede enviar el formulario sin haber pagado. 
                    Nos comunicaremos para validar su pedido.
                  </p>
                  {selectedFileName && (
                    <p className="text-sm text-green-600 flex items-center gap-2">
                      <Badge variant="secondary" className="bg-green-100 text-green-700">
                        {selectedFileName}
                      </Badge>
                    </p>
                  )}
                </div>
              )}
              {/* Observaciones */}
              <div className="space-y-2">
                <Label htmlFor="observaciones" className="text-base font-semibold">
                  Observaciones
                </Label>
                <Textarea
                  id="observaciones"
                  rows={3}
                  placeholder="Ej: Dejar el paquete en la portería"
                  {...register('observaciones')}
                  className="resize-vertical"
                />
              </div>
            </div>
          )}
        </div>

        <div className="flex gap-3 pt-4">
          <Button
            type="button"
            onClick={onBack}
            variant="outline"
            className="flex-1"
          >
            ← Volver
          </Button>
          <Button
            type="button"
            onClick={handleContinue}
            className="flex-1"
            disabled={isSubmitting}
          >
            {isSubmitting && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {hasCustomFields ? 'Continuar →' : 'Enviar Pedido'}
          </Button>
        </div>
      </CardContent>
    </Card>
  )
}