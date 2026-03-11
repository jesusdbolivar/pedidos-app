'use client'

import Image from 'next/image'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import type { Product } from '@/types/database'
import { resolveProductImageUrl } from '@/lib/storage-utils'

interface FormPreviewDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  formData: {
    name: string
    fields: any[]
    products: Product[]
  }
}

export function FormPreviewDialog({ open, onOpenChange, formData }: FormPreviewDialogProps) {
  const sections = [...new Set(formData.fields.map(f => f.section_name))]

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[80vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{formData.name}</DialogTitle>
          <DialogDescription>
            Vista previa del formulario público
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-6 py-4">
          {formData.products.length > 0 && (
            <Card>
              <CardContent className="pt-6">
                <h3 className="font-semibold mb-4">Selecciona tus productos</h3>
                <div className="grid grid-cols-2 gap-4">
                  {formData.products.slice(0, 4).map(product => (
                    <div key={product.id} className="border rounded-lg p-3">
                      <div className="flex items-center gap-3">
                        {product.image_urls?.[0] && (
                          <Image
                            src={resolveProductImageUrl(product.image_urls[0])}
                            alt={product.name}
                            width={48}
                            height={48}
                            className="object-cover rounded"
                          />
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-sm truncate">{product.name}</p>
                          <p className="text-xs text-muted-foreground">
                            ${product.price_normal}
                          </p>
                        </div>
                        <Input
                          type="number"
                          placeholder="0"
                          className="w-16"
                          disabled
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}

          {sections.map(section => (
            <Card key={section}>
              <CardContent className="pt-6">
                <h3 className="font-semibold mb-4">{section}</h3>
                <div className="space-y-4">
                  {formData.fields
                    .filter(f => f.section_name === section)
                    .map(field => (
                      <div key={field.id} className="space-y-2">
                        <Label>
                          {field.field_label}
                          {field.is_required && (
                            <Badge variant="destructive" className="ml-2 text-xs">
                              Requerido
                            </Badge>
                          )}
                        </Label>
                        {field.field_type === 'textarea' ? (
                          <Textarea
                            placeholder={field.placeholder || ''}
                            disabled
                          />
                        ) : field.field_type === 'file' ? (
                          <Input type="file" disabled />
                        ) : (
                          <Input
                            type={field.field_type === 'datetime-local' ? 'datetime-local' : field.field_type}
                            placeholder={field.placeholder || ''}
                            disabled
                          />
                        )}
                      </div>
                    ))}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  )
}
