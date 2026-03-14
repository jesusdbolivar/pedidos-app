-- 1. VARIANTES
CREATE TABLE IF NOT EXISTS public.product_variants (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    description TEXT,
    price_override NUMERIC,
    is_active BOOLEAN DEFAULT true,
    display_order INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now(),
    UNIQUE(product_id, name)
);

ALTER TABLE public.order_items
ADD COLUMN IF NOT EXISTS variant_id UUID REFERENCES public.product_variants(id) ON DELETE SET NULL,
ADD COLUMN IF NOT EXISTS variant_name_snapshot TEXT,
ADD COLUMN IF NOT EXISTS unit_price_snapshot NUMERIC;


-- 2. INVENTARIO - Unidades
CREATE TABLE IF NOT EXISTS public.unit_types (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    name TEXT NOT NULL CHECK (name IN ('weight', 'volume', 'count')),
    base_unit TEXT NOT NULL CHECK (base_unit IN ('g', 'ml', 'unit'))
);

CREATE TABLE IF NOT EXISTS public.units (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    abbreviation TEXT NOT NULL,
    unit_type_id UUID NOT NULL REFERENCES public.unit_types(id) ON DELETE RESTRICT,
    conversion_to_base NUMERIC NOT NULL
);

-- 3. Ingredientes y Consumibles
CREATE TABLE IF NOT EXISTS public.ingredients (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    unit_type_id UUID NOT NULL REFERENCES public.unit_types(id) ON DELETE RESTRICT,
    stock_in_base_unit NUMERIC DEFAULT 0,
    min_stock_alert_in_base_unit NUMERIC DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.ingredient_lots (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
    purchase_quantity NUMERIC NOT NULL,
    cost_per_purchase_unit NUMERIC NOT NULL,
    purchased_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.consumables (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    name TEXT NOT NULL,
    stock_units INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT now(),
    updated_at TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.consumable_lots (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    consumable_id UUID NOT NULL REFERENCES public.consumables(id) ON DELETE CASCADE,
    purchase_quantity INTEGER NOT NULL,
    cost_per_purchase_unit NUMERIC NOT NULL,
    purchased_at TIMESTAMPTZ DEFAULT now()
);

-- 4. BOM / Recetas y Empaques Flexibles
CREATE TABLE IF NOT EXISTS public.product_ingredients (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
    ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE CASCADE,
    quantity_in_base_unit NUMERIC NOT NULL
);

CREATE TABLE IF NOT EXISTS public.product_consumables (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
    variant_id UUID REFERENCES public.product_variants(id) ON DELETE CASCADE,
    consumable_id UUID NOT NULL REFERENCES public.consumables(id) ON DELETE CASCADE,
    consumable_quantity INTEGER NOT NULL DEFAULT 1,
    applies_to_product_qty INTEGER NOT NULL DEFAULT 1,
    applies_on TEXT NOT NULL CHECK (applies_on IN ('always', 'delivery', 'pickup', 'takeaway', 'dine_in'))
);

-- 5. Configuración Core de Inventario
CREATE TABLE IF NOT EXISTS public.business_inventory_settings (
    business_id UUID PRIMARY KEY REFERENCES public.businesses(id) ON DELETE CASCADE,
    is_inventory_enabled BOOLEAN DEFAULT false,
    deduction_status TEXT DEFAULT 'confirmed'
);

-- 6. Tabla Transaccional (Ledger Inmutable)
CREATE TABLE IF NOT EXISTS public.inventory_transactions (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    business_id UUID NOT NULL REFERENCES public.businesses(id) ON DELETE CASCADE,
    ingredient_id UUID REFERENCES public.ingredients(id) ON DELETE CASCADE,
    consumable_id UUID REFERENCES public.consumables(id) ON DELETE CASCADE,
    transaction_type TEXT NOT NULL CHECK (transaction_type IN ('purchase', 'order_deduction', 'order_reversal', 'manual_adjustment', 'manual_addition')),
    quantity_change_in_base NUMERIC NOT NULL,
    order_id UUID REFERENCES public.orders(id) ON DELETE SET NULL,
    stock_after_in_base NUMERIC NOT NULL,
    reverted_at TIMESTAMPTZ,
    notes TEXT,
    created_at TIMESTAMPTZ DEFAULT now()
);

-- Constraint check: only one of ingredient_id or consumable_id should be present
ALTER TABLE public.inventory_transactions
ADD CONSTRAINT check_item_type CHECK (
    (ingredient_id IS NOT NULL AND consumable_id IS NULL) OR
    (ingredient_id IS NULL AND consumable_id IS NOT NULL)
);

-- 7. Alterar orders y order_consumables
ALTER TABLE public.orders
ADD COLUMN IF NOT EXISTS fulfillment_type TEXT CHECK (fulfillment_type IN ('delivery', 'pickup', 'takeaway', 'dine_in'));

CREATE TABLE IF NOT EXISTS public.order_consumables (
    id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
    order_id UUID NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
    consumable_id UUID NOT NULL REFERENCES public.consumables(id) ON DELETE CASCADE,
    quantity INTEGER NOT NULL,
    is_manual_addition BOOLEAN DEFAULT false,
    deducted_at TIMESTAMPTZ DEFAULT now()
);

-- ALTER RLS POLICIES FOR ALL NEW TABLES
ALTER TABLE public.product_variants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.unit_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.units ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ingredient_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.consumable_lots ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_ingredients ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.product_consumables ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.business_inventory_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory_transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_consumables ENABLE ROW LEVEL SECURITY;

-- Base RLS for unit_types (Public read)
CREATE POLICY "Allow read access for all users" ON public.unit_types FOR SELECT USING (true);

-- Functions and RPCs will be added in the next step.
