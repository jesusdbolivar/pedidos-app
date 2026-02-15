-- Allow authenticated users to also view orders for tracking purposes
-- This complements the anon policies for public tracking

-- Allow authenticated users to view orders
CREATE POLICY "Allow authenticated to view orders for tracking"
ON orders
FOR SELECT
TO authenticated
USING (true);

-- Allow authenticated users to view order items
CREATE POLICY "Allow authenticated to view order items for tracking"
ON order_items
FOR SELECT
TO authenticated
USING (true);

-- Allow authenticated users to view form templates
CREATE POLICY "Allow authenticated to view form_templates for tracking"
ON form_templates
FOR SELECT
TO authenticated
USING (true);

-- Allow authenticated users to view businesses
CREATE POLICY "Allow authenticated to view businesses for tracking"
ON businesses
FOR SELECT
TO authenticated
USING (true);

-- Allow authenticated users to view products
CREATE POLICY "Allow authenticated to view products for tracking"
ON products
FOR SELECT
TO authenticated
USING (true);
