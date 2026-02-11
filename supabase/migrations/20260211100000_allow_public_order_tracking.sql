-- Allow public read access to orders for tracking purposes
-- This enables the public tracking page at /track/[orderNumber]

-- Create policy for public SELECT on orders
CREATE POLICY "Allow public to view orders by order_number"
ON orders
FOR SELECT
TO anon
USING (true);

-- Create policy for public SELECT on order_items
CREATE POLICY "Allow public to view order items"
ON order_items
FOR SELECT
TO anon
USING (true);

-- Note: form_templates, businesses, and products already have RLS policies
-- that may need adjustment. Let's add public read for these as well.

CREATE POLICY "Allow public to view form_templates for tracking"
ON form_templates
FOR SELECT
TO anon
USING (true);

CREATE POLICY "Allow public to view businesses for tracking"
ON businesses
FOR SELECT
TO anon
USING (true);

CREATE POLICY "Allow public to view products for tracking"
ON products
FOR SELECT
TO anon
USING (true);
