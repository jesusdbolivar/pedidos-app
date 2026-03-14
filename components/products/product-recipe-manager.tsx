'use client';

// PASO 5 — Editor visual de receta por producto y variante
import { useMemo, useState, useEffect } from 'react';
import { toast } from 'sonner';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { saveProductRulesBatch } from '@/app/actions/product-recipe';
import { Save } from 'lucide-react';

type Variant = {
  id: string;
  name: string;
};

type IngredientOption = {
  id: string;
  name: string;
  baseUnit: 'g' | 'ml' | 'unit';
};

type ConsumableOption = {
  id: string;
  name: string;
};

type IngredientRule = {
  id: string; // Puede ser un pseudo-id temporal
  variant_id: string | null;
  ingredient_id: string;
  quantity_in_base_unit: number;
  ingredient_name: string;
  ingredient_unit: 'g' | 'ml' | 'unit';
};

type IngredientRuleDisplay = IngredientRule & {
  inheritedFromBase?: boolean;
  excludedOverride?: boolean;
};

type ConsumableRule = {
  id: string; // Puede ser un pseudo-id temporal
  variant_id: string | null;
  consumable_id: string;
  consumable_quantity: number;
  applies_to_product_qty: number;
  applies_on: string[];
  consumable_name: string;
};

type ConsumableRuleDisplay = ConsumableRule & {
  inheritedFromBase?: boolean;
  excludedOverride?: boolean;
};

interface ProductRecipeManagerProps {
  businessId: string;
  productId: string;
  variants: Variant[];
  ingredientOptions: IngredientOption[];
  consumableOptions: ConsumableOption[];
  ingredientRules: IngredientRule[];
  consumableRules: ConsumableRule[];
}

export function ProductRecipeManager({
  businessId,
  productId,
  variants,
  ingredientOptions,
  consumableOptions,
  ingredientRules,
  consumableRules,
}: ProductRecipeManagerProps) {
  const normalizedInitialIngredients = useMemo(
    () =>
      JSON.stringify(
        [...ingredientRules]
          .map((r) => ({
            variant_id: r.variant_id,
            ingredient_id: r.ingredient_id,
            quantity_in_base_unit: Number(r.quantity_in_base_unit || 0),
          }))
          .sort((a, b) =>
            `${a.variant_id || 'base'}:${a.ingredient_id}`.localeCompare(
              `${b.variant_id || 'base'}:${b.ingredient_id}`
            )
          )
      ),
    [ingredientRules]
  );

  const normalizedInitialConsumables = useMemo(
    () =>
      JSON.stringify(
        [...consumableRules]
          .map((r) => ({
            variant_id: r.variant_id,
            consumable_id: r.consumable_id,
            consumable_quantity: Number(r.consumable_quantity || 0),
            applies_to_product_qty: Number(r.applies_to_product_qty || 1),
            applies_on: [...(r.applies_on || [])].sort(),
          }))
          .sort((a, b) =>
            `${a.variant_id || 'base'}:${a.consumable_id}`.localeCompare(
              `${b.variant_id || 'base'}:${b.consumable_id}`
            )
          )
      ),
    [consumableRules]
  );

  const [scope, setScope] = useState<string>('base');

  const [localIngredientRules, setLocalIngredientRules] = useState<IngredientRule[]>(ingredientRules);
  const [localConsumableRules, setLocalConsumableRules] = useState<ConsumableRule[]>(consumableRules);
  const [isSaving, setIsSaving] = useState(false);

  // Sincronizar estado local si las props cambian
  useEffect(() => {
    setLocalIngredientRules(ingredientRules);
  }, [ingredientRules]);

  useEffect(() => {
    setLocalConsumableRules(consumableRules);
  }, [consumableRules]);

  const [ingredientId, setIngredientId] = useState<string>(ingredientOptions[0]?.id || '');
  const [ingredientQty, setIngredientQty] = useState<string>('0');

  const [consumableId, setConsumableId] = useState<string>(consumableOptions[0]?.id || '');
  const [consumableQty, setConsumableQty] = useState<string>('1');
  const [appliesToQty, setAppliesToQty] = useState<string>('1');
  
  // appliesOn as string[]
  const [appliesOn, setAppliesOn] = useState<string[]>(['always']);

  const selectedVariantId = scope === 'base' ? null : scope;

  const filteredIngredientRules = useMemo<IngredientRuleDisplay[]>(() => {
    if (!selectedVariantId) {
      return localIngredientRules.filter((r) => r.variant_id === null);
    }

    const variantRules = localIngredientRules.filter((r) => r.variant_id === selectedVariantId);
    const overriddenIngredientIds = new Set(variantRules.map((r) => r.ingredient_id));
    const inheritedBaseRules = localIngredientRules
      .filter((r) => r.variant_id === null)
      .filter((r) => !overriddenIngredientIds.has(r.ingredient_id))
      .map((r) => ({ ...r, inheritedFromBase: true as const }));

    const explicitVariantRules = variantRules.map((r) => ({
      ...r,
      excludedOverride: Number(r.quantity_in_base_unit || 0) <= 0,
    }));

    // Keep inherited first for clarity, then explicit variant additions.
    return [...inheritedBaseRules, ...explicitVariantRules];
  }, [localIngredientRules, selectedVariantId]);

  const filteredConsumableRules = useMemo<ConsumableRuleDisplay[]>(() => {
    if (!selectedVariantId) {
      return localConsumableRules.filter((r) => r.variant_id === null);
    }

    const variantRules = localConsumableRules.filter((r) => r.variant_id === selectedVariantId);
    const overriddenConsumableIds = new Set(variantRules.map((r) => r.consumable_id));
    const inheritedBaseRules = localConsumableRules
      .filter((r) => r.variant_id === null)
      .filter((r) => !overriddenConsumableIds.has(r.consumable_id))
      .map((r) => ({ ...r, inheritedFromBase: true as const }));

    const explicitVariantRules = variantRules.map((r) => ({
      ...r,
      excludedOverride: Number(r.consumable_quantity || 0) <= 0,
    }));

    return [...inheritedBaseRules, ...explicitVariantRules];
  }, [localConsumableRules, selectedVariantId]);

  const scopeLabel = selectedVariantId
    ? `Variante: ${variants.find((v) => v.id === selectedVariantId)?.name || 'desconocida'}`
    : 'Receta base del producto';

  const normalizedCurrentIngredients = useMemo(
    () =>
      JSON.stringify(
        [...localIngredientRules]
          .map((r) => ({
            variant_id: r.variant_id,
            ingredient_id: r.ingredient_id,
            quantity_in_base_unit: Number(r.quantity_in_base_unit || 0),
          }))
          .sort((a, b) =>
            `${a.variant_id || 'base'}:${a.ingredient_id}`.localeCompare(
              `${b.variant_id || 'base'}:${b.ingredient_id}`
            )
          )
      ),
    [localIngredientRules]
  );

  const normalizedCurrentConsumables = useMemo(
    () =>
      JSON.stringify(
        [...localConsumableRules]
          .map((r) => ({
            variant_id: r.variant_id,
            consumable_id: r.consumable_id,
            consumable_quantity: Number(r.consumable_quantity || 0),
            applies_to_product_qty: Number(r.applies_to_product_qty || 1),
            applies_on: [...(r.applies_on || [])].sort(),
          }))
          .sort((a, b) =>
            `${a.variant_id || 'base'}:${a.consumable_id}`.localeCompare(
              `${b.variant_id || 'base'}:${b.consumable_id}`
            )
          )
      ),
    [localConsumableRules]
  );

  const hasUnsavedChanges =
    normalizedCurrentIngredients !== normalizedInitialIngredients ||
    normalizedCurrentConsumables !== normalizedInitialConsumables;

  const handleSaveAll = async () => {
    setIsSaving(true);
    const result = await saveProductRulesBatch({
      businessId,
      productId,
      ingredients: localIngredientRules.map(r => ({
        variant_id: r.variant_id,
        ingredient_id: r.ingredient_id,
        quantity_in_base_unit: r.quantity_in_base_unit,
      })),
      consumables: localConsumableRules.map(r => ({
        variant_id: r.variant_id,
        consumable_id: r.consumable_id,
        consumable_quantity: r.consumable_quantity,
        applies_to_product_qty: r.applies_to_product_qty,
        applies_on: r.applies_on,
      })),
    });

    setIsSaving(false);
    if (!result.success) {
      toast.error(result.error || 'Error al guardar la configuración');
      return;
    }
    toast.success('Reglas de inventario guardadas correctamente');
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center mb-4 sticky top-0 z-10 bg-background/95 pb-4 backdrop-blur supports-backdrop-filter:bg-background/60">
        <div>
          <h2 className="text-xl font-bold">Receta e inventario</h2>
          <p className="text-sm text-muted-foreground pt-1">Configura componentes y sus cantidades para deducir del inventario en cada venta.</p>
        </div>
        <Button
          onClick={handleSaveAll}
          disabled={isSaving || !hasUnsavedChanges}
          className="gap-2 shrink-0 bg-foreground text-background hover:bg-foreground/90"
        >
          <Save size={16} />
          {isSaving ? 'Guardando...' : 'Guardar Cambios'}
        </Button>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Configurar para</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Select value={scope} onValueChange={setScope}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="base">Producto base (sin variante)</SelectItem>
                {variants.map((variant) => (
                  <SelectItem key={variant.id} value={variant.id}>
                    Variante: {variant.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-sm text-muted-foreground">{scopeLabel}</p>
            {selectedVariantId && (
              <p className="text-xs text-muted-foreground">
                Las variantes heredan ingredientes y consumibles del producto base. En esta vista verás heredados + extras de la variante.
              </p>
            )}
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Ingredientes (BOM)</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2">
              <Label>Ingrediente</Label>
              <Select value={ingredientId} onValueChange={setIngredientId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona ingrediente" />
                </SelectTrigger>
                <SelectContent>
                  {ingredientOptions.map((ing) => (
                    <SelectItem key={ing.id} value={ing.id}>
                      {ing.name} ({ing.baseUnit})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label>Cantidad por unidad vendida (en base)</Label>
              <Input type="number" min="0" step="0.01" value={ingredientQty} onChange={(e) => setIngredientQty(e.target.value)} />
            </div>

            <Button
              className="w-full"
              variant="outline"
              disabled={!ingredientId}
              onClick={() => {
                const opt = ingredientOptions.find(i => i.id === ingredientId);
                if (!opt) return;
                const newRule: IngredientRule = {
                  id: `temp-${Date.now()}`,
                  variant_id: selectedVariantId,
                  ingredient_id: ingredientId,
                  quantity_in_base_unit: Number(ingredientQty || 0),
                  ingredient_name: opt.name,
                  ingredient_unit: opt.baseUnit,
                };
                setLocalIngredientRules(prev => {
                  if (!selectedVariantId) return [...prev, newRule];
                  const withoutSameVariantIngredient = prev.filter(
                    (r) => !(r.variant_id === selectedVariantId && r.ingredient_id === ingredientId)
                  );
                  return [...withoutSameVariantIngredient, newRule];
                });
              }}
            >
              Agregar a la lista
            </Button>

            <div className="space-y-2 pt-2 border-t mt-4 border-muted/50">
              {filteredIngredientRules.length === 0 && <p className="text-sm text-muted-foreground">Sin ingredientes en este alcance.</p>}
              {filteredIngredientRules.map((rule) => (
                <div key={rule.id} className="flex items-center justify-between rounded-md border p-2 bg-muted/20">
                  <div>
                    <p className="font-medium text-sm flex items-center gap-2">
                      {rule.ingredient_name}
                      {rule.inheritedFromBase && <Badge variant="outline" className="text-[10px]">Heredado base</Badge>}
                      {rule.excludedOverride && <Badge variant="secondary" className="text-[10px]">Excluido en variante</Badge>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {rule.excludedOverride ? 'No se deduce en esta variante' : `${rule.quantity_in_base_unit} ${rule.ingredient_unit} por unidad`}
                    </p>
                  </div>
                  {rule.inheritedFromBase ? (
                    <Button
                      variant="ghost"
                      className="h-8 px-2 text-amber-700 hover:text-amber-700 hover:bg-amber-100"
                      size="sm"
                      onClick={() => {
                        if (!selectedVariantId) return;
                        const exclusionRule: IngredientRule = {
                          id: `temp-exclude-${Date.now()}`,
                          variant_id: selectedVariantId,
                          ingredient_id: rule.ingredient_id,
                          quantity_in_base_unit: 0,
                          ingredient_name: rule.ingredient_name,
                          ingredient_unit: rule.ingredient_unit,
                        };
                        setLocalIngredientRules(prev => {
                          const withoutSameVariantIngredient = prev.filter(
                            (r) => !(r.variant_id === selectedVariantId && r.ingredient_id === rule.ingredient_id)
                          );
                          return [...withoutSameVariantIngredient, exclusionRule];
                        });
                      }}
                    >
                      Excluir
                    </Button>
                  ) : rule.excludedOverride ? (
                    <Button
                      variant="ghost"
                      className="h-8 px-2"
                      size="sm"
                      onClick={() => {
                        setLocalIngredientRules(prev => prev.filter(r => r.id !== rule.id));
                      }}
                    >
                      Restaurar heredado
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      className="h-8 px-2 text-destructive hover:text-destructive hover:bg-destructive/10"
                      size="sm"
                      onClick={() => {
                        setLocalIngredientRules(prev => prev.filter(r => r.id !== rule.id));
                      }}
                    >
                      Quitar
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Consumibles automáticos</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="grid gap-2">
              <Label>Consumible</Label>
              <Select value={consumableId} onValueChange={setConsumableId}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecciona consumible" />
                </SelectTrigger>
                <SelectContent>
                  {consumableOptions.map((cons) => (
                    <SelectItem key={cons.id} value={cons.id}>{cons.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-2">
                <Label>Cantidad consumible</Label>
                <Input type="number" min="1" step="1" value={consumableQty} onChange={(e) => setConsumableQty(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>Por cada N productos</Label>
                <Input type="number" min="1" step="1" value={appliesToQty} onChange={(e) => setAppliesToQty(e.target.value)} />
              </div>
            </div>

            <div className="space-y-2">
              <Label>Aplicar en tipo de entrega</Label>
              <div className="grid grid-cols-2 gap-y-2 gap-x-4 pt-1">
                  <div className="flex items-center space-x-2">
                      <Checkbox 
                          id="chk-always" 
                          checked={appliesOn.includes('always')} 
                          onCheckedChange={(checked) => {
                              if (checked) setAppliesOn(['always']);
                              else setAppliesOn([]);
                          }}
                      />
                      <label htmlFor="chk-always" className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 cursor-pointer">
                          Siempre (Todos)
                      </label>
                  </div>
                  {['delivery', 'pickup', 'takeaway', 'dine_in'].map((type) => (
                      <div key={type} className="flex items-center space-x-2">
                          <Checkbox 
                              id={`chk-${type}`} 
                              checked={appliesOn.includes(type)} 
                              onCheckedChange={(checked) => {
                                  if (checked) {
                                      // If checking a specific type, remove 'always' and add this one
                                      const newSet = appliesOn.filter(x => x !== 'always');
                                      setAppliesOn([...newSet, type]);
                                  } else {
                                      setAppliesOn(appliesOn.filter(x => x !== type));
                                  }
                              }}
                          />
                          <label htmlFor={`chk-${type}`} className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 capitalize cursor-pointer">
                              {type === 'delivery' ? 'Domicilio' : type === 'pickup' ? 'Recoger' : type === 'takeaway' ? 'Para llevar' : 'Mesa'}
                          </label>
                      </div>
                  ))}
              </div>
              {appliesOn.length === 0 && <p className="text-[10px] text-destructive">Selecciona al menos uno</p>}
            </div>

            <Button
              className="w-full"
              variant="outline"
              disabled={!consumableId || appliesOn.length === 0}
              onClick={() => {
                const opt = consumableOptions.find(i => i.id === consumableId);
                if (!opt) return;
                const newRule: ConsumableRule = {
                  id: `temp-${Date.now()}`,
                  variant_id: selectedVariantId,
                  consumable_id: consumableId,
                  consumable_quantity: Number(consumableQty || 0),
                  applies_to_product_qty: Number(appliesToQty || 0),
                  applies_on: appliesOn,
                  consumable_name: opt.name,
                };
                setLocalConsumableRules(prev => {
                  if (!selectedVariantId) return [...prev, newRule];
                  const withoutSameVariantConsumable = prev.filter(
                    (r) => !(r.variant_id === selectedVariantId && r.consumable_id === consumableId)
                  );
                  return [...withoutSameVariantConsumable, newRule];
                });
                // Reset typical fields but maybe keep appliesOn? No, reset it to always is safer
                setAppliesOn(['always']);
              }}
            >
              Agregar consumible a la lista
            </Button>

            <div className="space-y-2 pt-2 border-t mt-4 border-muted/50">
              {filteredConsumableRules.length === 0 && <p className="text-sm text-muted-foreground">Sin consumibles en este alcance.</p>}
              {filteredConsumableRules.map((rule) => (
                <div key={rule.id} className="flex items-center justify-between rounded-md border p-2 bg-muted/20">
                  <div>
                    <p className="font-medium text-sm flex items-center gap-2">
                      {rule.consumable_name}
                      {rule.inheritedFromBase && <Badge variant="outline" className="text-[10px]">Heredado base</Badge>}
                      {rule.excludedOverride && <Badge variant="secondary" className="text-[10px]">Excluido en variante</Badge>}
                    </p>
                    <div className="flex flex-col gap-0.5 mt-0.5">
                      <p className="text-xs text-muted-foreground">
                        {rule.excludedOverride ? 'No se deduce en esta variante' : `${rule.consumable_quantity} und por cada ${rule.applies_to_product_qty} productos`}
                      </p>
                      <div className="flex flex-wrap gap-1 mt-0.5">
                        {Array.isArray(rule.applies_on) ? rule.applies_on.map((v) => (
                            <Badge key={v} variant="secondary" className="text-[10px] h-4 py-0 px-1 leading-none capitalize font-normal bg-background/80 border-input">
                                {v === 'always' ? 'Siempre' : v === 'takeaway' ? 'Para llevar' : v === 'dine_in' ? 'Mesa' : v === 'pickup' ? 'Recoger' : 'Domicilio'}
                            </Badge>
                        )) : (
                            <Badge variant="secondary" className="text-[10px] h-4 py-0 leading-none">{String(rule.applies_on)}</Badge>
                        )}
                      </div>
                    </div>
                  </div>
                  {rule.inheritedFromBase ? (
                    <Button
                      variant="ghost"
                      className="h-8 px-2 text-amber-700 hover:text-amber-700 hover:bg-amber-100"
                      size="sm"
                      onClick={() => {
                        if (!selectedVariantId) return;
                        const exclusionRule: ConsumableRule = {
                          id: `temp-exclude-${Date.now()}`,
                          variant_id: selectedVariantId,
                          consumable_id: rule.consumable_id,
                          consumable_quantity: 0,
                          applies_to_product_qty: 1,
                          applies_on: ['always'],
                          consumable_name: rule.consumable_name,
                        };
                        setLocalConsumableRules(prev => {
                          const withoutSameVariantConsumable = prev.filter(
                            (r) => !(r.variant_id === selectedVariantId && r.consumable_id === rule.consumable_id)
                          );
                          return [...withoutSameVariantConsumable, exclusionRule];
                        });
                      }}
                    >
                      Excluir
                    </Button>
                  ) : rule.excludedOverride ? (
                    <Button
                      variant="ghost"
                      className="h-8 px-2"
                      size="sm"
                      onClick={() => {
                        setLocalConsumableRules(prev => prev.filter(r => r.id !== rule.id));
                      }}
                    >
                      Restaurar heredado
                    </Button>
                  ) : (
                    <Button
                      variant="ghost"
                      className="h-8 px-2 text-destructive hover:text-destructive hover:bg-destructive/10"
                      size="sm"
                      onClick={() => {
                        setLocalConsumableRules(prev => prev.filter(r => r.id !== rule.id));
                      }}
                    >
                      Quitar
                    </Button>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
