'use client';

// PASO 5 — Edición y eliminación de ingredientes/consumibles
// Depende de: app/actions/inventory-settings.ts
// Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx

import { useCallback, useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertTriangle, Boxes, ChevronLeft, ChevronRight, FlaskConical, MoreHorizontal, Package2, Settings2, Activity, Plus } from 'lucide-react';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { updateInventorySettings } from '@/app/actions/inventory-settings';
import { ManualAdjustDialog } from '@/components/inventory/manual-adjust-dialog';
import { createConsumable, createIngredient, deleteConsumable, deleteIngredient, updateConsumable, updateIngredient, updateIngredientAlert } from '@/app/actions/inventory-catalog';
import { FormattedDate } from '@/components/ui/formatted-date';

type IngredientItem = { id: string; name: string; stock: number; minStock: number; unit: 'g' | 'ml' | 'unit'; };
type ConsumableItem = { id: string; name: string; stock: number; };
type UnitTypeItem = { id: string; name: string; baseUnit: 'g' | 'ml' | 'unit'; };
type TransactionItem = { id: string; createdAt: string; transactionType: 'purchase' | 'order_deduction' | 'order_reversal' | 'manual_adjustment' | 'manual_addition' | 'manual_reversal'; quantityChange: number; stockAfter: number; notes: string; itemName: string; itemType: 'Ingrediente' | 'Consumible'; orderId: string | null; orderNumber: number | null; orderStatus: string | null; };

interface InventoryDashboardClientProps { businessId: string; initialIsEnabled: boolean; initialDeductionStatus: string; ingredients: IngredientItem[]; consumables: ConsumableItem[]; unitTypes: UnitTypeItem[]; transactions: TransactionItem[]; }
interface AuditApiResponse { transactions: TransactionItem[]; total: number; page: number; pageSize: number; }

interface AddIngredientDialogProps { open: boolean; onOpenChange: (open: boolean) => void; unitTypes: UnitTypeItem[]; ingredientName: string; setIngredientName: (value: string) => void; ingredientUnitTypeId: string; setIngredientUnitTypeId: (value: string) => void; ingredientInitialStock: string; setIngredientInitialStock: (value: string) => void; ingredientMinAlert: string; setIngredientMinAlert: (value: string) => void; creatingIngredient: boolean; onCreate: () => Promise<void>; }
function AddIngredientDialog({ open, onOpenChange, unitTypes, ingredientName, setIngredientName, ingredientUnitTypeId, setIngredientUnitTypeId, ingredientInitialStock, setIngredientInitialStock, ingredientMinAlert, setIngredientMinAlert, creatingIngredient, onCreate }: AddIngredientDialogProps) {
  const unitTypeLabel = (u: UnitTypeItem) => u.name === 'weight' ? 'Peso (g)' : u.name === 'volume' ? 'Volumen (ml)' : 'Conteo (und)';
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md border-border/60 shadow-lg rounded-xl!">
        <DialogHeader className="pb-4 border-b border-border/40">
          <DialogTitle className="text-xl font-semibold tracking-tight">Agregar ingrediente</DialogTitle>
        </DialogHeader>
        <div className="space-y-5 py-4">
          <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Nombre</Label><Input value={ingredientName} onChange={(e) => setIngredientName(e.target.value)} placeholder="Ej: Harina de trigo" className="shadow-none bg-muted/20" /></div>
          <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Tipo de unidad</Label><Select value={ingredientUnitTypeId} onValueChange={setIngredientUnitTypeId}><SelectTrigger className="shadow-none bg-muted/20"><SelectValue placeholder="Selecciona tipo" /></SelectTrigger><SelectContent>{unitTypes.map((u) => (<SelectItem key={u.id} value={u.id}>{unitTypeLabel(u)}</SelectItem>))}</SelectContent></Select></div>
          <div className="grid grid-cols-2 gap-4"><div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Stock inicial</Label><Input type="number" value={ingredientInitialStock} onChange={(e) => setIngredientInitialStock(e.target.value)} className="shadow-none bg-muted/20" /></div><div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Alerta mínima</Label><Input type="number" value={ingredientMinAlert} onChange={(e) => setIngredientMinAlert(e.target.value)} className="shadow-none bg-muted/20" /></div></div>
        </div>
        <DialogFooter className="pt-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button>
          <Button disabled={creatingIngredient || unitTypes.length === 0} onClick={onCreate} className="bg-zinc-900 text-zinc-50 hover:bg-zinc-800">{creatingIngredient ? 'Creando...' : 'Agregar ingrediente'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface EditAlertDialogProps { open: boolean; onOpenChange: (open: boolean) => void; ingredient: IngredientItem | null; value: string; onValueChange: (value: string) => void; onSave: () => Promise<void>; }
function EditAlertDialog({ open, onOpenChange, ingredient, value, onValueChange, onSave }: EditAlertDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm border-border/60 shadow-lg rounded-xl!">
        <DialogHeader><DialogTitle className="text-lg font-medium">Límite de Stock</DialogTitle></DialogHeader>
        <div className="space-y-4 py-2">
          <p className="text-sm text-balance text-muted-foreground">{ingredient ? `Establece el punto de reorden para ${ingredient.name}` : ''}</p>
          <div className="space-y-2"><Label>Mínimo ({ingredient?.unit ?? 'und'})</Label><Input type="number" value={value} onChange={(e) => onValueChange(e.target.value)} className="text-lg" /></div>
        </div>
        <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button><Button onClick={onSave} className="bg-amber-600 hover:bg-amber-700 text-white">Guardar</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface AddConsumableDialogProps { open: boolean; onOpenChange: (open: boolean) => void; consumableName: string; setConsumableName: (value: string) => void; consumableInitialStock: string; setConsumableInitialStock: (value: string) => void; creatingConsumable: boolean; onCreate: () => Promise<void>; }
function AddConsumableDialog({ open, onOpenChange, consumableName, setConsumableName, consumableInitialStock, setConsumableInitialStock, creatingConsumable, onCreate }: AddConsumableDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm border-border/60 shadow-lg rounded-xl!">
        <DialogHeader><DialogTitle className="text-xl font-semibold tracking-tight">Agregar Consumible</DialogTitle></DialogHeader>
        <div className="space-y-4 py-3">
          <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Nombre</Label><Input value={consumableName} onChange={(e) => setConsumableName(e.target.value)} placeholder="Ej: Empaques XL" className="shadow-none bg-muted/20" /></div>
          <div className="space-y-1.5"><Label className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Stock inicial (und)</Label><Input type="number" value={consumableInitialStock} onChange={(e) => setConsumableInitialStock(e.target.value)} className="shadow-none bg-muted/20" /></div>
        </div>
        <DialogFooter><Button variant="ghost" onClick={() => onOpenChange(false)}>Cancelar</Button><Button disabled={creatingConsumable} onClick={onCreate} className="bg-zinc-900 text-zinc-50 hover:bg-zinc-800">{creatingConsumable ? 'Creando...' : 'Guardar'}</Button></DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface EditNameDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  value: string;
  onValueChange: (value: string) => void;
  unitTypes?: UnitTypeItem[];
  selectedUnitTypeId?: string;
  onUnitTypeChange?: (value: string) => void;
  loading: boolean;
  onSave: () => Promise<void>;
}
function EditNameDialog({ open, onOpenChange, title, description, value, onValueChange, unitTypes, selectedUnitTypeId, onUnitTypeChange, loading, onSave }: EditNameDialogProps) {
  const unitTypeLabel = (u: UnitTypeItem) => u.name === 'weight' ? 'Peso (g)' : u.name === 'volume' ? 'Volumen (ml)' : 'Conteo (und)';
  const showUnitType = Boolean(unitTypes && onUnitTypeChange);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm border-border/60 shadow-lg rounded-xl!">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold tracking-tight">{title}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <p className="text-sm text-muted-foreground">{description}</p>
          <div className="space-y-1.5">
            <Label className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Nombre</Label>
            <Input value={value} onChange={(e) => onValueChange(e.target.value)} className="shadow-none bg-muted/20" />
          </div>
          {showUnitType && (
            <div className="space-y-1.5">
              <Label className="text-xs uppercase tracking-wider text-muted-foreground font-semibold">Tipo de unidad</Label>
              <Select value={selectedUnitTypeId} onValueChange={onUnitTypeChange}>
                <SelectTrigger className="shadow-none bg-muted/20"><SelectValue placeholder="Selecciona tipo" /></SelectTrigger>
                <SelectContent>
                  {unitTypes?.map((u) => (
                    <SelectItem key={u.id} value={u.id}>{unitTypeLabel(u)}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Cancelar</Button>
          <Button onClick={onSave} disabled={loading || (showUnitType && !selectedUnitTypeId)} className="bg-zinc-900 text-zinc-50 hover:bg-zinc-800">{loading ? 'Guardando...' : 'Guardar cambios'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

interface DeleteConfirmDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description: string;
  loading: boolean;
  onConfirm: () => Promise<void>;
}
function DeleteConfirmDialog({ open, onOpenChange, title, description, loading, onConfirm }: DeleteConfirmDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-sm border-border/60 shadow-lg rounded-xl!">
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold tracking-tight text-red-700">{title}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground py-2">{description}</p>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={loading}>Cancelar</Button>
          <Button onClick={onConfirm} disabled={loading} className="bg-red-600 text-white hover:bg-red-700">{loading ? 'Eliminando...' : 'Eliminar'}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function InventoryDashboardClient({ businessId, initialIsEnabled, initialDeductionStatus, ingredients, consumables, unitTypes, transactions }: InventoryDashboardClientProps) {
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
  
  const [adjustTarget, setAdjustTarget] = useState<{ id: string; name: string; type: 'ingredient' | 'consumable'; currentStock: number } | null>(null);
  const [addIngredientOpen, setAddIngredientOpen] = useState(false);
  const [addConsumableOpen, setAddConsumableOpen] = useState(false);
  const [editAlertTarget, setEditAlertTarget] = useState<IngredientItem | null>(null);
  const [editTarget, setEditTarget] = useState<{ id: string; name: string; type: 'ingredient' | 'consumable' } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; name: string; type: 'ingredient' | 'consumable' } | null>(null);
  const [editNameDraft, setEditNameDraft] = useState('');
  const [editUnitTypeId, setEditUnitTypeId] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [deletingItem, setDeletingItem] = useState(false);
  
  // States para paginación de Ingredientes y Consumibles (Client-side simulating async with loading)
  const [ingPage, setIngPage] = useState(1);
  const [consPage, setConsPage] = useState(1);
  const [isSilentlyLoadingIng, setIsSilentlyLoadingIng] = useState(false);
  const [isSilentlyLoadingCons, setIsSilentlyLoadingCons] = useState(false);
  const ING_PAGE_SIZE = 10;
  const CONS_PAGE_SIZE = 10;
  
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [auditTransactions, setAuditTransactions] = useState<TransactionItem[]>(transactions.slice(0, 10));
  const [auditTotal, setAuditTotal] = useState(transactions.length);
  const [auditLoading, setAuditLoading] = useState(false);

  const lowIngredients = useMemo(() => ingredients.filter((i) => i.stock <= i.minStock).length, [ingredients]);

  const saveSettings = async (nextEnabled: boolean, nextStatus: string) => {
    setSaving(true);
    const result = await updateInventorySettings(businessId, nextEnabled, nextStatus);
    if (!result.success) { toast.error(result.error || 'Error al guardar'); setSaving(false); return false; }
    toast.success('Ajustes guardados');
    setSaving(false); return true;
  };

  const txTypeLabel: Record<TransactionItem['transactionType'], string> = { purchase: 'Compra', order_deduction: 'Deducción (Orden)', order_reversal: 'Reversión (Orden)', manual_adjustment: 'Ajuste', manual_addition: 'Adición', manual_reversal: 'Reversión' };
  const txTypeBadge: Record<TransactionItem['transactionType'], string> = { purchase: 'ring-blue-500/20 bg-blue-50 text-blue-700', order_deduction: 'ring-orange-500/20 bg-orange-50 text-orange-700', order_reversal: 'ring-emerald-500/20 bg-emerald-50 text-emerald-700', manual_adjustment: 'ring-zinc-500/20 bg-zinc-50 text-zinc-700', manual_addition: 'ring-violet-500/20 bg-violet-50 text-violet-700', manual_reversal: 'ring-sky-500/20 bg-sky-50 text-sky-700' };

  // Efectos de simulación de carga asíncrona para UI para ingredientes y consumibles
  useEffect(() => {
    setIsSilentlyLoadingIng(true);
    const timer = setTimeout(() => setIsSilentlyLoadingIng(false), 300);
    return () => clearTimeout(timer);
  }, [ingPage]);

  useEffect(() => {
    setIsSilentlyLoadingCons(true);
    const timer = setTimeout(() => setIsSilentlyLoadingCons(false), 300);
    return () => clearTimeout(timer);
  }, [consPage]);

  const paginatedIngredients = useMemo(() => ingredients.slice((ingPage - 1) * ING_PAGE_SIZE, ingPage * ING_PAGE_SIZE), [ingredients, ingPage]);
  const totalIngPages = Math.max(1, Math.ceil(ingredients.length / ING_PAGE_SIZE));
  
  const paginatedConsumables = useMemo(() => consumables.slice((consPage - 1) * CONS_PAGE_SIZE, consPage * CONS_PAGE_SIZE), [consumables, consPage]);
  const totalConsPages = Math.max(1, Math.ceil(consumables.length / CONS_PAGE_SIZE));

  const totalPages = Math.max(1, Math.ceil(auditTotal / pageSize));
  useEffect(() => { if (currentPage > totalPages) setCurrentPage(totalPages); }, [currentPage, totalPages]);

  const fetchAuditTransactions = useCallback(async () => {
    setAuditLoading(true);
    try {
      const params = new URLSearchParams({ businessId, page: String(currentPage), pageSize: String(pageSize) });
      const response = await fetch(`/api/inventory/transactions?${params.toString()}`, { method: 'GET', cache: 'no-store' });
      if (!response.ok) throw new Error('Error al cargar');
      const result = (await response.json()) as AuditApiResponse;
      setAuditTransactions(result.transactions ?? []); setAuditTotal(result.total ?? 0);
    } catch (_error) {
      const start = (currentPage - 1) * pageSize; const end = start + pageSize;
      setAuditTransactions(transactions.slice(start, end)); setAuditTotal(transactions.length);
    } finally { setAuditLoading(false); }
  }, [businessId, currentPage, pageSize, transactions]);

  useEffect(() => { fetchAuditTransactions(); }, [fetchAuditTransactions]);

  const handleCreateIngredient = async (): Promise<void> => {
    if (unitTypes.length === 0) {
      toast.error('No hay tipos de unidad');
      return;
    }
    setCreatingIngredient(true);
    const result = await createIngredient({ businessId, name: ingredientName, unitTypeId: ingredientUnitTypeId, initialStockInBase: Number(ingredientInitialStock || 0), minStockAlertInBase: Number(ingredientMinAlert || 0) });
    if (!result.success) { toast.error(result.error); setCreatingIngredient(false); return; }
    toast.success('Ingrediente creado'); setAddIngredientOpen(false); window.location.reload();
  };

  const handleCreateConsumable = async (): Promise<void> => {
    setCreatingConsumable(true);
    const result = await createConsumable({ businessId, name: consumableName, initialStockUnits: Number(consumableInitialStock || 0) });
    if (!result.success) { toast.error(result.error); setCreatingConsumable(false); return; }
    toast.success('Consumible creado'); setAddConsumableOpen(false); window.location.reload();
  };

  const handleSaveAlert = async (): Promise<void> => {
    if (!editAlertTarget) return;
    const value = Number(alertDraft[editAlertTarget.id] ?? editAlertTarget.minStock);
    const result = await updateIngredientAlert({ businessId, ingredientId: editAlertTarget.id, minStockAlertInBase: value });
    if (!result.success) {
      toast.error(result.error);
      return;
    }
    toast.success('Alerta actualizada'); setEditAlertTarget(null); window.location.reload();
  };

  const handleSaveEdit = async (): Promise<void> => {
    if (!editTarget) return;
    if (!editNameDraft.trim()) {
      toast.error('El nombre es obligatorio');
      return;
    }

    setSavingEdit(true);
    if (editTarget.type === 'ingredient') {
      if (!editUnitTypeId) {
        toast.error('Tipo de unidad no disponible');
        setSavingEdit(false);
        return;
      }
      const result = await updateIngredient({ businessId, ingredientId: editTarget.id, name: editNameDraft, unitTypeId: editUnitTypeId });
      if (!result.success) {
        toast.error(result.error);
        setSavingEdit(false);
        return;
      }
      toast.success('Ingrediente actualizado');
    } else {
      const result = await updateConsumable({ businessId, consumableId: editTarget.id, name: editNameDraft });
      if (!result.success) {
        toast.error(result.error);
        setSavingEdit(false);
        return;
      }
      toast.success('Insumo actualizado');
    }
    setSavingEdit(false);
    setEditTarget(null);
    window.location.reload();
  };

  const handleDeleteItem = async (): Promise<void> => {
    if (!deleteTarget) return;
    setDeletingItem(true);

    if (deleteTarget.type === 'ingredient') {
      const result = await deleteIngredient({ businessId, ingredientId: deleteTarget.id });
      if (!result.success) {
        toast.error(result.error);
        setDeletingItem(false);
        return;
      }
      toast.success('Ingrediente eliminado');
    } else {
      const result = await deleteConsumable({ businessId, consumableId: deleteTarget.id });
      if (!result.success) {
        toast.error(result.error);
        setDeletingItem(false);
        return;
      }
      toast.success('Insumo eliminado');
    }

    setDeletingItem(false);
    setDeleteTarget(null);
    window.location.reload();
  };

  return (
    <div className="flex flex-col gap-6 animate-in fade-in duration-700 ease-out fill-mode-both pb-12">
      
      {/* SECCIÓN SUPERIOR: KPIs & Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* KPIs (8 cols) */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <Card className="border-border/60 shadow-xs bg-linear-to-b from-card to-zinc-50/50">
            <CardContent className="p-6 flex flex-col items-start gap-4">
              <div className="p-3 bg-blue-100/50 text-blue-600 rounded-xl"><FlaskConical className="h-5 w-5" /></div>
              <div><p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Ingredientes</p>
              <h3 className="text-4xl font-bold tracking-tight text-zinc-900 mt-1">{ingredients.length}</h3></div>
            </CardContent>
          </Card>
          <Card className="border-border/60 shadow-xs bg-linear-to-b from-card to-zinc-50/50">
            <CardContent className="p-6 flex flex-col items-start gap-4">
              <div className="p-3 bg-purple-100/50 text-purple-600 rounded-xl"><Boxes className="h-5 w-5" /></div>
              <div><p className="text-sm font-medium text-muted-foreground uppercase tracking-wide">Consumibles</p>
              <h3 className="text-4xl font-bold tracking-tight text-zinc-900 mt-1">{consumables.length}</h3></div>
            </CardContent>
          </Card>
          <Card className={`border-border/60 shadow-xs transition-colors duration-500 ${lowIngredients > 0 ? 'bg-amber-50/80 border-amber-200' : 'bg-emerald-50/80 border-emerald-200'}`}>
            <CardContent className="p-6 flex flex-col items-start gap-4">
              <div className={`p-3 rounded-xl ${lowIngredients > 0 ? 'bg-amber-200/50 text-amber-700' : 'bg-emerald-200/50 text-emerald-700'}`}><AlertTriangle className="h-5 w-5" /></div>
              <div><p className={`text-sm font-medium uppercase tracking-wide ${lowIngredients > 0 ? 'text-amber-800' : 'text-emerald-800'}`}>Alertas Críticas</p>
              <h3 className={`text-4xl font-bold tracking-tight mt-1 ${lowIngredients > 0 ? 'text-amber-900' : 'text-emerald-900'}`}>{lowIngredients}</h3></div>
            </CardContent>
          </Card>
        </div>

        {/* Config (4 cols) */}
        <div className="lg:col-span-4">
          <Card className="h-full border-orange-200/60 shadow-xs relative overflow-hidden">
            <div className="absolute top-0 right-0 p-8 w-32 h-32 bg-orange-100 rounded-bl-[100px] -z-10 opacity-50 pointer-events-none" />
            <CardHeader className="pb-4">
              <CardTitle className="text-lg flex items-center gap-2 text-orange-950 font-semibold tracking-tight"><Settings2 className="h-4 w-4 text-orange-600" /> Operativa</CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="flex items-center justify-between">
                <Label className="flex flex-col gap-1 cursor-pointer"><span className="text-sm font-medium text-zinc-900">Activar deducción</span><span className="text-xs text-muted-foreground font-normal">Verifica tu stock en pedidos</span></Label>
                <Switch checked={isEnabled} disabled={saving} onCheckedChange={async (c) => { const p = isEnabled; setIsEnabled(c); if (!(await saveSettings(c, deductionStatus))) setIsEnabled(p); }} />
              </div>
              <div className="space-y-2">
                <Label className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">En estado de Pedido</Label>
                <Select value={deductionStatus} disabled={saving} onValueChange={async (v) => { const p = deductionStatus; setDeductionStatus(v); if (!(await saveSettings(isEnabled, v))) setDeductionStatus(p); }}>
                  <SelectTrigger className="w-full bg-orange-50/30 border-orange-100 hover:border-orange-300 transition-colors shadow-none"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="pending">Pendiente</SelectItem><SelectItem value="confirmed">Confirmado</SelectItem><SelectItem value="preparing">En preparación</SelectItem><SelectItem value="ready">Listo</SelectItem><SelectItem value="delivered">Entregado</SelectItem><SelectItem value="completed">Completado</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* SECCIÓN MEDIA: Tablas Lado a Lado */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
        {/* INGREDIENTES */}
        <Card className="border-border/60 shadow-xs overflow-hidden flex flex-col h-full bg-zinc-50/30">
          <CardHeader className="flex flex-row items-center justify-between py-4 px-5 border-b border-border/40 bg-zinc-50/80">
            <CardTitle className="text-base font-semibold text-zinc-800">Directorio de Ingredientes</CardTitle>
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs font-medium bg-white" onClick={() => setAddIngredientOpen(true)}><Plus className="h-3.5 w-3.5" /> Agregar</Button>
          </CardHeader>
          <div className="flex-1 p-0">
            {ingredients.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm flex flex-col items-center gap-3">
                <div className="p-4 bg-zinc-100 rounded-full"><FlaskConical className="h-6 w-6 text-zinc-400" /></div>
                <p>No tienes ingredientes registrados.</p>
              </div>
            ) : (
              <table className="w-full text-sm text-left relative">
                <thead className="text-xs text-muted-foreground uppercase tracking-wider bg-zinc-50/80 z-10 border-b border-border/40">
                  <tr><th className="font-semibold py-3 px-5">Ingrediente</th><th className="font-semibold py-3 px-5">Stock</th><th className="font-semibold py-3 px-5">Estado</th><th className="font-semibold py-3 px-5 text-right"></th></tr>
                </thead>
                <tbody className="divide-y divide-border/40 relative">
                  {isSilentlyLoadingIng && <tr className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-20"><td colSpan={4}></td></tr>}
                  {paginatedIngredients.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50/80 transition-colors group bg-white">
                      <td className="py-3.5 px-5 font-medium text-zinc-900"><div className="flex flex-col"><span>{item.name}</span><span className="text-xs text-muted-foreground">Mín: {item.minStock} {item.unit}</span></div></td>
                      <td className="py-3.5 px-5 font-mono text-zinc-700">{item.stock} {item.unit}</td>
                      <td className="py-3.5 px-5">
                        {item.stock === 0 ? <Badge variant="destructive" className="shadow-none font-medium">Crítico</Badge> : item.stock <= item.minStock ? <Badge variant="secondary" className="bg-amber-100 text-amber-800 hover:bg-amber-200 border-none shadow-none font-medium">Bajo</Badge> : <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-none shadow-none font-medium">Disponible</Badge>}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 text-muted-foreground transition-opacity"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 shadow-lg rounded-xl!">
                            <DropdownMenuItem className="cursor-pointer" onClick={() => setAdjustTarget({ id: item.id, name: item.name, type: 'ingredient', currentStock: item.stock })}>Ajustar inventario</DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer" onClick={() => {
                              const selectedUnitType = unitTypes.find((u) => u.baseUnit === item.unit)
                                ?? unitTypes.find((u) => (item.unit === 'g' && u.name === 'weight') || (item.unit === 'ml' && u.name === 'volume') || (item.unit === 'unit' && u.name === 'count'));
                              setEditNameDraft(item.name);
                              setEditUnitTypeId(selectedUnitType?.id ?? '');
                              setEditTarget({ id: item.id, name: item.name, type: 'ingredient' });
                            }}>Editar ingrediente</DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer" onClick={() => { setAlertDraft(p => ({ ...p, [item.id]: String(item.minStock) })); setEditAlertTarget(item); }}>Editar umbral de alerta</DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer text-red-600 focus:text-red-700" onClick={() => setDeleteTarget({ id: item.id, name: item.name, type: 'ingredient' })}>Eliminar ingrediente</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {ingredients.length > 0 && (
            <div className="px-5 py-3 flex items-center justify-between border-t border-border/40 bg-zinc-50/80 text-xs">
              <p className="text-muted-foreground">Viendo <span className="font-medium text-zinc-900">{ingredients.length === 0 ? 0 : (ingPage - 1) * ING_PAGE_SIZE + 1}</span>–<span className="font-medium text-zinc-900">{Math.min(ingPage * ING_PAGE_SIZE, ingredients.length)}</span> de <span className="font-medium text-zinc-900">{ingredients.length}</span></p>
              <div className="flex gap-1.5">
                <Button variant="outline" size="icon" className="h-7 w-7 shadow-none bg-white" onClick={() => setIngPage(p => Math.max(1, p - 1))} disabled={ingPage <= 1}><ChevronLeft className="h-3 w-3" /></Button>
                <Button variant="outline" size="icon" className="h-7 w-7 shadow-none bg-white" onClick={() => setIngPage(p => Math.min(totalIngPages, p + 1))} disabled={ingPage >= totalIngPages}><ChevronRight className="h-3 w-3" /></Button>
              </div>
            </div>
          )}
        </Card>

        {/* CONSUMIBLES */}
        <Card className="border-border/60 shadow-xs overflow-hidden flex flex-col h-full bg-zinc-50/30">
          <CardHeader className="flex flex-row items-center justify-between py-4 px-5 border-b border-border/40 bg-zinc-50/80">
            <CardTitle className="text-base font-semibold text-zinc-800">Insumos y Empaques</CardTitle>
            <Button size="sm" variant="outline" className="h-8 gap-1.5 text-xs font-medium bg-white" onClick={() => setAddConsumableOpen(true)}><Plus className="h-3.5 w-3.5" /> Agregar</Button>
          </CardHeader>
          <div className="flex-1 p-0">
            {consumables.length === 0 ? (
              <div className="p-8 text-center text-muted-foreground text-sm flex flex-col items-center gap-3">
                <div className="p-4 bg-zinc-100 rounded-full"><Package2 className="h-6 w-6 text-zinc-400" /></div>
                <p>No tienes consumibles registrados.</p>
              </div>
            ) : (
              <table className="w-full text-sm text-left relative">
                <thead className="text-xs text-muted-foreground uppercase tracking-wider bg-zinc-50/80 z-10 border-b border-border/40">
                  <tr><th className="font-semibold py-3 px-5">Consumible</th><th className="font-semibold py-3 px-5">Cant.</th><th className="font-semibold py-3 px-5">Estado</th><th className="font-semibold py-3 px-5 text-right"></th></tr>
                </thead>
                <tbody className="divide-y divide-border/40 relative">
                  {isSilentlyLoadingCons && <tr className="absolute inset-0 bg-white/50 backdrop-blur-[1px] z-20"><td colSpan={4}></td></tr>}
                  {paginatedConsumables.map((item) => (
                    <tr key={item.id} className="hover:bg-zinc-50/80 transition-colors group bg-white">
                      <td className="py-3.5 px-5 font-medium text-zinc-900">{item.name}</td>
                      <td className="py-3.5 px-5 font-mono text-zinc-700">{item.stock} u.</td>
                      <td className="py-3.5 px-5">
                        {item.stock === 0 ? <Badge variant="destructive" className="shadow-none font-medium">Agotado</Badge> : <Badge variant="secondary" className="bg-emerald-100 text-emerald-800 hover:bg-emerald-200 border-none shadow-none font-medium">Disponible</Badge>}
                      </td>
                      <td className="py-3.5 px-5 text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild><Button variant="ghost" size="icon" className="h-8 w-8 opacity-0 group-hover:opacity-100 text-muted-foreground transition-opacity"><MoreHorizontal className="h-4 w-4" /></Button></DropdownMenuTrigger>
                          <DropdownMenuContent align="end" className="w-48 shadow-lg rounded-xl!">
                            <DropdownMenuItem className="cursor-pointer" onClick={() => setAdjustTarget({ id: item.id, name: item.name, type: 'consumable', currentStock: item.stock })}>Ajustar unidades</DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer" onClick={() => { setEditNameDraft(item.name); setEditUnitTypeId(''); setEditTarget({ id: item.id, name: item.name, type: 'consumable' }); }}>Editar insumo</DropdownMenuItem>
                            <DropdownMenuItem className="cursor-pointer text-red-600 focus:text-red-700" onClick={() => setDeleteTarget({ id: item.id, name: item.name, type: 'consumable' })}>Eliminar insumo</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
          {consumables.length > 0 && (
            <div className="px-5 py-3 flex items-center justify-between border-t border-border/40 bg-zinc-50/80 text-xs">
              <p className="text-muted-foreground">Viendo <span className="font-medium text-zinc-900">{consumables.length === 0 ? 0 : (consPage - 1) * CONS_PAGE_SIZE + 1}</span>–<span className="font-medium text-zinc-900">{Math.min(consPage * CONS_PAGE_SIZE, consumables.length)}</span> de <span className="font-medium text-zinc-900">{consumables.length}</span></p>
              <div className="flex gap-1.5">
                <Button variant="outline" size="icon" className="h-7 w-7 shadow-none bg-white" onClick={() => setConsPage(p => Math.max(1, p - 1))} disabled={consPage <= 1}><ChevronLeft className="h-3 w-3" /></Button>
                <Button variant="outline" size="icon" className="h-7 w-7 shadow-none bg-white" onClick={() => setConsPage(p => Math.min(totalConsPages, p + 1))} disabled={consPage >= totalConsPages}><ChevronRight className="h-3 w-3" /></Button>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* SECCIÓN INFERIOR: Auditoría */}
      <Card className="border-border/60 shadow-xs mt-2 overflow-hidden">
        <CardHeader className="py-5 px-6 border-b border-border/40 bg-zinc-50/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 bg-zinc-100 text-zinc-700 rounded-lg"><Activity className="h-4 w-4" /></div>
            <div>
              <CardTitle className="text-base font-semibold text-zinc-900">Registro de Actividad</CardTitle>
              <CardDescription className="text-xs mt-0.5">Auditoría en tiempo real de entradas y salidas.</CardDescription>
            </div>
          </div>
          <Select value={String(pageSize)} onValueChange={(v) => { setPageSize(Number(v)); setCurrentPage(1); }}>
            <SelectTrigger className="w-36 h-9 text-xs shadow-none bg-white"><SelectValue placeholder="Ver 10" /></SelectTrigger>
            <SelectContent><SelectItem value="10">10 resultados</SelectItem><SelectItem value="20">20 resultados</SelectItem><SelectItem value="50">50 resultados</SelectItem></SelectContent>
          </Select>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left whitespace-nowrap">
              <thead className="text-xs text-muted-foreground tracking-wider bg-zinc-50/50 border-b border-border/40">
                <tr><th className="font-semibold py-3 px-6">Registro</th><th className="font-semibold py-3 px-6">Concepto</th><th className="font-semibold py-3 px-6">Ítem</th><th className="font-semibold py-3 px-6 text-right">Impacto</th><th className="hidden md:table-cell font-semibold py-3 px-6 text-right">Balance Final</th><th className="font-semibold py-3 px-6">Ref. Pedido</th></tr>
              </thead>
              <tbody className="divide-y divide-border/40">
                {auditLoading ? <tr><td colSpan={6} className="py-12 text-center text-muted-foreground animate-pulse text-sm">Sincronizando registros...</td></tr> : 
                 auditTransactions.length === 0 ? <tr><td colSpan={6} className="py-12 text-center text-muted-foreground text-sm">El libro mayor está vacío.</td></tr> :
                 auditTransactions.map(tx => (
                  <tr key={tx.id} className="hover:bg-zinc-50/50 transition-colors group">
                    <td className="py-3.5 px-6"><div className="text-zinc-900 font-medium"><FormattedDate date={tx.createdAt} formatStr="MMM dd, yyyy" /></div><div className="text-xs text-muted-foreground"><FormattedDate date={tx.createdAt} formatStr="HH:mm:ss" /></div></td>
                    <td className="py-3.5 px-6"><span className={`inline-flex items-center rounded-md px-2 py-1 text-xs font-medium ring-1 ring-inset ${txTypeBadge[tx.transactionType]}`}>{txTypeLabel[tx.transactionType]}</span></td>
                    <td className="py-3.5 px-6"><div className="font-medium text-zinc-900">{tx.itemName}</div><div className="text-xs text-muted-foreground">{tx.itemType}</div></td>
                    <td className={`py-3.5 px-6 text-right font-mono font-semibold ${tx.quantityChange < 0 ? 'text-red-600' : 'text-emerald-600'}`}>{tx.quantityChange > 0 ? '+' : ''}{tx.quantityChange}</td>
                    <td className="hidden md:table-cell py-3.5 px-6 text-right font-mono text-zinc-600">{tx.stockAfter}</td>
                    <td className="py-3.5 px-6">
                      {tx.orderNumber ? <div className="flex flex-col"><span className="text-zinc-900 font-medium">#{tx.orderNumber}</span><span className="text-xs text-muted-foreground capitalize">{tx.orderStatus}</span></div> : <span className="text-zinc-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
        <div className="px-6 py-4 flex items-center justify-between border-t border-border/40 bg-zinc-50/30 text-sm">
          <p className="text-muted-foreground">Mostrando <span className="font-medium text-zinc-900">{auditTotal === 0 ? 0 : (currentPage - 1) * pageSize + 1}</span> a <span className="font-medium text-zinc-900">{Math.min(currentPage * pageSize, auditTotal)}</span> de <span className="font-medium text-zinc-900">{auditTotal}</span> registros</p>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" className="h-8 px-3 shadow-none bg-white" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage <= 1 || auditLoading}><ChevronLeft className="h-4 w-4 mr-1" />Prev</Button>
            <Button variant="outline" size="sm" className="h-8 px-3 shadow-none bg-white" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage >= totalPages || auditLoading}>Next<ChevronRight className="h-4 w-4 ml-1" /></Button>
          </div>
        </div>
      </Card>

      <AddIngredientDialog open={addIngredientOpen} onOpenChange={setAddIngredientOpen} unitTypes={unitTypes} ingredientName={ingredientName} setIngredientName={setIngredientName} ingredientUnitTypeId={ingredientUnitTypeId} setIngredientUnitTypeId={setIngredientUnitTypeId} ingredientInitialStock={ingredientInitialStock} setIngredientInitialStock={setIngredientInitialStock} ingredientMinAlert={ingredientMinAlert} setIngredientMinAlert={setIngredientMinAlert} creatingIngredient={creatingIngredient} onCreate={handleCreateIngredient} />
      <EditAlertDialog open={Boolean(editAlertTarget)} onOpenChange={(o) => { if (!o) setEditAlertTarget(null); }} ingredient={editAlertTarget} value={editAlertTarget ? (alertDraft[editAlertTarget.id] ?? String(editAlertTarget.minStock)) : '0'} onValueChange={(v) => { if (editAlertTarget) setAlertDraft(p => ({ ...p, [editAlertTarget.id]: v })); }} onSave={handleSaveAlert} />
      <AddConsumableDialog open={addConsumableOpen} onOpenChange={setAddConsumableOpen} consumableName={consumableName} setConsumableName={setConsumableName} consumableInitialStock={consumableInitialStock} setConsumableInitialStock={setConsumableInitialStock} creatingConsumable={creatingConsumable} onCreate={handleCreateConsumable} />
      <EditNameDialog
        open={Boolean(editTarget)}
        onOpenChange={(open) => { if (!open) setEditTarget(null); }}
        title={editTarget?.type === 'ingredient' ? 'Editar ingrediente' : 'Editar insumo'}
        description={editTarget ? `Actualiza el nombre de ${editTarget.name}.` : ''}
        value={editNameDraft}
        onValueChange={setEditNameDraft}
        unitTypes={editTarget?.type === 'ingredient' ? unitTypes : undefined}
        selectedUnitTypeId={editTarget?.type === 'ingredient' ? editUnitTypeId : undefined}
        onUnitTypeChange={editTarget?.type === 'ingredient' ? setEditUnitTypeId : undefined}
        loading={savingEdit}
        onSave={handleSaveEdit}
      />
      <DeleteConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(open) => { if (!open) setDeleteTarget(null); }}
        title={deleteTarget?.type === 'ingredient' ? 'Eliminar ingrediente' : 'Eliminar insumo'}
        description={deleteTarget ? `Esta acción eliminará ${deleteTarget.name}. Si está asociado a recetas o historial, se bloqueará.` : ''}
        loading={deletingItem}
        onConfirm={handleDeleteItem}
      />

      {adjustTarget && (
        <ManualAdjustDialog open={!!adjustTarget} onOpenChange={(o) => { if (!o) setAdjustTarget(null); }} businessId={businessId} itemId={adjustTarget.id} itemName={adjustTarget.name} itemType={adjustTarget.type} currentStock={adjustTarget.currentStock} onSuccess={() => window.location.reload()} />
      )}
    </div>
  );
}
