-- PASO 1 — Migración: agregar 'custom' al enum view_mode y campo custom_card_template
-- Depende de: 20260301090000_add_default_view_mode_to_form_templates.sql
-- Es importado por: types/database.ts (PASO 2)

-- Agregar valor 'custom' al enum view_mode existente
ALTER TYPE view_mode ADD VALUE IF NOT EXISTS 'custom';

-- Agregar columna custom_card_template como JSONB nullable
ALTER TABLE public.form_templates
ADD COLUMN IF NOT EXISTS custom_card_template JSONB;
