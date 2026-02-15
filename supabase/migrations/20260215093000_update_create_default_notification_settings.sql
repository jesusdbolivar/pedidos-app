-- Migration: Replace create_default_notification_settings to avoid ON CONFLICT
BEGIN;

CREATE OR REPLACE FUNCTION public.create_default_notification_settings()
RETURNS TRIGGER AS $$
BEGIN
  -- Insert default tenant-level settings only if none exist for this tenant
  IF NOT EXISTS (
    SELECT 1 FROM public.notification_settings WHERE tenant_id = NEW.id
  ) THEN
    INSERT INTO public.notification_settings (tenant_id, email_enabled)
    VALUES (NEW.id, true);
  END IF;

  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

COMMIT;
