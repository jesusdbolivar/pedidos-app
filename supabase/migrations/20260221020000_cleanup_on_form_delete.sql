-- Al eliminar (o marcar como deleted) un formulario, limpiar referencias en products y product_form_positions

-- Función que se ejecuta desde triggers
CREATE OR REPLACE FUNCTION handle_form_template_delete()
RETURNS TRIGGER AS $$
BEGIN
  -- Determine form id depending on trigger timing
  IF (TG_OP = 'DELETE') THEN
    PERFORM 1; -- fall through, use OLD.id
  ELSIF (TG_OP = 'UPDATE') THEN
    -- Only act when form is being soft-deleted (deleted_at set)
    IF (OLD.deleted_at IS NOT NULL OR NEW.deleted_at IS NULL) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Remove form id from products.form_template_ids (if present)
  UPDATE products
  SET form_template_ids = (
    CASE
      WHEN form_template_ids IS NULL THEN NULL
      ELSE array_remove(form_template_ids, COALESCE(OLD.id, NEW.id))
    END
  )
  WHERE (form_template_ids IS NOT NULL) AND (COALESCE(OLD.id, NEW.id) = ANY(form_template_ids));

  -- Delete any per-form positions related to this form
  DELETE FROM product_form_positions
  WHERE form_template_id = COALESCE(OLD.id, NEW.id);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Trigger AFTER DELETE on form_templates
DROP TRIGGER IF EXISTS trg_form_template_delete ON public.form_templates;
CREATE TRIGGER trg_form_template_delete
  AFTER DELETE ON public.form_templates
  FOR EACH ROW
  EXECUTE FUNCTION handle_form_template_delete();

-- Trigger AFTER UPDATE on form_templates to catch soft-deletes (deleted_at set)
DROP TRIGGER IF EXISTS trg_form_template_soft_delete ON public.form_templates;
CREATE TRIGGER trg_form_template_soft_delete
  AFTER UPDATE OF deleted_at ON public.form_templates
  FOR EACH ROW
  WHEN (OLD.deleted_at IS NULL AND NEW.deleted_at IS NOT NULL)
  EXECUTE FUNCTION handle_form_template_delete();

COMMENT ON FUNCTION handle_form_template_delete IS 'Limpia referencias a form_templates en products y product_form_positions cuando un formulario es eliminado o marcado como deleted';
