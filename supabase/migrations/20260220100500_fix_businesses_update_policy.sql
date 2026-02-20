-- Asegurar que los usuarios autenticados puedan actualizar sus propios negocios
-- incluyendo comprobación (WITH CHECK) para nuevas filas/valores
DROP POLICY IF EXISTS "Users can update their own businesses" ON public.businesses;

CREATE POLICY "Users can update their own businesses"
  ON public.businesses FOR UPDATE
  USING (tenant_id = auth.uid())
  WITH CHECK (tenant_id = auth.uid());
