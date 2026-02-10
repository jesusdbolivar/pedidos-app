'use client'

import { useState } from 'react'
import { UseFormRegister } from 'react-hook-form'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { toast } from 'sonner'

interface AdditionalFieldsProps {
  register: UseFormRegister<any>
  setValue: (name: string, value: any) => void
  setPaymentProofFile: (file: File | null) => void
  showPaymentProof?: boolean
}

export function AdditionalFields({ register, setValue, setPaymentProofFile, showPaymentProof = true }: AdditionalFieldsProps) {
  const [showObservaciones, setShowObservaciones] = useState(false)

  function validateFile(file: File | null): string | undefined {
    if (!file) return undefined

    const allowedTypes = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'application/pdf']
    if (!allowedTypes.includes(file.type)) {
      return 'Solo se permiten imágenes (PNG, JPG, WEBP) o PDF'
    }

    const maxSize = 10 * 1024 * 1024 // 10MB
    if (file.size > maxSize) {
      return 'El archivo no puede superar los 10MB'
    }

    return undefined
  }

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const error = validateFile(file)
      if (error) {
        toast.error(error)
        e.target.value = ''
        setPaymentProofFile(null)
      } else {
        setPaymentProofFile(file)
      }
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Información Adicional (Opcional)</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-6">
          
          {/* Observaciones */}
          <div className="space-y-2">
            <Label htmlFor="agregar_obs" className="text-base font-semibold">
              ¿Desea agregar observaciones?
            </Label>
            <Select
              onValueChange={(value) => {
                setShowObservaciones(value === 'Si')
                setValue('agregar_obs', value)
              }}
              defaultValue="No"
            >
              <SelectTrigger id="agregar_obs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="No">No</SelectItem>
                <SelectItem value="Si">Sí</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {showObservaciones && (
            <div className="space-y-2">
              <Label htmlFor="observaciones" className="text-base font-semibold">
                Observaciones
              </Label>
              <Textarea
                id="observaciones"
                rows={3}
                placeholder="Escribe aquí cualquier detalle adicional para tu pedido..."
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
                onChange={handleFileChange}
              />
            </div>
          )}

        </div>
      </CardContent>
    </Card>
  )
}
