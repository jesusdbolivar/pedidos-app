'use client'

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Checkbox } from '@/components/ui/checkbox'
import type { FormField } from '@/types/database'

interface CustomerDataFormProps {
  fields: FormField[]
  setValue: (name: any, value: any, options?: any) => void
  watch: (name: any) => any
  setPaymentProofFile: (file: File | null) => void
}

export function CustomerDataForm({
  fields,
  setValue,
  watch,
  setPaymentProofFile,
}: CustomerDataFormProps) {
  const sections = [...new Set(fields.map(f => f.section_name))]
  const customerData = watch('customer_data') || {}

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

  // Verificar si un campo condicional debe mostrarse
  const shouldShowField = (field: FormField) => {
    if (!field.is_conditional) return true
    
    const rules = field.validation_rules as any
    if (rules?.conditionalRequired) {
      const parentValue = customerData[rules.conditionalRequired]
      return parentValue === 'Si'
    }
    
    return true
  }

  // Verificar si un campo es requerido (incluyendo condicionales)
  const isFieldRequired = (field: FormField) => {
    if (!field.is_conditional) return field.is_required
    
    const rules = field.validation_rules as any
    if (rules?.conditionalRequired) {
      const parentValue = customerData[rules.conditionalRequired]
      return parentValue === 'Si' && field.is_required
    }
    
    return field.is_required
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
                .filter((f) => f.section_name === section && shouldShowField(f))
                .map((field) => {
                  const required = isFieldRequired(field)
                  const options = (field.validation_rules as any)?.options || []
                  
                  return (
                    <div
                      key={field.id}
                      className={field.field_type === 'textarea' || field.field_type === 'select' ? 'sm:col-span-2' : ''}
                    >
                      <Label htmlFor={field.field_name}>
                        {field.field_label}
                        {required && (
                          <Badge variant="destructive" className="ml-2 text-xs">
                            Requerido
                          </Badge>
                        )}
                      </Label>
                      {field.field_type === 'textarea' ? (
                        <Textarea
                          id={field.field_name}
                          placeholder={field.placeholder || ''}
                          required={required}
                          value={customerData[field.field_name] || ''}
                          onChange={(e) => handleFieldChange(field.field_name, e.target.value)}
                          className="mt-2"
                        />
                      ) : field.field_type === 'file' ? (
                        <Input
                          id={field.field_name}
                          type="file"
                          required={required}
                          onChange={handleFileChange}
                          accept="image/*,.pdf"
                          className="mt-2"
                        />
                      ) : field.field_type === 'select' ? (
                        <Select
                          value={customerData[field.field_name] || ''}
                          onValueChange={(value) => handleFieldChange(field.field_name, value)}
                          required={required}
                        >
                          <SelectTrigger id={field.field_name} className="mt-2">
                            <SelectValue placeholder="Seleccione una opción" />
                          </SelectTrigger>
                          <SelectContent>
                            {options.map((option: any) => (
                              <SelectItem key={option.value} value={option.value}>
                                {option.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <Input
                          id={field.field_name}
                          type={field.field_type === 'datetime-local' ? 'datetime-local' : field.field_type}
                          placeholder={field.placeholder || ''}
                          required={required}
                          value={customerData[field.field_name] || ''}
                          onChange={(e) => handleFieldChange(field.field_name, e.target.value)}
                          className="mt-2"
                        />
                      )}
                    </div>
                  )
                })}
            </div>
          </CardContent>
        </Card>
      ))}

      <Card>
        <CardContent className="pt-6">
          <div className="flex items-center space-x-2">
            <Checkbox 
              id="terms_customer" 
              checked={watch ? watch('accepts_terms') === true : false} 
              onCheckedChange={(checked) => {
                if (setValue) {
                  setValue('accepts_terms', checked === true, { shouldValidate: true })
                }
              }} 
            />
            <Label htmlFor="terms_customer" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70">
              Acepto la <a href="/politica-de-privacidad" target="_blank" className="text-primary hover:underline">Política de Tratamiento de Datos Personales</a>
            </Label>
          </div>
        </CardContent>
      </Card>
    </>
  )
}
