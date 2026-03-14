-- PASO 4 — Seed de tipos de unidad base para habilitar alta de ingredientes
-- Depende de: supabase/migrations/20260313000000_variants_and_inventory.sql
-- Es importado por: app/(dashboard)/dashboard/businesses/[businessId]/inventory/page.tsx

INSERT INTO public.unit_types (name, base_unit)
SELECT 'weight', 'g'
WHERE NOT EXISTS (
  SELECT 1 FROM public.unit_types WHERE name = 'weight' AND base_unit = 'g'
);

INSERT INTO public.unit_types (name, base_unit)
SELECT 'volume', 'ml'
WHERE NOT EXISTS (
  SELECT 1 FROM public.unit_types WHERE name = 'volume' AND base_unit = 'ml'
);

INSERT INTO public.unit_types (name, base_unit)
SELECT 'count', 'unit'
WHERE NOT EXISTS (
  SELECT 1 FROM public.unit_types WHERE name = 'count' AND base_unit = 'unit'
);
