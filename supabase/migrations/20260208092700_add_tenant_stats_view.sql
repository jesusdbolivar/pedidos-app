-- View to calculate usage statistics per tenant
CREATE OR REPLACE VIEW public.tenant_usage_stats AS
SELECT
  t.id AS tenant_id,
  (
    SELECT count(*)
    FROM businesses b
    WHERE b.tenant_id = t.id AND b.deleted_at IS NULL
  ) AS businesses_count,
  (
    SELECT count(*)
    FROM products p
    JOIN businesses b ON p.business_id = b.id
    WHERE b.tenant_id = t.id AND p.deleted_at IS NULL AND b.deleted_at IS NULL
  ) AS products_count,
  (
    SELECT count(*)
    FROM form_templates f
    JOIN businesses b ON f.business_id = b.id
    WHERE b.tenant_id = t.id AND f.deleted_at IS NULL AND b.deleted_at IS NULL
  ) AS forms_count,
  (
    SELECT count(*)
    FROM orders o
    JOIN form_templates f ON o.form_template_id = f.id
    JOIN businesses b ON f.business_id = b.id
    WHERE b.tenant_id = t.id
      AND o.created_at >= date_trunc('month', now())
      AND b.deleted_at IS NULL
  ) AS orders_month_count
FROM tenants t;

-- Grant access to authenticated users (RLS will filter tenants if not admin, but for admin page checking is done in code)
GRANT SELECT ON public.tenant_usage_stats TO authenticated;
