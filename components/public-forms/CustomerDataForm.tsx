'use client'

import { useState, useEffect } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import type { FormField, FormTemplate } from '@/types/database'
import { UseFormRegister, FieldErrors, UseFormSetValue, UseFormWatch } from 'react-hook-form'
import type { OrderFormData } from '@/lib/validations/order'
import { addHours, format } from 'date-fns'
import { es } from 'date-fns/locale'

interface CustomerDataFormProps {
  fields: FormField[]
  register: UseFormRegister<OrderFormData>
  errors: FieldErrors<OrderFormData>
  setValue: UseFormSetValue<OrderFormData>
  watch: UseFormWatch<OrderFormData>
  form: FormTemplate
  setPaymentProofFile: (file: File | null) => void
}

export function CustomerDataForm({
  fields,
  register,
  errors,
  setValue,
  watch,
  form,
  setPaymentProofFile,
}: CustomerDataFormProps) {
  const sections = [...new Set(fields.map(f => f.section_name))]
  const [minDateTimeString, setMinDateTimeString] = useState('')

  // Calcular fecha mínima solo en el cliente para evitar hidratation mismatch
  useEffect(() => {
    const minDateTime = addHours(new Date(), form.delivery_min_hours)
    setMinDateTimeString(format(minDateTime, "yyyy-MM-dd'T'HH:mm"))
  }, [form.delivery_min_hours])

  const handleFieldChange = (fieldName: string, value: any) => {
    const currentData = watch('customer_data') || {}
    setValue('customer_data', {
      ...currentData,
      [fieldName]: value,
    })
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      setPaymentProofFile(file)
    }
  }

  return (
    <>
      {sections.map((section) => (
        <Card key={section}>
          <CardHeader>
            <CardTitle>{section}</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 sm:grid-cols-2">
              {fields
                .filter((f) => f.section_name === section)
                .map((field) => (
                  <div
                    key={field.id}
                    className={field.field_type === 'textarea' ? 'sm:col-span-2' : ''}
                  >
                    <Label htmlFor={field.field_name}>
                      {field.field_label}
                      {field.is_required && (
                        <Badge variant="destructive" className="ml-2 text-xs">
                          Requerido
                        </Badge>
                      )}
                    </Label>
                    {field.field_type === 'textarea' ? (
                      <Textarea
                        id={field.field_name}
                        placeholder={field.placeholder || ''}
                        required={field.is_required}
                        onChange={(e) => handleFieldChange(field.field_name, e.target.value)}
                        className="mt-2"
                      />
                    ) : field.field_type === 'file' ? (
                      <Input
                        id={field.field_name}
                        type="file"
                        required={field.is_required}
                        onChange={handleFileChange}
                        accept="image/*,.pdf"
                        className="mt-2"
                      />
                    ) : (
                      <Input
                        id={field.field_name}
                        type={field.field_type === 'datetime-local' ? 'datetime-local' : field.field_type}
                        placeholder={field.placeholder || ''}
                        required={field.is_required}
                        onChange={(e) => handleFieldChange(field.field_name, e.target.value)}
                        className="mt-2"
                      />
                    )}
                  </div>
                ))}
            </div>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardHeader>
          <CardTitle>Fecha y Horario de Entrega</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <Label htmlFor="delivery_date">
              Fecha y Hora de Entrega
              <Badge variant="destructive" className="ml-2 text-xs">
                Requerido
              </Badge>
            </Label>
            <Input
              id="delivery_date"
              type="datetime-local"
              min={minDateTimeString}
              required
              {...register('delivery_date')}
              className="mt-2"
            />
            {errors.delivery_date && (
              <p className="text-sm text-red-500 mt-1">{errors.delivery_date.message}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              La entrega debe ser al menos {form.delivery_min_hours} horas después
            </p>
          </div>

          <div>
            <Label htmlFor="delivery_time_slot">
              Horario de Entrega
              <Badge variant="destructive" className="ml-2 text-xs">
                Requerido
              </Badge>
            </Label>
            <Select
              value={watch('delivery_time_slot')}
              onValueChange={(value) => setValue('delivery_time_slot', value)}
              required
            >
              <SelectTrigger className="mt-2">
                <SelectValue placeholder="Selecciona un horario" />
              </SelectTrigger>
              <SelectContent>
                {form.delivery_time_slots.map((slot, index) => (
                  <SelectItem key={index} value={`${slot.start} - ${slot.end}`}>
                    {slot.start} - {slot.end}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {errors.delivery_time_slot && (
              <p className="text-sm text-red-500 mt-1">{errors.delivery_time_slot.message}</p>
            )}
          </div>
        </CardContent>
      </Card>
    </>
  )
}
