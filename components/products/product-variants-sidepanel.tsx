'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { X, Loader2, PanelRightOpen } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { Button } from '@/components/ui/button'
import { VariantsClientManager } from '@/components/products/variants-client-manager'
import { ProductRecipeManager } from '@/components/products/product-recipe-manager'

type VariantRow = {
  id: string
  name: string
  description: string | null
  price_override: number | null
  is_active: boolean | null
  display_order: number | null
  created_at: string | null
  updated_at: string | null
  product_id: string
}

type IngredientOption = {
  id: string
  name: string
  baseUnit: 'g' | 'ml' | 'unit'
}

type ConsumableOption = {
  id: string
  name: string
}

type IngredientRule = {
  id: string
  variant_id: string | null
  ingredient_id: string
  quantity_in_base_unit: number
  ingredient_name: string
  ingredient_unit: 'g' | 'ml' | 'unit'
}

type ConsumableRule = {
  id: string
  variant_id: string | null
  consumable_id: string
  consumable_quantity: number
  applies_to_product_qty: number
  applies_on: string[]
  consumable_name: string
}

interface PanelData {
  variants: VariantRow[]
  hasBaseRecipe: boolean
  inventoryEnabled: boolean
  ingredientOptions: IngredientOption[]
  consumableOptions: ConsumableOption[]
  ingredientRules: IngredientRule[]
  consumableRules: ConsumableRule[]
}

interface ProductVariantsSidePanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  businessId: string
  productId: string | null
  productName: string
}

export function ProductVariantsSidePanel({
  open,
  onOpenChange,
  businessId,
  productId,
  productName,
}: ProductVariantsSidePanelProps) {
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<PanelData | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)
  const hasLoadedDataRef = useRef(false)

  const supabase = useMemo(() => createClient(), [])

  useEffect(() => {
    if (!open) {
      setData(null)
      hasLoadedDataRef.current = false
      return
    }

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onOpenChange(false)
    }

    document.addEventListener('keydown', onKeyDown)
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [open, onOpenChange])

  useEffect(() => {
    if (!open || !productId) return

    let cancelled = false

    const load = async () => {
      // Solo mostramos loading total si no poseemos data previa
      if (!hasLoadedDataRef.current) setLoading(true)
      setError(null)

      try {
        const { data: settings } = await supabase
          .from('business_inventory_settings')
          .select('is_inventory_enabled')
          .eq('business_id', businessId)
          .single()

        const inventoryEnabled = Boolean(settings?.is_inventory_enabled)

        const [
          { data: variants },
          { count: ingredientsCount },
          { data: ingredients },
          { data: consumables },
          { data: ingredientRulesRaw },
          { data: consumableRulesRaw },
        ] = await Promise.all([
          supabase
            .from('product_variants')
            .select('*')
            .eq('product_id', productId)
            .order('display_order', { ascending: true })
            .order('created_at', { ascending: true }),
          supabase
            .from('product_ingredients')
            .select('*', { count: 'exact', head: true })
            .eq('product_id', productId)
            .is('variant_id', null),
          inventoryEnabled
            ? supabase
                .from('ingredients')
                .select('id, name, unit_type:unit_types(base_unit)')
                .eq('business_id', businessId)
                .order('name')
            : Promise.resolve({ data: [] as any[] }),
          inventoryEnabled
            ? supabase
                .from('consumables')
                .select('id, name')
                .eq('business_id', businessId)
                .order('name')
            : Promise.resolve({ data: [] as any[] }),
          inventoryEnabled
            ? supabase
                .from('product_ingredients')
                .select('id, variant_id, ingredient_id, quantity_in_base_unit, ingredient:ingredients(name, unit_type:unit_types(base_unit))')
                .eq('product_id', productId)
            : Promise.resolve({ data: [] as any[] }),
          inventoryEnabled
            ? supabase
                .from('product_consumables')
                .select('id, variant_id, consumable_id, consumable_quantity, applies_to_product_qty, applies_on, consumable:consumables(name)')
                .eq('product_id', productId)
            : Promise.resolve({ data: [] as any[] }),
        ])

        if (cancelled) return

        const nextData: PanelData = {
          variants: (variants || []) as VariantRow[],
          hasBaseRecipe: (ingredientsCount || 0) > 0,
          inventoryEnabled,
          ingredientOptions: (ingredients || []).map((item: any) => ({
            id: item.id,
            name: item.name,
            baseUnit: (item.unit_type?.base_unit || 'g') as 'g' | 'ml' | 'unit',
          })),
          consumableOptions: (consumables || []).map((item: any) => ({
            id: item.id,
            name: item.name,
          })),
          ingredientRules: (ingredientRulesRaw || []).map((rule: any) => ({
            id: rule.id,
            variant_id: rule.variant_id,
            ingredient_id: rule.ingredient_id,
            quantity_in_base_unit: Number(rule.quantity_in_base_unit || 0),
            ingredient_name: rule.ingredient?.name || 'Ingrediente',
            ingredient_unit: (rule.ingredient?.unit_type?.base_unit || 'g') as 'g' | 'ml' | 'unit',
          })),
          consumableRules: (consumableRulesRaw || []).map((rule: any) => ({
            id: rule.id,
            variant_id: rule.variant_id,
            consumable_id: rule.consumable_id,
            consumable_quantity: Number(rule.consumable_quantity || 0),
            applies_to_product_qty: Number(rule.applies_to_product_qty || 1),
            applies_on: Array.isArray(rule.applies_on) ? rule.applies_on : [rule.applies_on || 'always'],
            consumable_name: rule.consumable?.name || 'Consumible',
          })),
        }

        setData(nextData)
        hasLoadedDataRef.current = true
      } catch (_error) {
        if (cancelled) return
        setError('No se pudo cargar la configuración de variantes para este producto')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    load()

    return () => {
      cancelled = true
    }
  }, [open, productId, businessId, supabase, refreshKey])

  return (
    <div className={`fixed inset-0 z-70 ${open ? '' : 'pointer-events-none'}`} aria-hidden={!open}>
      <button
        type="button"
        className={`absolute inset-0 bg-black/45 transition-opacity duration-300 ${open ? 'opacity-100' : 'opacity-0'}`}
        onClick={() => onOpenChange(false)}
        aria-label="Cerrar panel de variantes"
      />

      <aside
        className={`absolute right-0 top-0 h-full w-full max-w-240 bg-background border-l shadow-2xl transition-transform duration-300 ease-out ${open ? 'translate-x-0' : 'translate-x-full'}`}
      >
        <div className="h-full overflow-y-auto">
          <div className="sticky top-0 z-10 border-b bg-background/95 backdrop-blur supports-backdrop-filter:bg-background/80">
            <div className="flex items-center justify-between p-4 sm:p-5">
              <div>
                <p className="text-xs uppercase tracking-wide text-muted-foreground flex items-center gap-2">
                  <PanelRightOpen className="h-3.5 w-3.5" />
                  Gestión lateral
                </p>
                <h2 className="text-lg sm:text-xl font-semibold">Variantes y receta: {productName}</h2>
              </div>
              <Button variant="ghost" size="icon" onClick={() => onOpenChange(false)} aria-label="Cerrar">
                <X className="h-5 w-5" />
              </Button>
            </div>
          </div>

          <div className="p-4 sm:p-6">
            {!productId && <p className="text-sm text-muted-foreground">Selecciona un producto para gestionar sus variantes.</p>}

            {loading && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Cargando configuración...
              </div>
            )}

            {!loading && error && (
              <div className="rounded-lg border border-red-200 bg-red-50 text-red-700 p-3 text-sm">
                {error}
              </div>
            )}

            {!loading && !error && productId && data && (
              <div className="space-y-6">
                <VariantsClientManager
                  businessId={businessId}
                  productId={productId}
                  initialVariants={data.variants}
                  hasBaseRecipe={data.hasBaseRecipe}
                  onUpdate={() => setRefreshKey(k => k + 1)}
                />

                {data.inventoryEnabled && (
                  <ProductRecipeManager
                    businessId={businessId}
                    productId={productId}
                    variants={data.variants.map((variant) => ({ id: variant.id, name: variant.name }))}
                    ingredientOptions={data.ingredientOptions}
                    consumableOptions={data.consumableOptions}
                    ingredientRules={data.ingredientRules}
                    consumableRules={data.consumableRules}
                  />
                )}
              </div>
            )}
          </div>
        </div>
      </aside>
    </div>
  )
}
