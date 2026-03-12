import { Lock } from 'lucide-react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

export function LockedFieldPreview({ field }: { field: any }) {
  return (
    <div className="relative p-4 border border-gray-300 rounded-lg bg-gray-50/50">
      {/* Badge indicando que está bloqueado */}
      <div className="absolute top-2 right-2">
        <Badge variant="outline" className="text-xs">
          <Lock className="h-3 w-3 mr-1" />
          Bloqueado
        </Badge>
      </div>

      <div className="space-y-2">
        <Label className="text-base font-semibold flex items-center gap-2">
          {field.field_label}
          {field.is_required && <span className="text-red-500">*</span>}
        </Label>

        {/* Preview según tipo de campo */}
        {field.field_type === 'text' && (
          <Input
            type="text"
            placeholder={field.placeholder}
            disabled
            className="bg-white cursor-not-allowed"
          />
        )}

        {field.field_type === 'email' && (
          <Input
            type="email"
            placeholder={field.placeholder}
            disabled
            className="bg-white cursor-not-allowed"
          />
        )}

        {field.field_type === 'datetime-local' && (
          <div>
            <Input
              type="datetime-local"
              disabled
              className="bg-white cursor-not-allowed"
            />
            <p className="text-xs text-muted-foreground mt-1">
              Validaciones dinámicas según configuración del formulario
            </p>
          </div>
        )}

        {field.field_type === 'select' && (
          <Select disabled>
            <SelectTrigger className="bg-white cursor-not-allowed">
              <SelectValue placeholder="Seleccione una opción" />
            </SelectTrigger>
            <SelectContent>
              {field.validation_rules?.options?.map((opt: any) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}

        {/* Mostrar info adicional */}
        {field.validation_rules?.message && (
          <p className="text-xs text-muted-foreground">
            {field.validation_rules.message}
          </p>
        )}

        {field.is_conditional && (
          <p className="text-xs text-blue-600">
            ⓘ Este campo se muestra solo si se selecciona &quot;Sí&quot; en el campo anterior
          </p>
        )}

        {field.validation_rules?.affectsCost && (
          <p className="text-xs text-green-600">
            💰 Este campo afecta el costo total del pedido
          </p>
        )}
      </div>
    </div>
  )
}
