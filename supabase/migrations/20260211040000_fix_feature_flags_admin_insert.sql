-- Allow superadmins to insert feature flags for any tenant
CREATE POLICY "Admins can insert feature flags for any tenant"
ON feature_flags
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM admin_users
    WHERE admin_users.user_id = auth.uid()
    AND admin_users.is_super_admin = true
  )
);
