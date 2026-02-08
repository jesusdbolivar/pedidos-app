'use client'

import { useState, useEffect } from 'react'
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
import type { FormTemplate } from '@/types/database'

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
  onDeliveryChange,
}: ContactInfoSectionProps) {
  
  const [nombre, setNombre] = useState(initialData?.nombre || '')
  const [whatsapp, setWhatsapp] = useState(initialData?.whatsapp || '')
  const [direccion, setDireccion] = useState(initialData?.direccion || '')
  const [requiereDomicilio, setRequiereDomicilio] = useState<boolean | null>(initialData?.requiere_domicilio ?? null)
  const [deliveryDate, setDeliveryDate] = useState(initialData?.delivery_date || '')
  const [deliveryTimeSlot, setDeliveryTimeSlot] = useState(initialData?.delivery_time_slot || '')
  const [minDateTimeString, setMinDateTimeString] = useState('')
  const [showAdditional, setShowAdditional] = useState(false)
  const [showObservaciones, setShowObservaciones] = useState(false)

  // Calcular fecha mínima solo en el cliente
  useEffect(() => {
    const minDateTime = addHours(new Date(), form.delivery_min_hours)
    setMinDateTimeString(format(minDateTime, "yyyy-MM-dd'T'HH:mm"))
  }, [form.delivery_min_hours])
  
  // Validación WhatsApp
  function validateWhatsApp(value: string): string | undefined {
    if (!value) return 'El número de WhatsApp es requerido'
    
    const cleanValue = value.replace(/\D/g, '')
    const phoneRegex = /^3[0-9]{9}$/
    
    if (!phoneRegex.test(cleanValue)) {
      return 'El número debe empezar por 3 y tener exactamente 10 dígitos'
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

    if (!deliveryTimeSlot) {
      toast.error('El horario de entrega es requerido')
      return
    }

    // Llamar al callback con la información
    onComplete({
      nombre,
      whatsapp,
      direccion: requiereDomicilio ? direccion : '',
      requiere_domicilio: requiereDomicilio,
      delivery_date: deliveryDate,
      delivery_time_slot: deliveryTimeSlot,
    })
    
    // Si no hay campos personalizados, registrar datos básicos y enviar
    if (!hasCustomFields) {
      // Registrar los datos básicos en el formulario
      setValue('customer_data', {
        nombre,
        phone: whatsapp,
        telefono: whatsapp,
        whatsapp,
      })
      
      // Llamar submit después de un pequeño delay para asegurar que setValue se complete
      if (onSubmitDirect) {
        setTimeout(() => {
          onSubmitDirect()
        }, 100)
      }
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
              }}
            />
            <p className="text-xs text-muted-foreground">
              Debe empezar con 3 y tener 10 dígitos
            </p>
          </div>

          {/* Dirección */}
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

          {/* Requiere Domicilio */}
          <div className="space-y-2">
            <Label htmlFor="contact_requiere_domicilio" className="text-base font-semibold">
              ¿Requiere Domicilio?
              {deliveryPrice > 0 && (
                <span className="text-pink-600 ml-1">
                  (+${deliveryPrice.toFixed(2)})
                </span>
              )}
            </Label>
            <Select
              value={requiereDomicilio === null ? undefined : requiereDomicilio ? 'Si' : 'No'}
              onValueChange={(value) => {
                const needsDelivery = value === 'Si'
                setRequiereDomicilio(needsDelivery)
                // Notificar al padre inmediatamente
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
            {deliveryPrice === 0 && (
              <p className="text-xs text-muted-foreground">
                El servicio de domicilio no tiene costo adicional
              </p>
            )}
          </div>

        </div>

        {/* Fecha y Horario de Entrega */}
        <div className="border-t pt-6 mt-6">
          <h3 className="text-lg font-semibold mb-4">Fecha y Horario de Entrega</h3>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="delivery_date" className="text-base font-semibold">
                Fecha y Hora de Entrega <span className="text-red-500">*</span>
              </Label>
              <Input
                id="delivery_date"
                type="datetime-local"
                min={minDateTimeString}
                value={deliveryDate}
                onChange={(e) => setDeliveryDate(e.target.value)}
              />
              <p className="text-xs text-muted-foreground">
                La entrega debe ser al menos {form.delivery_min_hours} horas después
              </p>
            </div>

            <div className="space-y-2">
              <Label htmlFor="delivery_time_slot" className="text-base font-semibold">
                Horario de Entrega <span className="text-red-500">*</span>
              </Label>
              <Select
                value={deliveryTimeSlot}
                onValueChange={(value) => setDeliveryTimeSlot(value)}
              >
                <SelectTrigger id="delivery_time_slot">
                  <SelectValue placeholder="Selecciona un horario" />
                </SelectTrigger>
                <SelectContent>
                  {form.delivery_time_slots?.map((slot, index) => (
                    <SelectItem key={index} value={`${slot.start} - ${slot.end}`}>
                      {slot.start} - {slot.end}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
              {/* Observaciones */}
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label htmlFor="agregar_obs" className="text-base font-semibold">
                    ¿Desea agregar observaciones?
                  </Label>
                  <Switch
                    checked={showObservaciones}
                    onCheckedChange={setShowObservaciones}
                  />
                </div>
              </div>

              {showObservaciones && (
                <div className="space-y-2">
                  <Label htmlFor="observaciones" className="text-base font-semibold">
                    Observaciones
                  </Label>
                  <Textarea
                    id="observaciones"
                    rows={3}
                    placeholder="Ej: Sin azúcar, colores específicos, dedicatoria, etc."
                    {...register('observaciones')}
                    className="resize-vertical"
                  />
                </div>
              )}

              {/* Comprobante de pago - Condicional */}
              {showPaymentProof && (
                <div className="space-y-2">
                  <Label htmlFor="comprobante" className="text-base font-semibold">
                    Comprobante de Pago (Opcional)
                  </Label>
                  <p className="text-sm text-muted-foreground">
                    Máximo 10MB. Formatos: JPG, PNG, WEBP, PDF
                  </p>
                  <Input
                    id="comprobante"
                    type="file"
                    accept="image/png, image/jpeg, image/jpg, image/webp, application/pdf"
                    onChange={(e) => {
                      const file = e.target.files?.[0]
                      if (file) {
                        // Validar archivo
                        const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf']
                        if (!allowedTypes.includes(file.type)) {
                          toast.error('Solo se permiten imágenes (PNG, JPG, WEBP) o PDF')
                          e.target.value = ''
                          setPaymentProofFile(null)
                          return
                        }

                        const maxSize = 10 * 1024 * 1024 // 10MB
                        if (file.size > maxSize) {
                          toast.error('El archivo no puede superar los 10MB')
                          e.target.value = ''
                          setPaymentProofFile(null)
                          return
                        }

                        setPaymentProofFile(file)
                      }
                    }}
                  />
                </div>
              )}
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
