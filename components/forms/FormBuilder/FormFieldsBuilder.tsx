'use client'

import { useState } from 'react'
import { DndContext, closestCenter, KeyboardSensor, PointerSensor, useSensor, useSensors, DragEndEvent } from '@dnd-kit/core'
import { arrayMove, SortableContext, sortableKeyboardCoordinates, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Plus, GripVertical, Trash2, Type, Mail, Calendar, FileUp, AlignLeft } from 'lucide-react'
import { toast } from 'sonner'

interface FormField {
  id: string
  section_name: string
  field_type: 'text' | 'textarea' | 'email' | 'datetime-local' | 'file' | 'select'
  field_label: string
  field_name: string
  is_required: boolean
  placeholder?: string
}

interface FormFieldsBuilderProps {
  fields: FormField[]
  setFields: (fields: FormField[]) => void
}

const fieldTypes = [
  { value: 'text', label: 'Texto Corto', icon: Type },
  { value: 'textarea', label: 'Texto Largo', icon: AlignLeft },
  { value: 'email', label: 'Email', icon: Mail },
  { value: 'datetime-local', label: 'Fecha y Hora', icon: Calendar },
  { value: 'file', label: 'Archivo', icon: FileUp },
  { value: 'select', label: 'Selección', icon: Type },
]

function SortableField({ field, onEdit, onDelete }: { field: FormField; onEdit: (field: FormField) => void; onDelete: (id: string) => void }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
  } = useSortable({ id: field.id })

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  }

  const FieldIcon = fieldTypes.find(t => t.value === field.field_type)?.icon || Type

  return (
    <div ref={setNodeRef} style={style} className="flex items-center gap-2 p-3 bg-white border rounded-lg hover:shadow-md transition-shadow">
      <div {...attributes} {...listeners} className="cursor-grab active:cursor-grabbing">
        <GripVertical className="h-5 w-5 text-muted-foreground" />
      </div>
      
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-2">
          <FieldIcon className="h-4 w-4 text-primary" />
          <span className="font-medium truncate">{field.field_label}</span>
          {field.is_required && <Badge variant="destructive" className="text-xs">Requerido</Badge>}
        </div>
        <div className="text-xs text-muted-foreground truncate">
          {field.section_name} · {fieldTypes.find(t => t.value === field.field_type)?.label}
        </div>
      </div>

      <div className="flex items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onEdit(field)}
        >
          Editar
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => onDelete(field.id)}
        >
          <Trash2 className="h-4 w-4 text-red-500" />
        </Button>
      </div>
    </div>
  )
}

export function FormFieldsBuilder({ fields, setFields }: FormFieldsBuilderProps) {
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingField, setEditingField] = useState<FormField | null>(null)
  const [formData, setFormData] = useState({
    section_name: 'Datos del Cliente',
    field_type: 'text' as FormField['field_type'],
    field_label: '',
    field_name: '',
    is_required: false,
    placeholder: '',
  })

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
    })
  )

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event

    if (over && active.id !== over.id) {
      setFields(arrayMove(
        fields,
        fields.findIndex(f => f.id === active.id),
        fields.findIndex(f => f.id === over.id)
      ))
    }
  }

  const handleOpenDialog = (field?: FormField) => {
    if (field) {
      setEditingField(field)
      setFormData({
        section_name: field.section_name,
        field_type: field.field_type,
        field_label: field.field_label,
        field_name: field.field_name,
        is_required: field.is_required,
        placeholder: field.placeholder || '',
      })
    } else {
      setEditingField(null)
      setFormData({
        section_name: 'Datos del Cliente',
        field_type: 'text',
        field_label: '',
        field_name: '',
        is_required: false,
        placeholder: '',
      })
    }
    setIsDialogOpen(true)
  }

  const handleSaveField = () => {
    // Validaciones
    if (!formData.field_label.trim()) {
      toast.error('La etiqueta es requerida')
      return
    }

    if (!formData.field_name.trim()) {
      toast.error('El nombre del campo es requerido')
      return
    }

    if (!/^[a-z_][a-z0-9_]*$/.test(formData.field_name)) {
      toast.error('El nombre solo puede contener minúsculas, números y guiones bajos')
      return
    }

    // Validar restricciones
    if (formData.field_type === 'datetime-local') {
      const existingDatetime = fields.filter(f => f.field_type === 'datetime-local' && f.id !== editingField?.id)
      if (existingDatetime.length > 0) {
        toast.error('Solo puedes tener un campo de fecha y hora')
        return
      }
    }

    if (formData.field_type === 'file') {
      const existingFile = fields.filter(f => f.field_type === 'file' && f.id !== editingField?.id)
      if (existingFile.length > 0) {
        toast.error('Solo puedes tener un campo de archivo')
        return
      }
    }

    // Validar nombre único
    const existingName = fields.filter(f => f.field_name === formData.field_name && f.id !== editingField?.id)
    if (existingName.length > 0) {
      toast.error('Ya existe un campo con ese nombre')
      return
    }

    if (editingField) {
      // Editar campo existente
      setFields(fields.map(f => f.id === editingField.id ? { ...f, ...formData } : f))
      toast.success('Campo actualizado')
    } else {
      // Agregar nuevo campo
      const newField: FormField = {
        id: `field-${Date.now()}`,
        ...formData,
      }
      setFields([...fields, newField])
      toast.success('Campo agregado')
    }

    setIsDialogOpen(false)
  }

  const handleDeleteField = (id: string) => {
    setFields(fields.filter(f => f.id !== id))
    toast.success('Campo eliminado')
  }

  const handleLabelChange = (label: string) => {
    setFormData({ ...formData, field_label: label })
    
    // Auto-generar field_name si está vacío
    if (!formData.field_name || formData.field_name === generateFieldName(formData.field_label)) {
      setFormData({ ...formData, field_label: label, field_name: generateFieldName(label) })
    }
  }

  const generateFieldName = (label: string) => {
    return label
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/(^_|_$)/g, '')
  }

  const sections = [...new Set(fields.map(f => f.section_name))]

  return (
    <Card>
      <CardHeader>
        <CardTitle>Constructor de Campos</CardTitle>
        <CardDescription>
          Arrastra para reordenar. Solo 1 campo de fecha y 1 de archivo permitidos.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {sections.map(section => (
          <div key={section} className="space-y-2">
            <h3 className="font-semibold text-sm text-primary">{section}</h3>
            <DndContext
              sensors={sensors}
              collisionDetection={closestCenter}
              onDragEnd={handleDragEnd}
            >
              <SortableContext
                items={fields.filter(f => f.section_name === section).map(f => f.id)}
                strategy={verticalListSortingStrategy}
              >
                <div className="space-y-2">
                  {fields
                    .filter(f => f.section_name === section)
                    .map(field => (
                      <SortableField
                        key={field.id}
                        field={field}
                        onEdit={handleOpenDialog}
                        onDelete={handleDeleteField}
                      />
                    ))}
                </div>
              </SortableContext>
            </DndContext>
          </div>
        ))}

        {fields.length === 0 && (
          <div className="text-center py-8 text-muted-foreground">
            <FileUp className="h-12 w-12 mx-auto mb-4 opacity-50" />
            <p>No hay campos aún</p>
            <p className="text-sm">Haz clic en "Agregar Campo" para empezar</p>
          </div>
        )}

        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
          <DialogTrigger asChild>
            <Button type="button" onClick={() => handleOpenDialog()} className="w-full">
              <Plus className="mr-2 h-4 w-4" />
              Agregar Campo
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-lg">
            <DialogHeader>
              <DialogTitle>{editingField ? 'Editar Campo' : 'Nuevo Campo'}</DialogTitle>
              <DialogDescription>
                Configura las propiedades del campo
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label>Sección</Label>
                <Input
                  value={formData.section_name}
                  onChange={(e) => setFormData({ ...formData, section_name: e.target.value })}
                  placeholder="Datos del Cliente"
                />
              </div>

              <div className="space-y-2">
                <Label>Tipo de Campo</Label>
                <Select
                  value={formData.field_type}
                  onValueChange={(value: any) => setFormData({ ...formData, field_type: value })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {fieldTypes.map(type => {
                      const Icon = type.icon
                      return (
                        <SelectItem key={type.value} value={type.value}>
                          <div className="flex items-center gap-2">
                            <Icon className="h-4 w-4" />
                            {type.label}
                          </div>
                        </SelectItem>
                      )
                    })}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Etiqueta del Campo *</Label>
                <Input
                  value={formData.field_label}
                  onChange={(e) => handleLabelChange(e.target.value)}
                  placeholder="Nombre Completo"
                />
              </div>

              <div className="space-y-2">
                <Label>Nombre Técnico *</Label>
                <Input
                  value={formData.field_name}
                  onChange={(e) => setFormData({ ...formData, field_name: e.target.value })}
                  placeholder="nombre_completo"
                />
                <p className="text-xs text-muted-foreground">
                  Solo minúsculas, números y guiones bajos
                </p>
              </div>

              <div className="space-y-2">
                <Label>Placeholder (opcional)</Label>
                <Input
                  value={formData.placeholder}
                  onChange={(e) => setFormData({ ...formData, placeholder: e.target.value })}
                  placeholder="Ingresa tu nombre"
                />
              </div>

              <div className="flex items-center space-x-2">
                <Switch
                  checked={formData.is_required}
                  onCheckedChange={(checked) => setFormData({ ...formData, is_required: checked })}
                />
                <Label>Campo requerido</Label>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setIsDialogOpen(false)}>
                Cancelar
              </Button>
              <Button type="button" onClick={handleSaveField}>
                {editingField ? 'Actualizar' : 'Agregar'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  )
}
