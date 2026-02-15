-- Eliminar políticas restrictivas que bloquean inserts de usuarios anónimos
DROP POLICY IF EXISTS "Users can insert customers" ON customers;
DROP POLICY IF EXISTS "Anyone can insert customers" ON customers;

-- Crear política que permite a usuarios anónimos y autenticados crear clientes
-- Esto es necesario para que el formulario público pueda crear pedidos
CREATE POLICY "Anon can insert customers" 
  ON customers 
  FOR INSERT 
  TO anon, authenticated
  WITH CHECK (true);
