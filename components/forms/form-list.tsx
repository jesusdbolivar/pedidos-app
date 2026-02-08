'use client'

import { useState } from 'react'
import type { FormTemplate } from '@/types/database'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MoreVertical, Eye, Pencil, Trash2, FileText, Copy, ExternalLink } from 'lucide-react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { createClient } from '@/lib/supabase/client'

interface FormListProps {
  forms: FormTemplate[]
  businessId: string
  businessSlug: string
}

export function FormList({ forms, businessId, businessSlug }: FormListProps) {
  const router = useRouter()
  const supabase = createClient()

  const handleCopyLink = (slug: string) => {
    const url = `${window.location.origin}/f/${businessSlug}/${slug}`
    navigator.clipboard.writeText(url)
    toast.success('Link copiado al portapapeles')
  }

  const handleToggleActive = async (form: FormTemplate) => {
    try {
      const { error } = await supabase
        .from('form_templates')
        .update({ is_active: !form.is_active })
        .eq('id', form.id)

      if (error) throw error

      toast.success(form.is_active ? 'Formulario desactivado' : 'Formulario activado')
      router.refresh()
    } catch (error) {
      toast.error('Error al actualizar el formulario')
    }
  }

  const handleDelete = async (formId: string) => {
    if (!confirm('¿Estás seguro de eliminar este formulario?')) return

    try {
      const { error } = await supabase
        .from('form_templates')
        .delete()
        .eq('id', formId)

      if (error) throw error

      toast.success('Formulario eliminado')
      router.refresh()
    } catch (error) {
      toast.error('Error al eliminar el formulario')
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {forms.map((form) => (
        <Card key={form.id} className="hover:shadow-lg transition-shadow">
          <CardHeader>
            <div className="flex items-start justify-between">
              <div className="flex items-center gap-2">
                <FileText className="h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-lg">{form.name}</CardTitle>
                  <CardDescription className="text-xs">
                    /{form.slug}
                  </CardDescription>
                </div>
              </div>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm">
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onClick={() => handleCopyLink(form.slug)}>
                    <Copy className="mr-2 h-4 w-4" />
                    Copiar link
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => window.open(`/f/${businessSlug}/${form.slug}`, '_blank')}>
                    <ExternalLink className="mr-2 h-4 w-4" />
                    Ver formulario
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => router.push(`/dashboard/businesses/${businessId}/forms/${form.id}/edit`)}>
                    <Pencil className="mr-2 h-4 w-4" />
                    Editar
                  </DropdownMenuItem>
                  <DropdownMenuItem onClick={() => handleToggleActive(form)}>
                    <Eye className="mr-2 h-4 w-4" />
                    {form.is_active ? 'Desactivar' : 'Activar'}
                  </DropdownMenuItem>
                  <DropdownMenuItem
                    onClick={() => handleDelete(form.id)}
                    className="text-red-600"
                  >
                    <Trash2 className="mr-2 h-4 w-4" />
                    Eliminar
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Badge variant={form.is_active ? 'default' : 'secondary'}>
                  {form.is_active ? 'Activo' : 'Inactivo'}
                </Badge>
                <Badge variant="outline">
                  {form.type === 'normal' ? 'Normal' : 'Mayorista'}
                </Badge>
              </div>

              <div className="text-sm space-y-1">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Anticipación:</span>
                  <span className="font-medium">{form.delivery_min_hours}h</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Horarios:</span>
                  <span className="font-medium">{form.delivery_time_slots.length}</span>
                </div>
                {form.type === 'wholesale' && form.wholesale_min_total_quantity && (
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Mín. por mayor:</span>
                    <span className="font-medium">{form.wholesale_min_total_quantity}</span>
                  </div>
                )}
              </div>

              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={() => router.push(`/dashboard/businesses/${businessId}/orders?form=${form.id}`)}
              >
                Ver pedidos
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  )
}
