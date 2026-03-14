-- Convertir applies_on de TEXT a TEXT[] para soportar múltiples tipos de entrega
ALTER TABLE public.product_consumables
    DROP CONSTRAINT IF EXISTS product_consumables_applies_on_check;

ALTER TABLE public.product_consumables
    ALTER COLUMN applies_on TYPE TEXT[] USING ARRAY[applies_on];

-- Validar que los valores dentro del array sean válidos
ALTER TABLE public.product_consumables
    ADD CONSTRAINT product_consumables_applies_on_check
    CHECK (applies_on <@ ARRAY['always', 'delivery', 'pickup', 'takeaway', 'dine_in']);
