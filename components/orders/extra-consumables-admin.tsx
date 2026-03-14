'use client';

import { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createClient } from '@/lib/supabase/client';
import { addExtraConsumableToOrder, removeExtraConsumableFromOrder } from '@/app/actions/inventory';
import { toast } from 'sonner';
import { Trash2, Loader2 } from 'lucide-react';


interface ExtraConsumablesAdminProps {
  orderId: string;
  businessId: string;
}

export function ExtraConsumablesAdmin({ orderId, businessId }: ExtraConsumablesAdminProps) {
  const [consumables, setConsumables] = useState<any[]>([]);
  const [selectedConsumable, setSelectedConsumable] = useState('');
  const [quantity, setQuantity] = useState('');
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(false);
  const [history, setHistory] = useState<any[]>([]);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const supabase = useMemo(() => createClient(), []);



  const refetchHistory = useCallback(async () => {
    const { data } = await supabase
      .from('order_consumables')
      .select('id, quantity, is_manual_addition, deducted_at, consumable:consumables(name)')
      .eq('order_id', orderId)
      .eq('is_manual_addition', true)
      .order('deducted_at', { ascending: false });
    if (data) setHistory(data);
  }, [orderId, supabase]);

  useEffect(() => {
    // Fetch available consumables
    const fetchConsumables = async () => {
      const { data } = await supabase
        .from('consumables')
        .select('id, name, stock_units')
        .eq('business_id', businessId)
        .order('name');
      if (data) setConsumables(data);
    };

    fetchConsumables();
    refetchHistory();
  }, [businessId, refetchHistory, supabase]);

  const handleRemove = async (id: string) => {
    if (!confirm('¿Devolver este ítem al inventario?')) return;
    setDeletingId(id);
    try {
      const res = await removeExtraConsumableFromOrder(id, businessId);
      if (res.success) {
        toast.success('Restaurado al inventario');
        refetchHistory();
      } else {
        toast.error(res.error);
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleAdd = async () => {
    if (!selectedConsumable) return toast.error('Selecciona un empaque');
    if (!quantity || Number(quantity) <= 0) return toast.error('Cantidad inválida');
    
    setLoading(true);
    try {
      const res = await addExtraConsumableToOrder(
        orderId, 
        businessId, 
        selectedConsumable, 
        Number(quantity), 
        notes || 'Cargo manual de empaque / extra'
      );
      
      if (res.success) {
        toast.success('Empaque agregado y descontado del inventario');
        setSelectedConsumable('');
        setQuantity('');
        setNotes('');
        refetchHistory();
      } else {
        toast.error(res.error);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card className="mt-4">
      <CardHeader>
        <CardTitle className="text-sm font-semibold">Empaques y Consumibles Extra</CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        
        <div className="grid grid-cols-1 md:grid-cols-4 gap-2">
          <div className="md:col-span-2 space-y-1">
            <Label className="text-xs">Consumible</Label>
            <Select value={selectedConsumable} onValueChange={setSelectedConsumable}>
              <SelectTrigger>
                <SelectValue placeholder="Seleccionar..." />
              </SelectTrigger>
              <SelectContent>
                {consumables.map(c => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.name} (Disp: {c.stock_units})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Cantidad</Label>
            <Input 
              type="number" 
              placeholder="Ej. 2" 
              value={quantity} 
              onChange={e => setQuantity(e.target.value)} 
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Justificación</Label>
            <Input 
              type="text" 
              placeholder="Ej. Salsas extra" 
              value={notes} 
              onChange={e => setNotes(e.target.value)} 
            />
          </div>
        </div>
        <Button onClick={handleAdd} disabled={loading || !selectedConsumable || !quantity} variant="secondary" size="sm" className="w-full">
          Agregar Extra (Descuenta del Inventory)
        </Button>

        {history.length > 0 && (
          <div className="pt-4 mt-4 border-t">
            <h4 className="text-xs font-semibold mb-2">Historial de Extras</h4>
            <ul className="text-sm space-y-2">
              {history.map(item => (
                <li key={item.id} className="text-muted-foreground flex justify-between items-center bg-muted/30 p-1.5 rounded">
                  <div className="flex flex-col">
                    <span className="font-medium text-foreground">{item.quantity}x {item.consumable?.name}</span>
                    <span className="text-[10px] opacity-70">{new Date(item.deducted_at).toLocaleString()}</span>
                  </div>
                  <Button 
                    variant="ghost" 
                    size="sm" 
                    className="h-6 w-6 p-0 text-red-500 hover:text-red-700 hover:bg-red-100"
                    onClick={() => handleRemove(item.id)}
                    disabled={deletingId === item.id}
                  >
                    {deletingId === item.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <Trash2 className="h-3 w-3" />}
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
