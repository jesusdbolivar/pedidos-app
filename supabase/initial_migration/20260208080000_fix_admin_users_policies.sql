-- Eliminar políticas recursivas problemáticas de admin_users
DROP POLICY IF EXISTS "Admins can view all admin users" ON admin_users;
DROP POLICY IF EXISTS "Admins can insert admin users" ON admin_users;
DROP POLICY IF EXISTS "Admins can update admin users" ON admin_users;
DROP POLICY IF EXISTS "Super admins can view all admin users" ON admin_users;
DROP POLICY IF EXISTS "Super admins can insert admin users" ON admin_users;
DROP POLICY IF EXISTS "Super admins can update admin users" ON admin_users;

-- Crear política simple para que los usuarios puedan ver su propio estado de admin
-- Esta es la única política que NO causa recursión
CREATE POLICY "Users can view their own admin status" 
  ON admin_users 
  FOR SELECT 
  USING (user_id = auth.uid());

-- NOTA: Las operaciones INSERT/UPDATE de admin_users deben hacerse desde el backend
-- con privilegios de service role para evitar recursión en RLS
