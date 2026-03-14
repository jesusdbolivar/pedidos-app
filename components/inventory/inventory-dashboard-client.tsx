'use client';

// PASO 3 — Centro visual de inventario
// Depende de: app/actions/inventory-settings.ts
// Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx

import { useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Package2, AlertTriangle, Boxes, FlaskConical, Settings2 } from 'lucide-react';
import { updateInventorySettings } from '@/app/actions/inventory-settings';
import { ManualAdjustDialog } from '@/components/inventory/manual-adjust-dialog';
import { createConsumable, createIngredient, updateIngredientAlert } from '@/app/actions/inventory-catalog';
import { FormattedDate } from '@/components/ui/formatted-date';

type IngredientItem = {
  id: string;
  name: string;
  stock: number;
  minStock: number;
  unit: 'g' | 'ml' | 'unit';
};

type ConsumableItem = {
  id: string;
  name: string;
  stock: number;
};

type UnitTypeItem = {
  id: string;
  name: string;
  baseUnit: 'g' | 'ml' | 'unit';
};

type TransactionItem = {
  id: string;
  createdAt: string;
  transactionType: 'purchase' | 'order_deduction' | 'order_reversal' | 'manual_adjustment' | 'manual_addition' | 'manual_reversal';
  quantityChange: number;
  stockAfter: number;
  notes: string;
  itemName: string;
  itemType: 'Ingrediente' | 'Consumible';
  orderId: string | null;
  orderNumber: number | null;
  orderStatus: string | null;
};

interface InventoryDashboardClientProps {
  businessId: string;
  initialIsEnabled: boolean;
  initialDeductionStatus: string;
  ingredients: IngredientItem[];
  consumables: ConsumableItem[];
  unitTypes: UnitTypeItem[];
  transactions: TransactionItem[];
}

export function InventoryDashboardClient({
  businessId,
  initialIsEnabled,
  initialDeductionStatus,
  ingredients,
  consumables,
  unitTypes,
  transactions,
}: InventoryDashboardClientProps) {
  const [isEnabled, setIsEnabled] = useState(initialIsEnabled);
  const [deductionStatus, setDeductionStatus] = useState(initialDeductionStatus || 'confirmed');
  const [saving, setSaving] = useState(false);
  const [creatingIngredient, setCreatingIngredient] = useState(false);
  const [creatingConsumable, setCreatingConsumable] = useState(false);
  const [ingredientName, setIngredientName] = useState('');
  const [ingredientUnitTypeId, setIngredientUnitTypeId] = useState(unitTypes[0]?.id || '');
  const [ingredientInitialStock, setIngredientInitialStock] = useState('0');
  const [ingredientMinAlert, setIngredientMinAlert] = useState('0');
  const [consumableName, setConsumableName] = useState('');
  const [consumableInitialStock, setConsumableInitialStock] = useState('0');
  const [alertDraft, setAlertDraft] = useState<Record<string, string>>({});
  const [adjustTarget, setAdjustTarget] = useState<
    | { id: string; name: string; type: 'ingredient' | 'consumable'; currentStock: number }
    | null
  >(null);

  const lowIngredients = useMemo(
    () => ingredients.filter((i) => i.stock <= i.minStock).length,
    [ingredients]
  );

  const unitTypeLabel = (unitType: UnitTypeItem) => {
    if (unitType.name === 'weight') return 'Peso (g)';
    if (unitType.name === 'volume') return 'Volumen (ml)';
    return 'Conteo (und)';
  };

  const saveSettings = async (nextEnabled: boolean, nextStatus: string) => {
    setSaving(true);
    const result = await updateInventorySettings(businessId, nextEnabled, nextStatus);
    if (!result.success) {
      toast.error(result.error || 'No se pudo guardar la configuración');
      setSaving(false);
      return false;
    }
    toast.success('Configuración de inventario actualizada');
    setSaving(false);
    return true;
  };

  const txTypeLabel: Record<TransactionItem['transactionType'], string> = {
    purchase: 'Compra',
    order_deduction: 'Deducción por orden',
    order_reversal: 'Reversión de orden',
    manual_adjustment: 'Ajuste manual',
    manual_addition: 'Adición manual',
    manual_reversal: 'Reversión manual',
  };

  const txTypeBadge: Record<TransactionItem['transactionType'], string> = {
    purchase: 'bg-blue-100 text-blue-800',
    order_deduction: 'bg-orange-100 text-orange-800',
    order_reversal: 'bg-emerald-100 text-emerald-800',
    manual_adjustment: 'bg-zinc-100 text-zinc-800',
    manual_addition: 'bg-violet-100 text-violet-800',
    manual_reversal: 'bg-sky-100 text-sky-800',
  };

  return (
    <div className="space-y-6">
      <Card className="border-2 border-orange-100 bg-gradient-to-br from-orange-50 to-white">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings2 className="h-5 w-5 text-orange-600" />
            Configuración de inventario
          </CardTitle>
          <CardDescription>
            Activa o desactiva inventario por negocio y elige en qué estado del pedido se descuenta stock.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-2">
          <div className="space-y-2">
            <Label>Inventario activo</Label>
            <div className="flex items-center gap-3">
              <Switch
                checked={isEnabled}
                disabled={saving}
                onCheckedChange={async (checked) => {
                  const prev = isEnabled;
                  setIsEnabled(checked);
                  const ok = await saveSettings(checked, deductionStatus);
                  if (!ok) setIsEnabled(prev);
                }}
              />
              <span className="text-sm text-muted-foreground">
                {isEnabled ? 'Activo: se valida y deduce stock' : 'Inactivo: pedidos sin descuento de inventario'}
              </span>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Estado para deducción automática</Label>
            <Select
              value={deductionStatus}
              onValueChange={async (value) => {
                const prev = deductionStatus;
                setDeductionStatus(value);
                const ok = await saveSettings(isEnabled, value);
                if (!ok) setDeductionStatus(prev);
              }}
              disabled={saving}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pending">Pendiente</SelectItem>
                <SelectItem value="confirmed">Confirmado</SelectItem>
                <SelectItem value="preparing">En preparación</SelectItem>
                <SelectItem value="ready">Listo</SelectItem>
                <SelectItem value="delivered">Entregado</SelectItem>
                <SelectItem value="completed">Completado</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Agregar ingrediente</CardTitle>
            <CardDescription>Define nombre, tipo de unidad base y umbral de alerta.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label>Nombre</Label>
              <Input value={ingredientName} onChange={(e) => setIngredientName(e.target.value)} placeholder="Ej: Carne molida" />
            </div>

            <div className="space-y-1">
              <Label>Tipo de unidad</Label>
              <Select value={ingredientUnitTypeId} onValueChange={setIngredientUnitTypeId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona tipo" />
                </SelectTrigger>
                <SelectContent>
                  {unitTypes.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{unitTypeLabel(u)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label>Stock inicial (base)</Label>
                <Input type="number" value={ingredientInitialStock} onChange={(e) => setIngredientInitialStock(e.target.value)} />
              </div>
              <div className="space-y-1">
                <Label>Alerta mínima (base)</Label>
                <Input type="number" value={ingredientMinAlert} onChange={(e) => setIngredientMinAlert(e.target.value)} />
              </div>
            </div>

            <Button
              className="w-full"
              disabled={creatingIngredient || unitTypes.length === 0}
              onClick={async () => {
                if (unitTypes.length === 0) {
                  toast.error('No hay tipos de unidad disponibles');
                  return;
                }
                setCreatingIngredient(true);
                const result = await createIngredient({
                  businessId,
                  name: ingredientName,
                  unitTypeId: ingredientUnitTypeId,
                  initialStockInBase: Number(ingredientInitialStock || 0),
                  minStockAlertInBase: Number(ingredientMinAlert || 0),
                });
                if (!result.success) {
                  toast.error(result.error || 'No se pudo crear el ingrediente');
                  setCreatingIngredient(false);
                  return;
                }
                toast.success('Ingrediente creado');
                window.location.reload();
              }}
            >
              {creatingIngredient ? 'Creando...' : 'Agregar ingrediente'}
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Agregar consumible</CardTitle>
            <CardDescription>Registra empaques o insumos de conteo entero.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="space-y-1">
              <Label>Nombre</Label>
              <Input value={consumableName} onChange={(e) => setConsumableName(e.target.value)} placeholder="Ej: Caja mediana" />
            </div>
            <div className="space-y-1">
              <Label>Stock inicial (und)</Label>
              <Input type="number" value={consumableInitialStock} onChange={(e) => setConsumableInitialStock(e.target.value)} />
            </div>
            <Button
              className="w-full"
              disabled={creatingConsumable}
              onClick={async () => {
                setCreatingConsumable(true);
                const result = await createConsumable({
                  businessId,
                  name: consumableName,
                  initialStockUnits: Number(consumableInitialStock || 0),
                });
                if (!result.success) {
                  toast.error(result.error || 'No se pudo crear el consumible');
                  setCreatingConsumable(false);
                  return;
                }
                toast.success('Consumible creado');
                window.location.reload();
              }}
            >
              {creatingConsumable ? 'Creando...' : 'Agregar consumible'}
            </Button>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 grid-cols-1 md:grid-cols-3">
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Ingredientes</CardDescription>
            <CardTitle className="text-3xl flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-blue-600" />
              {ingredients.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Consumibles</CardDescription>
            <CardTitle className="text-3xl flex items-center gap-2">
              <Boxes className="h-5 w-5 text-purple-600" />
              {consumables.length}
            </CardTitle>
          </CardHeader>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardDescription>Alertas de bajo stock</CardDescription>
            <CardTitle className="text-3xl flex items-center gap-2">
              <AlertTriangle className="h-5 w-5 text-red-600" />
              {lowIngredients}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <FlaskConical className="h-5 w-5 text-blue-600" />
            Ingredientes
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {ingredients.length === 0 && <p className="text-sm text-muted-foreground">Aún no tienes ingredientes registrados.</p>}
          {ingredients.map((item) => (
            <div key={item.id} className="flex items-center justify-between border rounded-md p-3">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-muted-foreground">Stock: {item.stock} {item.unit} · Mínimo: {item.minStock} {item.unit}</p>
              </div>
              <div className="flex items-center gap-2">
                <Input
                  type="number"
                  className="w-28"
                  value={alertDraft[item.id] ?? item.minStock.toString()}
                  onChange={(e) => setAlertDraft((prev) => ({ ...prev, [item.id]: e.target.value }))}
                />
                <Button
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    const value = Number(alertDraft[item.id] ?? item.minStock);
                    const result = await updateIngredientAlert({
                      businessId,
                      ingredientId: item.id,
                      minStockAlertInBase: value,
                    });
                    if (!result.success) {
                      toast.error(result.error || 'No se pudo actualizar la alerta');
                      return;
                    }
                    toast.success('Alerta mínima actualizada');
                    window.location.reload();
                  }}
                >
                  Guardar alerta
                </Button>
                {item.stock <= item.minStock && <Badge variant="destructive">Bajo stock</Badge>}
                <Button variant="outline" size="sm" onClick={() => setAdjustTarget({ id: item.id, name: item.name, type: 'ingredient', currentStock: item.stock })}>
                  Ajustar stock
                </Button>
              </div>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Package2 className="h-5 w-5 text-purple-600" />
            Consumibles
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {consumables.length === 0 && <p className="text-sm text-muted-foreground">Aún no tienes consumibles registrados.</p>}
          {consumables.map((item) => (
            <div key={item.id} className="flex items-center justify-between border rounded-md p-3">
              <div>
                <p className="font-medium">{item.name}</p>
                <p className="text-sm text-muted-foreground">Stock: {item.stock} und</p>
              </div>
              <Button variant="outline" size="sm" onClick={() => setAdjustTarget({ id: item.id, name: item.name, type: 'consumable', currentStock: item.stock })}>
                Ajustar stock
              </Button>
            </div>
          ))}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Auditoría visual de movimientos</CardTitle>
          <CardDescription>
            Historial de deducciones, reversión y ajustes de inventario con referencia de orden.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {transactions.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay movimientos registrados.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-muted-foreground">
                    <th className="py-2 pr-3 font-medium">Fecha</th>
                    <th className="py-2 pr-3 font-medium">Tipo</th>
                    <th className="py-2 pr-3 font-medium">Ítem</th>
                    <th className="py-2 pr-3 font-medium">Cambio</th>
                    <th className="py-2 pr-3 font-medium">Stock final</th>
                    <th className="py-2 pr-3 font-medium">Orden</th>
                    <th className="py-2 pr-0 font-medium">Notas</th>
                  </tr>
                </thead>
                <tbody>
                  {transactions.map((tx) => (
                    <tr key={tx.id} className="border-b last:border-0 align-top">
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <FormattedDate date={tx.createdAt} formatStr="dd/MM/yyyy HH:mm:ss" />
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        <Badge className={txTypeBadge[tx.transactionType]}>{txTypeLabel[tx.transactionType]}</Badge>
                      </td>
                      <td className="py-2 pr-3">
                        <div className="font-medium">{tx.itemName}</div>
                        <div className="text-xs text-muted-foreground">{tx.itemType}</div>
                      </td>
                      <td className={`py-2 pr-3 whitespace-nowrap font-semibold ${tx.quantityChange < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                        {tx.quantityChange > 0 ? '+' : ''}{tx.quantityChange}
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{tx.stockAfter}</td>
                      <td className="py-2 pr-3 whitespace-nowrap">
                        {tx.orderNumber ? (
                          <div>
                            <div>#{tx.orderNumber}</div>
                            {tx.orderStatus && <div className="text-xs text-muted-foreground capitalize">{tx.orderStatus}</div>}
                          </div>
                        ) : (
                          <span className="text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="py-2 pr-0 min-w-[220px]">{tx.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {adjustTarget && (
        <ManualAdjustDialog
          open={!!adjustTarget}
          onOpenChange={(open) => {
            if (!open) setAdjustTarget(null);
          }}
          businessId={businessId}
          itemId={adjustTarget.id}
          itemName={adjustTarget.name}
          itemType={adjustTarget.type}
          currentStock={adjustTarget.currentStock}
          onSuccess={() => window.location.reload()}
        />
      )}
    </div>
  );
}
