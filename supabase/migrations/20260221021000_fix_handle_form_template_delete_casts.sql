-- Arreglar handle_form_template_delete para castear ids a text al operar sobre text[]

CREATE OR REPLACE FUNCTION handle_form_template_delete()
RETURNS TRIGGER AS $$
BEGIN
  IF (TG_OP = 'DELETE') THEN
    PERFORM 1;
  ELSIF (TG_OP = 'UPDATE') THEN
    -- Sólo actuar cuando se marca deleted_at (soft-delete)
    IF (OLD.deleted_at IS NOT NULL OR NEW.deleted_at IS NULL) THEN
      RETURN NEW;
    END IF;
  END IF;

  -- Remover el id del formulario (casteado a text) del array form_template_ids
  UPDATE products
  SET form_template_ids = (
    CASE
      WHEN form_template_ids IS NULL THEN NULL
      ELSE array_remove(form_template_ids, COALESCE(OLD.id, NEW.id)::text)
    END
  )
  WHERE (form_template_ids IS NOT NULL) AND (COALESCE(OLD.id, NEW.id)::text = ANY(form_template_ids));

  -- Borrar posiciones relacionadas con este formulario
  DELETE FROM product_form_positions
  WHERE form_template_id = COALESCE(OLD.id, NEW.id);

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMENT ON FUNCTION handle_form_template_delete IS 'Versión corregida: castea ids a text para operar sobre products.form_template_ids (text[])';
