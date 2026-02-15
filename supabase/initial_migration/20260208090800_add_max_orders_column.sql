ALTER TABLE public.feature_flags
ADD COLUMN IF NOT EXISTS max_orders_per_month integer NOT NULL DEFAULT 500;
