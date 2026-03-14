'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from '@/components/ui/dialog';
import { toast } from 'sonner';
import { adjustInventoryStock } from '@/app/actions/inventory-stock';

interface ManualAdjustDialogProps {
  businessId: string;
  itemId: string;
  itemType: 'ingredient' | 'consumable';
  itemName: string;
  currentStock: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export function ManualAdjustDialog({
  businessId,
  itemId,
  itemType,
  itemName,
  currentStock,
  open,
  onOpenChange,
  onSuccess
}: ManualAdjustDialogProps) {
  const [newStock, setNewStock] = useState<string>(currentStock.toString());
  const [reason, setReason] = useState('');
  const [loading, setLoading] = useState(false);

  // Sync state if it opens again
  if (open && newStock === undefined) {
    setNewStock(currentStock.toString());
  }

  const handleSave = async () => {
    if (!reason.trim()) {
      toast.error('La justificación es obligatoria');
      return;
    }
    
    const parsedStock = parseFloat(newStock);
    if (isNaN(parsedStock)) {
      toast.error('Cantidad inválida');
      return;
    }

    setLoading(true);
    try {
      const result = await adjustInventoryStock(
        businessId,
        itemId,
        itemType,
        parsedStock,
        reason
      );

      if (result.success) {
        toast.success('Stock actualizado correctamente');
        onOpenChange(false);
        setReason('');
        if (onSuccess) onSuccess();
      } else {
        toast.error(result.error);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Ajuste Manual de Inventario: {itemName}</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-4">
          <div className="space-y-2">
            <Label>Stock Actual (Unidad Base Base)</Label>
            <Input type="text" value={currentStock} disabled />
          </div>

          <div className="space-y-2">
            <Label>Nuevo Stock Real (Unidad Base) *</Label>
            <Input 
              type="number" 
              value={newStock} 
              onChange={(e) => setNewStock(e.target.value)}
              placeholder="Ej. 150.5"
            />
          </div>

          <div className="space-y-2">
            <Label>Motivo de Ajuste *</Label>
            <Textarea 
              value={reason} 
              onChange={(e) => setReason(e.target.value)} 
              placeholder="Ej. Conteos descuadrados, merma, desperdicio, etc."
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)} disabled={loading}>
            Cancelar
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            {loading ? 'Guardando...' : 'Guardar Ajuste'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
