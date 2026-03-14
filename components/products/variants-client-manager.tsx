'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { createVariant, updateVariant, deleteVariant, reorderVariants } from '@/app/actions/variants';
import { toast } from 'sonner';
import { Plus, GripVertical, Trash2, Edit2, ArrowUp, ArrowDown } from 'lucide-react';
import { Database } from '@/types/database';

type Variant = Database['public']['Tables']['product_variants']['Row'];

export function VariantsClientManager({
  businessId,
  productId,
  initialVariants,
  hasBaseRecipe,
  onUpdate,
}: {
  businessId: string;
  productId: string;
  initialVariants: Variant[];
  hasBaseRecipe: boolean;
  onUpdate?: () => void;
}) {
  const [variants, setVariants] = useState<Variant[]>(initialVariants);

  // Sincronizar estado local si las variantes iniciales cambian (ej. al recargar en el panel padre)
  useEffect(() => {
    setVariants(initialVariants);
  }, [initialVariants]);

  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [editingVariant, setEditingVariant] = useState<Variant | null>(null);
  const [loading, setLoading] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [priceOverride, setPriceOverride] = useState<string>('');
  const [isActive, setIsActive] = useState(true);
  const [cloneRecipe, setCloneRecipe] = useState(true);

  const openNew = () => {
    setEditingVariant(null);
    setName('');
    setDescription('');
    setPriceOverride('');
    setIsActive(true);
    setCloneRecipe(true);
    setIsDialogOpen(true);
  };

  const openEdit = (v: Variant) => {
    setEditingVariant(v);
    setName(v.name);
    setDescription(v.description || '');
    setPriceOverride(v.price_override ? v.price_override.toString() : '');
    setIsActive(v.is_active || false);
    setIsDialogOpen(true);
  };

  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('El nombre es obligatorio');
      return;
    }

    setLoading(true);
    try {
      const price = priceOverride.trim() ? parseFloat(priceOverride) : null;

      if (editingVariant) {
        const result = await updateVariant(editingVariant.id, businessId, productId, {
          name,
          description,
          price_override: price,
          is_active: isActive,
        });

        if (result.success) {
          toast.success('Variante actualizada');
          setIsDialogOpen(false);
          if (onUpdate) onUpdate();
        } else {
          toast.error(result.error);
        }
      } else {
        const result = await createVariant(
          productId,
          businessId,
          {
            name,
            description,
            price_override: price,
            is_active: isActive,
            display_order: variants.length,
          },
          hasBaseRecipe ? cloneRecipe : false
        );

        if (result.success) {
          toast.success('Variante creada');
          setIsDialogOpen(false);
          if (onUpdate) onUpdate();
        } else {
          toast.error(result.error);
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (variantId: string) => {
    if (!confirm('¿Seguro que deseas eliminar esta variante?')) return;
    const res = await deleteVariant(variantId, businessId, productId);
    if (res.success) {
      toast.success('Variante eliminada');
      if (onUpdate) onUpdate();
    } else {
      toast.error(res.error);
    }
  };

  const moveVariant = async (index: number, direction: -1 | 1) => {
    if (index + direction < 0 || index + direction >= variants.length) return;
    const newVariants = [...variants];
    const temp = newVariants[index];
    newVariants[index] = newVariants[index + direction];
    newVariants[index + direction] = temp;
    setVariants(newVariants);

    const result = await reorderVariants(productId, businessId, newVariants.map(v => v.id));
    if (!result.success) {
      toast.error(result.error);
      setVariants(variants); // revert
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex justify-between items-center">
        <h2 className="text-lg font-semibold">Lista de Variantes</h2>
        <Button onClick={openNew}>
          <Plus className="w-4 h-4 mr-2" />
          Nueva Variante
        </Button>
      </div>

      <div className="space-y-2">
        {variants.length === 0 ? (
          <p className="text-sm text-muted-foreground p-4 border rounded text-center">
            No hay variantes registradas. El producto se venderá como producto simple.
          </p>
        ) : (
          variants.map((v, index) => (
            <Card key={v.id}>
              <CardContent className="p-4 flex items-center justify-between">
                <div className="flex items-center space-x-4">
                  <div className="flex flex-col space-y-1">
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveVariant(index, -1)} disabled={index === 0}>
                      <ArrowUp className="w-4 h-4" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-6 w-6" onClick={() => moveVariant(index, 1)} disabled={index === variants.length - 1}>
                      <ArrowDown className="w-4 h-4" />
                    </Button>
                  </div>
                  <div>
                    <p className="font-medium flex items-center gap-2">
                      {v.name}
                      {!v.is_active && <Badge variant="secondary">Inactiva</Badge>}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {v.description || 'Sin descripción'}
                    </p>
                    <p className="text-sm font-semibold mt-1">
                      Precio: {v.price_override !== null ? `$${v.price_override}` : 'Usa precio base'}
                    </p>
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  <Button variant="outline" size="sm" onClick={() => openEdit(v)}>
                    <Edit2 className="w-4 h-4" />
                  </Button>
                  <Button variant="destructive" size="sm" onClick={() => handleDelete(v.id)}>
                    <Trash2 className="w-4 h-4" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))
        )}
      </div>

      <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editingVariant ? 'Editar Variante' : 'Crear Variante'}</DialogTitle>
          </DialogHeader>

          <div className="space-y-4 py-4">
            <div className="space-y-2">
              <Label>Nombre de Variante *</Label>
              <Input 
                value={name} 
                onChange={(e) => setName(e.target.value)} 
                placeholder="Ej. Grande, XL, 500g" 
              />
            </div>
            
            <div className="space-y-2">
              <Label>Descripción (Opcional)</Label>
              <Input 
                value={description} 
                onChange={(e) => setDescription(e.target.value)} 
                placeholder="Descripción corta" 
              />
            </div>

            <div className="space-y-2">
              <Label>Sobrescribir Precio (Opcional)</Label>
              <Input 
                type="number" 
                value={priceOverride} 
                onChange={(e) => setPriceOverride(e.target.value)} 
                placeholder="Dejar vacío para usar precio base" 
              />
            </div>

            <div className="flexItems-center justify-between py-2 border-t mt-4">
              <Label>Activo</Label>
              <Switch checked={isActive} onCheckedChange={setIsActive} />
            </div>

            {!editingVariant && hasBaseRecipe && (
              <div className="flex items-center space-x-2 pt-2">
                <Checkbox id="clone-recipe" checked={cloneRecipe} onCheckedChange={(v) => setCloneRecipe(!!v)} />
                <Label htmlFor="clone-recipe" className="font-normal text-sm text-muted-foreground">
                  Clonar ingredientes y consumibles base
                </Label>
              </div>
            )}
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setIsDialogOpen(false)}>Cancelar</Button>
            <Button onClick={handleSave} disabled={loading}>Guardar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
