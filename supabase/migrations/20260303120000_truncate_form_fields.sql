-- Migration: Vaciar la tabla form_fields porque los campos predeterminados
-- ahora viven en el código y no deben almacenarse por formulario.
-- Fecha: 2026-03-03

BEGIN;

-- Elimina todos los registros de form_fields
DELETE FROM public.form_fields;

COMMIT;

-- Nota: ejecutar esta migración dejará la tabla vacía. Asegúrate de tener
-- respaldo si lo consideras necesario.
