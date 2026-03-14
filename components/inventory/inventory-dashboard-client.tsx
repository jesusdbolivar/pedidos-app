'use client';

// PASO 4 — Rediseño compacto con modales y auditoría asíncrona paginada
// Depende de: app/actions/inventory-settings.ts
// Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx

// a) Estados eliminados: ninguno; se preservaron todos los estados existentes.
// b) Estados agregados: addIngredientOpen, addConsumableOpen, editAlertTarget, currentPage y pageSize para abrir/cerrar modales y paginar auditoría con fetch asíncrono.
// c) Decisión de estado de formularios: viven en el componente padre para reutilizar exactamente la lógica existente (toasts, server actions y reload), evitando duplicación entre vistas y modales.

import { useCallback, useEffect, useMemo, useState } from 'react';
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
import {
  AlertTriangle,
  Boxes,
  ChevronLeft,
  ChevronRight,
  FlaskConical,
  MoreHorizontal,
  Package2,
  Settings2,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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

interface AuditApiResponse {
  transactions: TransactionItem[];
  total: number;
  page: number;
  pageSize: number;
}

interface AddIngredientDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  unitTypes: UnitTypeItem[];
  ingredientName: string;
  setIngredientName: (value: string) => void;
  ingredientUnitTypeId: string;
  setIngredientUnitTypeId: (value: string) => void;
  ingredientInitialStock: string;
  setIngredientInitialStock: (value: string) => void;
  ingredientMinAlert: string;
  setIngredientMinAlert: (value: string) => void;
  creatingIngredient: boolean;
  onCreate: () => Promise<void>;
}

// Modal para alta de ingredientes sin ocupar espacio permanente en la página.
function AddIngredientDialog({
  open,
  onOpenChange,
  unitTypes,
  ingredientName,
  setIngredientName,
  ingredientUnitTypeId,
  setIngredientUnitTypeId,
  ingredientInitialStock,
  setIngredientInitialStock,
  ingredientMinAlert,
  setIngredientMinAlert,
  creatingIngredient,
  onCreate,
}: AddIngredientDialogProps) {
  const unitTypeLabel = (unitType: UnitTypeItem) => {
    if (unitType.name === 'weight') return 'Peso (g)';
    if (unitType.name === 'volume') return 'Volumen (ml)';
    return 'Conteo (und)';
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Agregar ingrediente</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Nombre</Label>
            <Input
              value={ingredientName}
              onChange={(e) => setIngredientName(e.target.value)}
              placeholder="Ej: Carne molida"
            />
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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label>Stock inicial (base)</Label>
              <Input
                type="number"
                value={ingredientInitialStock}
                onChange={(e) => setIngredientInitialStock(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label>Alerta mínima (base)</Label>
              <Input
                type="number"
                value={ingredientMinAlert}
                onChange={(e) => setIngredientMinAlert(e.target.value)}
              />
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={creatingIngredient || unitTypes.length === 0} onClick={onCreate}>
            {creatingIngredient ? 'Creando...' : 'Agregar ingrediente'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface EditAlertDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  ingredient: IngredientItem | null;
  value: string;
  onValueChange: (value: string) => void;
  onSave: () => Promise<void>;
}

// Modal para editar rápidamente el umbral mínimo sin ensanchar la fila de la tabla.
function EditAlertDialog({ open, onOpenChange, ingredient, value, onValueChange, onSave }: EditAlertDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Editar alerta mínima</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-sm text-muted-foreground">
            {ingredient ? `Ingrediente: ${ingredient.name}` : 'Selecciona un ingrediente'}
          </p>
          <div className="space-y-1">
            <Label>Mínimo de alerta ({ingredient?.unit ?? 'und'})</Label>
            <Input type="number" value={value} onChange={(e) => onValueChange(e.target.value)} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={onSave}>Guardar alerta</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface AddConsumableDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  consumableName: string;
  setConsumableName: (value: string) => void;
  consumableInitialStock: string;
  setConsumableInitialStock: (value: string) => void;
  creatingConsumable: boolean;
  onCreate: () => Promise<void>;
}

// Modal para alta de consumibles manteniendo la vista principal compacta.
function AddConsumableDialog({
  open,
  onOpenChange,
  consumableName,
  setConsumableName,
  consumableInitialStock,
  setConsumableInitialStock,
  creatingConsumable,
  onCreate,
}: AddConsumableDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Agregar consumible</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1">
            <Label>Nombre</Label>
            <Input
              value={consumableName}
              onChange={(e) => setConsumableName(e.target.value)}
              placeholder="Ej: Caja mediana"
            />
          </div>
          <div className="space-y-1">
            <Label>Stock inicial (und)</Label>
            <Input
              type="number"
              value={consumableInitialStock}
              onChange={(e) => setConsumableInitialStock(e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button disabled={creatingConsumable} onClick={onCreate}>
            {creatingConsumable ? 'Creando...' : 'Agregar consumible'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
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

  const [addIngredientOpen, setAddIngredientOpen] = useState(false);
  const [addConsumableOpen, setAddConsumableOpen] = useState(false);
  const [editAlertTarget, setEditAlertTarget] = useState<IngredientItem | null>(null);
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [auditTransactions, setAuditTransactions] = useState<TransactionItem[]>(transactions.slice(0, 20));
  const [auditTotal, setAuditTotal] = useState(transactions.length);
  const [auditLoading, setAuditLoading] = useState(false);
  const [auditError, setAuditError] = useState<string | null>(null);

  const lowIngredients = useMemo(
    () => ingredients.filter((i) => i.stock <= i.minStock).length,
    [ingredients]
  );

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

  const totalPages = Math.max(1, Math.ceil(auditTotal / pageSize));

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  const fetchAuditTransactions = useCallback(async () => {
    setAuditLoading(true);
    setAuditError(null);

    try {
      const params = new URLSearchParams({
        businessId,
        page: String(currentPage),
        pageSize: String(pageSize),
      });

      const response = await fetch(`/api/inventory/transactions?${params.toString()}`, {
        method: 'GET',
        cache: 'no-store',
      });

      if (!response.ok) {
        throw new Error('No se pudieron cargar los movimientos de auditoría');
      }

      const result = (await response.json()) as AuditApiResponse;
      setAuditTransactions(result.transactions ?? []);
      setAuditTotal(result.total ?? 0);
    } catch (_error) {
      // Fallback defensivo si la API falla: usamos el arreglo inicial recibido por props.
      const start = (currentPage - 1) * pageSize;
      const end = start + pageSize;
      setAuditTransactions(transactions.slice(start, end));
      setAuditTotal(transactions.length);
      setAuditError('No se pudo sincronizar auditoría en tiempo real; mostrando datos locales.');
    } finally {
      setAuditLoading(false);
    }
  }, [businessId, currentPage, pageSize, transactions]);

  useEffect(() => {
    fetchAuditTransactions();
  }, [fetchAuditTransactions]);

  const rangeStart = auditTotal === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const rangeEnd = auditTotal === 0
    ? 0
    : Math.min((currentPage - 1) * pageSize + auditTransactions.length, auditTotal);

  const handleCreateIngredient = async () => {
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
    setAddIngredientOpen(false);
    window.location.reload();
  };

  const handleCreateConsumable = async () => {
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
    setAddConsumableOpen(false);
    window.location.reload();
  };

  const handleSaveAlert = async () => {
    if (!editAlertTarget) return;

    const value = Number(alertDraft[editAlertTarget.id] ?? editAlertTarget.minStock);
    const result = await updateIngredientAlert({
      businessId,
      ingredientId: editAlertTarget.id,
      minStockAlertInBase: value,
    });

    if (!result.success) {
      toast.error(result.error || 'No se pudo actualizar la alerta');
      return;
    }

    toast.success('Alerta mínima actualizada');
    setEditAlertTarget(null);
    window.location.reload();
  };

  return (
    <div className="space-y-6">
      <Card className="border-2 border-orange-100 bg-linear-to-br from-orange-50 to-white">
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
        <Card className={lowIngredients > 0 ? 'border-amber-200 bg-amber-50/70' : 'border-emerald-200 bg-emerald-50/70'}>
          <CardHeader className="pb-2">
            <CardDescription>Alertas de bajo stock</CardDescription>
            <CardTitle className="text-3xl flex items-center gap-2">
              <AlertTriangle className={lowIngredients > 0 ? 'h-5 w-5 text-amber-600' : 'h-5 w-5 text-emerald-600'} />
              {lowIngredients}
            </CardTitle>
          </CardHeader>
        </Card>
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <FlaskConical className="h-5 w-5 text-blue-600" />
              Ingredientes ({ingredients.length})
            </CardTitle>
            <CardDescription>Controla niveles y alertas mínimas con acciones rápidas.</CardDescription>
          </div>
          <Button onClick={() => setAddIngredientOpen(true)}>+ Agregar ingrediente</Button>
        </CardHeader>
        <CardContent>
          {ingredients.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no tienes ingredientes registrados.</p>
          ) : (
            <div className={ingredients.length > 8 ? 'max-h-80 overflow-y-auto rounded-md border' : 'rounded-md border'}>
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background z-10 border-b text-left text-muted-foreground">
                  <tr>
                    <th className="py-2 px-3 font-medium">Nombre</th>
                    <th className="py-2 px-3 font-medium">Stock actual</th>
                    <th className="py-2 px-3 font-medium">Mínimo</th>
                    <th className="py-2 px-3 font-medium">Estado</th>
                    <th className="py-2 px-3 text-right font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {ingredients.map((item) => {
                    const isCritical = item.stock === 0;
                    const isLow = item.stock <= item.minStock;
                    return (
                      <tr key={item.id} className="border-b last:border-0">
                        <td className="py-2 px-3 font-medium">{item.name}</td>
                        <td className="py-2 px-3">{item.stock} {item.unit}</td>
                        <td className="py-2 px-3">{item.minStock} {item.unit}</td>
                        <td className="py-2 px-3">
                          {isCritical ? (
                            <Badge variant="destructive">Crítico</Badge>
                          ) : isLow ? (
                            <Badge className="bg-amber-100 text-amber-800">Bajo stock</Badge>
                          ) : (
                            <Badge className="bg-emerald-100 text-emerald-800">OK</Badge>
                          )}
                        </td>
                        <td className="py-2 px-3 text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button variant="ghost" size="icon" aria-label={`Acciones de ${item.name}`}>
                                <MoreHorizontal className="h-4 w-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem
                                onClick={() => {
                                  setAdjustTarget({ id: item.id, name: item.name, type: 'ingredient', currentStock: item.stock });
                                }}
                              >
                                Ajustar stock
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                onClick={() => {
                                  setAlertDraft((prev) => ({ ...prev, [item.id]: String(item.minStock) }));
                                  setEditAlertTarget(item);
                                }}
                              >
                                Editar alerta mínima
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Package2 className="h-5 w-5 text-purple-600" />
              Consumibles ({consumables.length})
            </CardTitle>
            <CardDescription>Administra empaques e insumos de conteo entero.</CardDescription>
          </div>
          <Button onClick={() => setAddConsumableOpen(true)}>+ Agregar consumible</Button>
        </CardHeader>
        <CardContent>
          {consumables.length === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no tienes consumibles registrados.</p>
          ) : (
            <div className={consumables.length > 8 ? 'max-h-80 overflow-y-auto rounded-md border' : 'rounded-md border'}>
              <table className="w-full text-sm">
                <thead className="sticky top-0 bg-background z-10 border-b text-left text-muted-foreground">
                  <tr>
                    <th className="py-2 px-3 font-medium">Nombre</th>
                    <th className="py-2 px-3 font-medium">Stock (und)</th>
                    <th className="py-2 px-3 font-medium">Estado</th>
                    <th className="py-2 px-3 text-right font-medium">Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {consumables.map((item) => (
                    <tr key={item.id} className="border-b last:border-0">
                      <td className="py-2 px-3 font-medium">{item.name}</td>
                      <td className="py-2 px-3">{item.stock}</td>
                      <td className="py-2 px-3">
                        {item.stock === 0 ? (
                          <Badge variant="destructive">Sin stock</Badge>
                        ) : (
                          <Badge className="bg-emerald-100 text-emerald-800">OK</Badge>
                        )}
                      </td>
                      <td className="py-2 px-3 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon" aria-label={`Acciones de ${item.name}`}>
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => {
                                setAdjustTarget({ id: item.id, name: item.name, type: 'consumable', currentStock: item.stock });
                              }}
                            >
                              Ajustar stock
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle>Auditoría de movimientos</CardTitle>
            <CardDescription>
              Historial de deducciones, reversión y ajustes de inventario con referencia de orden.
            </CardDescription>
          </div>
          <div className="w-full sm:w-44">
            <Select
              value={String(pageSize)}
              onValueChange={(value) => {
                setPageSize(Number(value));
                setCurrentPage(1);
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Registros por página" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="10">10 por página</SelectItem>
                <SelectItem value="20">20 por página</SelectItem>
                <SelectItem value="50">50 por página</SelectItem>
                <SelectItem value="100">100 por página</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {auditError && (
            <p className="text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-md p-2">
              {auditError}
            </p>
          )}

          {!auditLoading && auditTotal === 0 ? (
            <p className="text-sm text-muted-foreground">Aún no hay movimientos registrados.</p>
          ) : (
            <>
              <div className="overflow-x-auto rounded-md border">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b text-left text-muted-foreground">
                      <th className="py-2 px-3 font-medium">Fecha</th>
                      <th className="py-2 px-3 font-medium">Tipo</th>
                      <th className="py-2 px-3 font-medium">Ítem</th>
                      <th className="py-2 px-3 font-medium">Cambio</th>
                      <th className="hidden md:table-cell py-2 px-3 font-medium">Stock final</th>
                      <th className="py-2 px-3 font-medium">Orden</th>
                      <th className="hidden md:table-cell py-2 px-3 font-medium">Notas</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLoading ? (
                      <tr>
                        <td colSpan={7} className="py-8 text-center text-sm text-muted-foreground">
                          Cargando movimientos...
                        </td>
                      </tr>
                    ) : auditTransactions.map((tx) => (
                      <tr key={tx.id} className="border-b last:border-0 align-top">
                        <td className="py-2 px-3 whitespace-nowrap">
                          <FormattedDate date={tx.createdAt} formatStr="dd/MM/yyyy HH:mm:ss" />
                        </td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          <Badge className={txTypeBadge[tx.transactionType]}>{txTypeLabel[tx.transactionType]}</Badge>
                        </td>
                        <td className="py-2 px-3">
                          <div className="font-medium">{tx.itemName}</div>
                          <div className="text-xs text-muted-foreground">{tx.itemType}</div>
                        </td>
                        <td className={`py-2 px-3 whitespace-nowrap font-semibold ${tx.quantityChange < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                          {tx.quantityChange > 0 ? '+' : ''}{tx.quantityChange}
                        </td>
                        <td className="hidden md:table-cell py-2 px-3 whitespace-nowrap">{tx.stockAfter}</td>
                        <td className="py-2 px-3 whitespace-nowrap">
                          {tx.orderNumber ? (
                            <div>
                              <div>#{tx.orderNumber}</div>
                              {tx.orderStatus && <div className="text-xs text-muted-foreground capitalize">{tx.orderStatus}</div>}
                            </div>
                          ) : (
                            <span className="text-muted-foreground">-</span>
                          )}
                        </td>
                        <td className="hidden md:table-cell py-2 px-3 min-w-55">{tx.notes || '-'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Mostrando {rangeStart}–{rangeEnd} de {auditTotal} movimientos
                </p>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((prev) => Math.max(1, prev - 1))}
                    disabled={currentPage <= 1 || auditLoading}
                  >
                    <ChevronLeft className="h-4 w-4 mr-1" />
                    Anterior
                  </Button>
                  <span className="text-sm text-muted-foreground min-w-27.5 text-center">
                    Página {currentPage} de {totalPages}
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setCurrentPage((prev) => Math.min(totalPages, prev + 1))}
                    disabled={currentPage >= totalPages || auditLoading}
                  >
                    Siguiente
                    <ChevronRight className="h-4 w-4 ml-1" />
                  </Button>
                </div>
              </div>
            </>
          )}
        </CardContent>
      </Card>

      <AddIngredientDialog
        open={addIngredientOpen}
        onOpenChange={setAddIngredientOpen}
        unitTypes={unitTypes}
        ingredientName={ingredientName}
        setIngredientName={setIngredientName}
        ingredientUnitTypeId={ingredientUnitTypeId}
        setIngredientUnitTypeId={setIngredientUnitTypeId}
        ingredientInitialStock={ingredientInitialStock}
        setIngredientInitialStock={setIngredientInitialStock}
        ingredientMinAlert={ingredientMinAlert}
        setIngredientMinAlert={setIngredientMinAlert}
        creatingIngredient={creatingIngredient}
        onCreate={handleCreateIngredient}
      />

      <EditAlertDialog
        open={Boolean(editAlertTarget)}
        onOpenChange={(open) => {
          if (!open) setEditAlertTarget(null);
        }}
        ingredient={editAlertTarget}
        value={editAlertTarget ? (alertDraft[editAlertTarget.id] ?? String(editAlertTarget.minStock)) : '0'}
        onValueChange={(value) => {
          if (!editAlertTarget) return;
          setAlertDraft((prev) => ({ ...prev, [editAlertTarget.id]: value }));
        }}
        onSave={handleSaveAlert}
      />

      <AddConsumableDialog
        open={addConsumableOpen}
        onOpenChange={setAddConsumableOpen}
        consumableName={consumableName}
        setConsumableName={setConsumableName}
        consumableInitialStock={consumableInitialStock}
        setConsumableInitialStock={setConsumableInitialStock}
        creatingConsumable={creatingConsumable}
        onCreate={handleCreateConsumable}
      />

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
