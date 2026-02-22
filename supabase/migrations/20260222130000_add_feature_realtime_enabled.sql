-- Migration: Añadir columna feature_realtime_enabled a feature_flags
-- Fecha: 2026-02-22

BEGIN;

ALTER TABLE IF EXISTS public.feature_flags
ADD COLUMN IF NOT EXISTS feature_realtime_enabled boolean DEFAULT false;

-- Asegurar que las filas existentes no queden NULL
UPDATE public.feature_flags SET feature_realtime_enabled = false WHERE feature_realtime_enabled IS NULL;

COMMIT;

-- Ejecuta esta migración desde Supabase SQL editor o con la CLI:
-- psql "<CONNECTION_STRING>" -f 20260222_add_feature_realtime_enabled.sql
