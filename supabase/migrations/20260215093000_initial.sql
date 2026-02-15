


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_graphql" WITH SCHEMA "graphql";






CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."field_type" AS ENUM (
    'text',
    'textarea',
    'email',
    'datetime-local',
    'file',
    'select'
);


ALTER TYPE "public"."field_type" OWNER TO "postgres";


CREATE TYPE "public"."form_type" AS ENUM (
    'normal',
    'wholesale'
);


ALTER TYPE "public"."form_type" OWNER TO "postgres";


CREATE TYPE "public"."order_status" AS ENUM (
    'pending',
    'confirmed',
    'completed',
    'cancelled',
    'preparing',
    'ready',
    'delivered'
);


ALTER TYPE "public"."order_status" OWNER TO "postgres";


CREATE TYPE "public"."order_type_enum" AS ENUM (
    'normal',
    'wholesale'
);


ALTER TYPE "public"."order_type_enum" OWNER TO "postgres";


CREATE TYPE "public"."tenant_status" AS ENUM (
    'active',
    'suspended',
    'inactive'
);


ALTER TYPE "public"."tenant_status" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_default_feature_flags"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  default_settings JSONB;
BEGIN
  -- Deshabilitar temporalmente RLS para este INSERT
  SET LOCAL row_security = off;
  
  -- Obtener los valores por defecto de system_settings
  SELECT value INTO default_settings
  FROM public.system_settings
  WHERE key = 'default_feature_flags';
  
  -- Log para depuración
  RAISE NOTICE 'Default settings from DB: %', default_settings;
  
  -- Si no hay configuración por defecto, usar valores hardcoded
  IF default_settings IS NULL THEN
    RAISE NOTICE 'Using hardcoded defaults';
    default_settings := jsonb_build_object(
      'max_businesses', 0,
      'max_products_per_business', 0,
      'max_forms_per_business', 0,
      'max_orders_per_month', 0,
      'feature_custom_form_builder', true,
      'feature_email_notifications', true,
      'feature_telegram_notifications', true,
      'feature_google_chat_notifications', true,
      'feature_wholesale_forms', true,
      'feature_multiple_businesses', true
    );
  ELSE
    RAISE NOTICE 'Using settings from system_settings';
  END IF;
  
  RAISE NOTICE 'Final settings to insert: %', default_settings;
  
  -- Insertar feature_flags con los valores por defecto
  INSERT INTO public.feature_flags (
    tenant_id,
    max_businesses,
    max_products_per_business,
    max_forms_per_business,
    max_orders_per_month,
    feature_custom_form_builder,
    feature_email_notifications,
    feature_telegram_notifications,
    feature_google_chat_notifications,
    feature_wholesale_forms,
    feature_multiple_businesses
  ) VALUES (
    NEW.id,
    (default_settings->>'max_businesses')::integer,
    (default_settings->>'max_products_per_business')::integer,
    (default_settings->>'max_forms_per_business')::integer,
    (default_settings->>'max_orders_per_month')::integer,
    (default_settings->>'feature_custom_form_builder')::boolean,
    (default_settings->>'feature_email_notifications')::boolean,
    (default_settings->>'feature_telegram_notifications')::boolean,
    (default_settings->>'feature_google_chat_notifications')::boolean,
    (default_settings->>'feature_wholesale_forms')::boolean,
    (default_settings->>'feature_multiple_businesses')::boolean
  );
  
  RAISE NOTICE 'Feature flags inserted successfully for tenant %', NEW.id;
  
  RETURN NEW;
EXCEPTION WHEN OTHERS THEN
  -- Si hay un error, lo registramos pero no bloqueamos la creación del tenant
  RAISE WARNING 'Error al crear feature_flags para tenant %: %', NEW.id, SQLERRM;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."create_default_feature_flags"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."create_default_notification_settings"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."create_default_notification_settings"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generate_order_number"() RETURNS "text"
    LANGUAGE "plpgsql"
    AS $$
DECLARE
  new_number TEXT;
  exists_check BOOLEAN;
BEGIN
  LOOP
    -- Generar número: PED-YYYYMMDD-XXXX (donde XXXX es un número aleatorio)
    new_number := 'PED-' || TO_CHAR(NOW(), 'YYYYMMDD') || '-' || LPAD(FLOOR(RANDOM() * 10000)::TEXT, 4, '0');
    
    -- Verificar si existe
    SELECT EXISTS(SELECT 1 FROM public.orders WHERE order_number = new_number) INTO exists_check;
    
    -- Si no existe, salir del loop
    EXIT WHEN NOT exists_check;
  END LOOP;
  
  RETURN new_number;
END;
$$;


ALTER FUNCTION "public"."generate_order_number"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."handle_new_user"() RETURNS "trigger"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
BEGIN
  INSERT INTO public.tenants (id, email, name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', NEW.email)
  )
  ON CONFLICT (email) DO NOTHING;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."handle_new_user"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."restore_business"("business_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  result JSONB;
  user_id UUID;
  business_tenant_id UUID;
BEGIN
  -- Obtener el ID del usuario actual
  user_id := auth.uid();
  
  IF user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
  END IF;
  
  -- Verificar que el negocio pertenece al usuario
  SELECT tenant_id INTO business_tenant_id
  FROM businesses
  WHERE id = business_id;
  
  IF business_tenant_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Negocio no encontrado');
  END IF;
  
  IF business_tenant_id != user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autorizado');
  END IF;
  
  -- Restaurar
  UPDATE businesses
  SET deleted_at = NULL
  WHERE id = business_id;
  
  RETURN jsonb_build_object('success', true);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."restore_business"("business_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."set_order_number"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  IF NEW.order_number IS NULL OR NEW.order_number = '' THEN
    NEW.order_number := generate_order_number();
  END IF;
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."set_order_number"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."soft_delete_business"("business_id" "uuid") RETURNS "jsonb"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
DECLARE
  result JSONB;
  user_id UUID;
  business_tenant_id UUID;
BEGIN
  -- Obtener el ID del usuario actual
  user_id := auth.uid();
  
  IF user_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autenticado');
  END IF;
  
  -- Verificar que el negocio pertenece al usuario
  SELECT tenant_id INTO business_tenant_id
  FROM businesses
  WHERE id = business_id;
  
  IF business_tenant_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Negocio no encontrado');
  END IF;
  
  IF business_tenant_id != user_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'No autorizado');
  END IF;
  
  -- Hacer soft delete
  UPDATE businesses
  SET deleted_at = NOW()
  WHERE id = business_id;
  
  RETURN jsonb_build_object('success', true);
EXCEPTION WHEN OTHERS THEN
  RETURN jsonb_build_object('success', false, 'error', SQLERRM);
END;
$$;


ALTER FUNCTION "public"."soft_delete_business"("business_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."update_updated_at_column"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."update_updated_at_column"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."admin_users" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "user_id" "uuid" NOT NULL,
    "is_super_admin" boolean DEFAULT false NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."admin_users" OWNER TO "postgres";


COMMENT ON TABLE "public"."admin_users" IS 'Usuarios con permisos de superadministrador';



CREATE TABLE IF NOT EXISTS "public"."businesses" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    "slug" "text" NOT NULL,
    "contact_email" "text",
    "contact_phone" "text"
);


ALTER TABLE "public"."businesses" OWNER TO "postgres";


COMMENT ON TABLE "public"."businesses" IS 'Negocios asociados a cada tenant';



COMMENT ON COLUMN "public"."businesses"."slug" IS 'URL amigable única para el negocio';



COMMENT ON COLUMN "public"."businesses"."contact_email" IS 'Email de contacto del negocio que aparece en correos de confirmación';



COMMENT ON COLUMN "public"."businesses"."contact_phone" IS 'Teléfono de contacto del negocio que aparece en correos de confirmación';



CREATE TABLE IF NOT EXISTS "public"."customers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "business_id" "uuid" NOT NULL,
    "email" "text",
    "phone" "text",
    "custom_data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone
);


ALTER TABLE "public"."customers" OWNER TO "postgres";


COMMENT ON TABLE "public"."customers" IS 'Clientes que realizan pedidos';



CREATE TABLE IF NOT EXISTS "public"."feature_flags" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "feature_email_notifications" boolean DEFAULT true NOT NULL,
    "feature_telegram_notifications" boolean DEFAULT true NOT NULL,
    "feature_google_chat_notifications" boolean DEFAULT true NOT NULL,
    "feature_wholesale_forms" boolean DEFAULT true NOT NULL,
    "feature_gdrive_integration" boolean DEFAULT true NOT NULL,
    "feature_custom_form_builder" boolean DEFAULT true NOT NULL,
    "feature_multiple_businesses" boolean DEFAULT true NOT NULL,
    "max_businesses" integer DEFAULT 5 NOT NULL,
    "max_products_per_business" integer DEFAULT 100 NOT NULL,
    "max_forms_per_business" integer DEFAULT 10 NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "max_orders_per_month" integer DEFAULT 500 NOT NULL,
    "feature_custom_smtp" boolean DEFAULT true
);


ALTER TABLE "public"."feature_flags" OWNER TO "postgres";


COMMENT ON TABLE "public"."feature_flags" IS 'Control de funcionalidades habilitadas por tenant';



COMMENT ON COLUMN "public"."feature_flags"."feature_custom_smtp" IS 'Permite configurar servidor SMTP propio por negocio';



CREATE TABLE IF NOT EXISTS "public"."form_fields" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "form_template_id" "uuid" NOT NULL,
    "section_name" "text" NOT NULL,
    "field_type" "public"."field_type" NOT NULL,
    "field_label" "text" NOT NULL,
    "field_name" "text" NOT NULL,
    "is_required" boolean DEFAULT false NOT NULL,
    "order_index" integer NOT NULL,
    "placeholder" "text",
    "validation_rules" "jsonb",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "is_locked" boolean DEFAULT false,
    "is_conditional" boolean DEFAULT false,
    "conditional_parent_field" character varying(100)
);


ALTER TABLE "public"."form_fields" OWNER TO "postgres";


COMMENT ON TABLE "public"."form_fields" IS 'Campos personalizados de cada formulario';



COMMENT ON COLUMN "public"."form_fields"."is_locked" IS 'Indica si el campo es predefinido y no puede editarse';



COMMENT ON COLUMN "public"."form_fields"."is_conditional" IS 'Indica si el campo se muestra condicionalmente';



COMMENT ON COLUMN "public"."form_fields"."conditional_parent_field" IS 'Nombre del campo padre que controla la visibilidad';



CREATE TABLE IF NOT EXISTS "public"."form_templates" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "business_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "type" "public"."form_type" DEFAULT 'normal'::"public"."form_type" NOT NULL,
    "slug" "text" NOT NULL,
    "is_active" boolean DEFAULT true NOT NULL,
    "delivery_min_hours" integer DEFAULT 0 NOT NULL,
    "delivery_time_slots" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "wholesale_min_total_quantity" integer,
    "gdrive_folder_id" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    "delivery_price" numeric(10,2) DEFAULT 0 NOT NULL,
    "show_payment_proof" boolean DEFAULT true,
    "whatsapp_message_template" "text" DEFAULT 'Hola {customer_name}, es sobre tu pedido #{order_number} del {delivery_date}'::"text",
    "delivery_date_type" "text" DEFAULT 'date'::"text" NOT NULL,
    CONSTRAINT "form_templates_delivery_date_type_check" CHECK (("delivery_date_type" = ANY (ARRAY['date'::"text", 'datetime'::"text"])))
);


ALTER TABLE "public"."form_templates" OWNER TO "postgres";


COMMENT ON TABLE "public"."form_templates" IS 'Plantillas de formularios de pedidos personalizables';



COMMENT ON COLUMN "public"."form_templates"."delivery_price" IS 'Precio del servicio de domicilio. Si es 0, el domicilio es gratis o no aplica';



COMMENT ON COLUMN "public"."form_templates"."show_payment_proof" IS 'Indica si se debe mostrar el campo de comprobante de pago en el formulario público';



COMMENT ON COLUMN "public"."form_templates"."whatsapp_message_template" IS 'Template para el mensaje de WhatsApp. Variables disponibles: {customer_name}, {order_number}, {delivery_date}';



CREATE TABLE IF NOT EXISTS "public"."notification_settings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "tenant_id" "uuid" NOT NULL,
    "telegram_enabled" boolean DEFAULT false NOT NULL,
    "telegram_bot_token" "text",
    "telegram_chat_id" "text",
    "google_chat_enabled" boolean DEFAULT false NOT NULL,
    "google_chat_webhook_url" "text",
    "email_enabled" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "business_id" "uuid"
);


ALTER TABLE "public"."notification_settings" OWNER TO "postgres";


COMMENT ON TABLE "public"."notification_settings" IS 'Configuración de notificaciones por tenant';



CREATE TABLE IF NOT EXISTS "public"."order_items" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "order_id" "uuid" NOT NULL,
    "product_id" "uuid" NOT NULL,
    "quantity" integer NOT NULL,
    "unit_price" numeric(10,2) NOT NULL,
    "subtotal" numeric(10,2) NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "order_items_quantity_check" CHECK (("quantity" > 0))
);


ALTER TABLE "public"."order_items" OWNER TO "postgres";


COMMENT ON TABLE "public"."order_items" IS 'Detalles de productos en cada pedido';



CREATE TABLE IF NOT EXISTS "public"."orders" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "form_template_id" "uuid" NOT NULL,
    "customer_id" "uuid" NOT NULL,
    "order_number" "text" NOT NULL,
    "delivery_date" timestamp with time zone NOT NULL,
    "total_amount" numeric(10,2) NOT NULL,
    "order_type" "public"."order_type_enum" DEFAULT 'normal'::"public"."order_type_enum" NOT NULL,
    "form_data" "jsonb" DEFAULT '{}'::"jsonb" NOT NULL,
    "payment_proof_url" "text",
    "status" "public"."order_status" DEFAULT 'pending'::"public"."order_status" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "gdrive_file_url" "text",
    "deleted_at" timestamp with time zone,
    "delivery_date_type" "text" DEFAULT 'date'::"text" NOT NULL,
    CONSTRAINT "orders_delivery_date_type_check" CHECK (("delivery_date_type" = ANY (ARRAY['date'::"text", 'datetime'::"text"])))
);


ALTER TABLE "public"."orders" OWNER TO "postgres";


COMMENT ON TABLE "public"."orders" IS 'Pedidos realizados por los clientes';



COMMENT ON COLUMN "public"."orders"."gdrive_file_url" IS 'URL del comprobante de pago en Google Drive';



CREATE TABLE IF NOT EXISTS "public"."products" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "business_id" "uuid" NOT NULL,
    "name" "text" NOT NULL,
    "description" "text",
    "image_url" "text",
    "price_normal" numeric(10,2) NOT NULL,
    "price_wholesale" numeric(10,2),
    "wholesale_min_quantity" integer,
    "wholesale_min_quantity_specific" integer,
    "is_active" boolean DEFAULT true NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone
);


ALTER TABLE "public"."products" OWNER TO "postgres";


COMMENT ON TABLE "public"."products" IS 'Productos de cada negocio';



CREATE TABLE IF NOT EXISTS "public"."smtp_configs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "business_id" "uuid" NOT NULL,
    "smtp_host" character varying(255) NOT NULL,
    "smtp_port" integer DEFAULT 587 NOT NULL,
    "smtp_secure" boolean DEFAULT false,
    "smtp_user" character varying(255) NOT NULL,
    "smtp_password" "text" NOT NULL,
    "smtp_from_email" character varying(255) NOT NULL,
    "smtp_from_name" character varying(255),
    "is_active" boolean DEFAULT true,
    "is_verified" boolean DEFAULT false,
    "last_test_at" timestamp with time zone,
    "last_error" "text",
    "created_at" timestamp with time zone DEFAULT "now"(),
    "updated_at" timestamp with time zone DEFAULT "now"()
);


ALTER TABLE "public"."smtp_configs" OWNER TO "postgres";


COMMENT ON TABLE "public"."smtp_configs" IS 'Configuración SMTP personalizada por negocio';



COMMENT ON COLUMN "public"."smtp_configs"."smtp_password" IS 'Contraseña encriptada del servidor SMTP';



COMMENT ON COLUMN "public"."smtp_configs"."is_verified" IS 'Indica si la configuración fue probada exitosamente';



CREATE TABLE IF NOT EXISTS "public"."system_settings" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "key" "text" NOT NULL,
    "value" "jsonb" NOT NULL,
    "description" "text",
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_by" "uuid"
);


ALTER TABLE "public"."system_settings" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."tenants" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "email" "text" NOT NULL,
    "name" "text" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "deleted_at" timestamp with time zone,
    "status" "public"."tenant_status" DEFAULT 'active'::"public"."tenant_status" NOT NULL
);


ALTER TABLE "public"."tenants" OWNER TO "postgres";


COMMENT ON TABLE "public"."tenants" IS 'Organizaciones o usuarios principales del sistema';



COMMENT ON COLUMN "public"."tenants"."deleted_at" IS 'Fecha de eliminación lógica del tenant (soft delete)';



CREATE OR REPLACE VIEW "public"."tenant_usage_stats" AS
 SELECT "id" AS "tenant_id",
    ( SELECT "count"(*) AS "count"
           FROM "public"."businesses" "b"
          WHERE (("b"."tenant_id" = "t"."id") AND ("b"."deleted_at" IS NULL))) AS "businesses_count",
    ( SELECT "count"(*) AS "count"
           FROM ("public"."products" "p"
             JOIN "public"."businesses" "b" ON (("p"."business_id" = "b"."id")))
          WHERE (("b"."tenant_id" = "t"."id") AND ("p"."deleted_at" IS NULL) AND ("b"."deleted_at" IS NULL))) AS "products_count",
    ( SELECT "count"(*) AS "count"
           FROM ("public"."form_templates" "f"
             JOIN "public"."businesses" "b" ON (("f"."business_id" = "b"."id")))
          WHERE (("b"."tenant_id" = "t"."id") AND ("f"."deleted_at" IS NULL) AND ("b"."deleted_at" IS NULL))) AS "forms_count",
    ( SELECT "count"(*) AS "count"
           FROM (("public"."orders" "o"
             JOIN "public"."form_templates" "f" ON (("o"."form_template_id" = "f"."id")))
             JOIN "public"."businesses" "b" ON (("f"."business_id" = "b"."id")))
          WHERE (("b"."tenant_id" = "t"."id") AND ("o"."created_at" >= "date_trunc"('month'::"text", "now"())) AND ("b"."deleted_at" IS NULL))) AS "orders_month_count"
   FROM "public"."tenants" "t";


ALTER VIEW "public"."tenant_usage_stats" OWNER TO "postgres";


ALTER TABLE ONLY "public"."admin_users"
    ADD CONSTRAINT "admin_users_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."admin_users"
    ADD CONSTRAINT "admin_users_user_id_key" UNIQUE ("user_id");



ALTER TABLE ONLY "public"."businesses"
    ADD CONSTRAINT "businesses_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."businesses"
    ADD CONSTRAINT "businesses_slug_key" UNIQUE ("slug");



ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."feature_flags"
    ADD CONSTRAINT "feature_flags_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."feature_flags"
    ADD CONSTRAINT "feature_flags_tenant_id_key" UNIQUE ("tenant_id");



ALTER TABLE ONLY "public"."form_fields"
    ADD CONSTRAINT "form_fields_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."form_templates"
    ADD CONSTRAINT "form_templates_business_slug_key" UNIQUE ("business_id", "slug");



ALTER TABLE ONLY "public"."form_templates"
    ADD CONSTRAINT "form_templates_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."notification_settings"
    ADD CONSTRAINT "notification_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_order_number_key" UNIQUE ("order_number");



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."smtp_configs"
    ADD CONSTRAINT "smtp_configs_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."system_settings"
    ADD CONSTRAINT "system_settings_key_key" UNIQUE ("key");



ALTER TABLE ONLY "public"."system_settings"
    ADD CONSTRAINT "system_settings_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."tenants"
    ADD CONSTRAINT "tenants_email_key" UNIQUE ("email");



ALTER TABLE ONLY "public"."tenants"
    ADD CONSTRAINT "tenants_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."smtp_configs"
    ADD CONSTRAINT "unique_business_smtp" UNIQUE ("business_id");



CREATE INDEX "idx_businesses_deleted_at" ON "public"."businesses" USING "btree" ("deleted_at");



CREATE INDEX "idx_businesses_slug" ON "public"."businesses" USING "btree" ("slug");



CREATE INDEX "idx_businesses_tenant_id" ON "public"."businesses" USING "btree" ("tenant_id");



CREATE INDEX "idx_customers_business_id" ON "public"."customers" USING "btree" ("business_id");



CREATE INDEX "idx_customers_deleted_at" ON "public"."customers" USING "btree" ("deleted_at");



CREATE INDEX "idx_customers_email" ON "public"."customers" USING "btree" ("email");



CREATE INDEX "idx_form_fields_conditional" ON "public"."form_fields" USING "btree" ("is_conditional", "conditional_parent_field");



CREATE INDEX "idx_form_fields_form_template_id" ON "public"."form_fields" USING "btree" ("form_template_id");



CREATE INDEX "idx_form_fields_locked" ON "public"."form_fields" USING "btree" ("is_locked");



CREATE INDEX "idx_form_templates_business_id" ON "public"."form_templates" USING "btree" ("business_id");



CREATE INDEX "idx_form_templates_business_slug" ON "public"."form_templates" USING "btree" ("business_id", "slug");



CREATE INDEX "idx_form_templates_deleted_at" ON "public"."form_templates" USING "btree" ("deleted_at");



CREATE INDEX "idx_form_templates_delivery_price" ON "public"."form_templates" USING "btree" ("delivery_price");



CREATE INDEX "idx_notification_settings_business_id" ON "public"."notification_settings" USING "btree" ("business_id");



CREATE INDEX "idx_notification_settings_tenant_id" ON "public"."notification_settings" USING "btree" ("tenant_id");



CREATE INDEX "idx_order_items_order_id" ON "public"."order_items" USING "btree" ("order_id");



CREATE INDEX "idx_order_items_product_id" ON "public"."order_items" USING "btree" ("product_id");



CREATE INDEX "idx_orders_customer_id" ON "public"."orders" USING "btree" ("customer_id");



CREATE INDEX "idx_orders_deleted_at" ON "public"."orders" USING "btree" ("deleted_at");



CREATE INDEX "idx_orders_form_template_id" ON "public"."orders" USING "btree" ("form_template_id");



CREATE INDEX "idx_orders_order_number" ON "public"."orders" USING "btree" ("order_number");



CREATE INDEX "idx_orders_status" ON "public"."orders" USING "btree" ("status");



CREATE INDEX "idx_products_business_id" ON "public"."products" USING "btree" ("business_id");



CREATE INDEX "idx_products_deleted_at" ON "public"."products" USING "btree" ("deleted_at");



CREATE INDEX "idx_products_is_active" ON "public"."products" USING "btree" ("is_active");



CREATE INDEX "idx_smtp_configs_active" ON "public"."smtp_configs" USING "btree" ("is_active") WHERE ("is_active" = true);



CREATE INDEX "idx_smtp_configs_business_id" ON "public"."smtp_configs" USING "btree" ("business_id");



CREATE INDEX "idx_system_settings_key" ON "public"."system_settings" USING "btree" ("key");



CREATE INDEX "idx_tenants_deleted_at" ON "public"."tenants" USING "btree" ("deleted_at");



CREATE INDEX "idx_tenants_status" ON "public"."tenants" USING "btree" ("status");



CREATE OR REPLACE TRIGGER "create_feature_flags_for_new_tenant" AFTER INSERT ON "public"."tenants" FOR EACH ROW EXECUTE FUNCTION "public"."create_default_feature_flags"();



CREATE OR REPLACE TRIGGER "create_notification_settings_for_new_tenant" AFTER INSERT ON "public"."tenants" FOR EACH ROW EXECUTE FUNCTION "public"."create_default_notification_settings"();



CREATE OR REPLACE TRIGGER "set_orders_order_number" BEFORE INSERT ON "public"."orders" FOR EACH ROW EXECUTE FUNCTION "public"."set_order_number"();



CREATE OR REPLACE TRIGGER "update_businesses_updated_at" BEFORE UPDATE ON "public"."businesses" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_customers_updated_at" BEFORE UPDATE ON "public"."customers" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_feature_flags_updated_at" BEFORE UPDATE ON "public"."feature_flags" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_form_templates_updated_at" BEFORE UPDATE ON "public"."form_templates" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_notification_settings_updated_at" BEFORE UPDATE ON "public"."notification_settings" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_orders_updated_at" BEFORE UPDATE ON "public"."orders" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_products_updated_at" BEFORE UPDATE ON "public"."products" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_smtp_configs_updated_at" BEFORE UPDATE ON "public"."smtp_configs" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_system_settings_updated_at" BEFORE UPDATE ON "public"."system_settings" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



CREATE OR REPLACE TRIGGER "update_tenants_updated_at" BEFORE UPDATE ON "public"."tenants" FOR EACH ROW EXECUTE FUNCTION "public"."update_updated_at_column"();



ALTER TABLE ONLY "public"."admin_users"
    ADD CONSTRAINT "admin_users_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."businesses"
    ADD CONSTRAINT "businesses_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."customers"
    ADD CONSTRAINT "customers_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."feature_flags"
    ADD CONSTRAINT "feature_flags_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."form_fields"
    ADD CONSTRAINT "form_fields_form_template_id_fkey" FOREIGN KEY ("form_template_id") REFERENCES "public"."form_templates"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."form_templates"
    ADD CONSTRAINT "form_templates_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notification_settings"
    ADD CONSTRAINT "notification_settings_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."notification_settings"
    ADD CONSTRAINT "notification_settings_tenant_id_fkey" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."order_items"
    ADD CONSTRAINT "order_items_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_customer_id_fkey" FOREIGN KEY ("customer_id") REFERENCES "public"."customers"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."orders"
    ADD CONSTRAINT "orders_form_template_id_fkey" FOREIGN KEY ("form_template_id") REFERENCES "public"."form_templates"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."products"
    ADD CONSTRAINT "products_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."smtp_configs"
    ADD CONSTRAINT "smtp_configs_business_id_fkey" FOREIGN KEY ("business_id") REFERENCES "public"."businesses"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."system_settings"
    ADD CONSTRAINT "system_settings_updated_by_fkey" FOREIGN KEY ("updated_by") REFERENCES "auth"."users"("id");



CREATE POLICY "Admins can insert feature flags for any tenant" ON "public"."feature_flags" FOR INSERT TO "authenticated" WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."admin_users"
  WHERE (("admin_users"."user_id" = "auth"."uid"()) AND ("admin_users"."is_super_admin" = true)))));



CREATE POLICY "Admins can update all feature flags" ON "public"."feature_flags" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."admin_users"
  WHERE (("admin_users"."user_id" = "auth"."uid"()) AND ("admin_users"."is_super_admin" = true)))));



CREATE POLICY "Admins can update all notification settings" ON "public"."notification_settings" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."admin_users"
  WHERE (("admin_users"."user_id" = "auth"."uid"()) AND ("admin_users"."is_super_admin" = true)))));



CREATE POLICY "Admins can update all tenants" ON "public"."tenants" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."admin_users"
  WHERE (("admin_users"."user_id" = "auth"."uid"()) AND ("admin_users"."is_super_admin" = true)))));



CREATE POLICY "Admins can view all feature flags" ON "public"."feature_flags" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."admin_users"
  WHERE (("admin_users"."user_id" = "auth"."uid"()) AND ("admin_users"."is_super_admin" = true)))));



CREATE POLICY "Admins can view all notification settings" ON "public"."notification_settings" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."admin_users"
  WHERE (("admin_users"."user_id" = "auth"."uid"()) AND ("admin_users"."is_super_admin" = true)))));



CREATE POLICY "Admins can view all tenants" ON "public"."tenants" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."admin_users"
  WHERE (("admin_users"."user_id" = "auth"."uid"()) AND ("admin_users"."is_super_admin" = true)))));



CREATE POLICY "Allow authenticated to view businesses for tracking" ON "public"."businesses" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated to view form_templates for tracking" ON "public"."form_templates" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated to view order items for tracking" ON "public"."order_items" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated to view orders for tracking" ON "public"."orders" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow authenticated to view products for tracking" ON "public"."products" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "Allow public to view businesses for tracking" ON "public"."businesses" FOR SELECT TO "anon" USING (true);



CREATE POLICY "Allow public to view form_templates for tracking" ON "public"."form_templates" FOR SELECT TO "anon" USING (true);



CREATE POLICY "Allow public to view order items" ON "public"."order_items" FOR SELECT TO "anon" USING (true);



CREATE POLICY "Allow public to view orders by order_number" ON "public"."orders" FOR SELECT TO "anon" USING (true);



CREATE POLICY "Allow public to view products for tracking" ON "public"."products" FOR SELECT TO "anon" USING (true);



CREATE POLICY "Anon can insert customers" ON "public"."customers" FOR INSERT TO "authenticated", "anon" WITH CHECK (true);



CREATE POLICY "Anon can view active form templates by slug" ON "public"."form_templates" FOR SELECT TO "anon" USING (("is_active" = true));



CREATE POLICY "Anon can view active products" ON "public"."products" FOR SELECT TO "anon" USING (("is_active" = true));



CREATE POLICY "Anon can view businesses with active forms" ON "public"."businesses" FOR SELECT TO "anon" USING ((EXISTS ( SELECT 1
   FROM "public"."form_templates"
  WHERE (("form_templates"."business_id" = "businesses"."id") AND ("form_templates"."is_active" = true)))));



CREATE POLICY "Anon can view form fields of active forms" ON "public"."form_fields" FOR SELECT TO "anon" USING (true);



CREATE POLICY "Anyone can insert order items" ON "public"."order_items" FOR INSERT WITH CHECK (true);



CREATE POLICY "Anyone can insert orders" ON "public"."orders" FOR INSERT WITH CHECK (true);



CREATE POLICY "Super admins can update system settings" ON "public"."system_settings" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."admin_users"
  WHERE (("admin_users"."user_id" = "auth"."uid"()) AND ("admin_users"."is_super_admin" = true)))));



CREATE POLICY "Super admins can view system settings" ON "public"."system_settings" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."admin_users"
  WHERE (("admin_users"."user_id" = "auth"."uid"()) AND ("admin_users"."is_super_admin" = true)))));



CREATE POLICY "Users can delete products in their businesses" ON "public"."products" FOR DELETE USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can delete their business SMTP configs" ON "public"."smtp_configs" FOR DELETE USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can delete their own businesses" ON "public"."businesses" FOR DELETE USING (("tenant_id" = "auth"."uid"()));



CREATE POLICY "Users can delete their own form fields" ON "public"."form_fields" FOR DELETE USING (("form_template_id" IN ( SELECT "form_templates"."id"
   FROM "public"."form_templates"
  WHERE ("form_templates"."business_id" IN ( SELECT "businesses"."id"
           FROM "public"."businesses"
          WHERE ("businesses"."tenant_id" = "auth"."uid"()))))));



CREATE POLICY "Users can delete their own form templates" ON "public"."form_templates" FOR DELETE USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can insert products in their businesses" ON "public"."products" FOR INSERT WITH CHECK (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can insert their business SMTP configs" ON "public"."smtp_configs" FOR INSERT WITH CHECK (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can insert their own businesses" ON "public"."businesses" FOR INSERT WITH CHECK (("tenant_id" = "auth"."uid"()));



CREATE POLICY "Users can insert their own feature flags" ON "public"."feature_flags" FOR INSERT WITH CHECK (("tenant_id" = "auth"."uid"()));



CREATE POLICY "Users can insert their own form fields" ON "public"."form_fields" FOR INSERT WITH CHECK (("form_template_id" IN ( SELECT "form_templates"."id"
   FROM "public"."form_templates"
  WHERE ("form_templates"."business_id" IN ( SELECT "businesses"."id"
           FROM "public"."businesses"
          WHERE ("businesses"."tenant_id" = "auth"."uid"()))))));



CREATE POLICY "Users can insert their own form templates" ON "public"."form_templates" FOR INSERT WITH CHECK (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can insert their own notification settings" ON "public"."notification_settings" FOR INSERT WITH CHECK (("tenant_id" = "auth"."uid"()));



CREATE POLICY "Users can insert their own tenant" ON "public"."tenants" FOR INSERT WITH CHECK (("id" = "auth"."uid"()));



CREATE POLICY "Users can update products in their businesses" ON "public"."products" FOR UPDATE USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can update their business SMTP configs" ON "public"."smtp_configs" FOR UPDATE USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can update their own businesses" ON "public"."businesses" FOR UPDATE USING (("tenant_id" = "auth"."uid"()));



CREATE POLICY "Users can update their own customers" ON "public"."customers" FOR UPDATE USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can update their own form fields" ON "public"."form_fields" FOR UPDATE USING (("form_template_id" IN ( SELECT "form_templates"."id"
   FROM "public"."form_templates"
  WHERE ("form_templates"."business_id" IN ( SELECT "businesses"."id"
           FROM "public"."businesses"
          WHERE ("businesses"."tenant_id" = "auth"."uid"()))))));



CREATE POLICY "Users can update their own form templates" ON "public"."form_templates" FOR UPDATE USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can update their own notification settings" ON "public"."notification_settings" FOR UPDATE USING (("tenant_id" = "auth"."uid"()));



CREATE POLICY "Users can update their own orders" ON "public"."orders" FOR UPDATE USING (("form_template_id" IN ( SELECT "form_templates"."id"
   FROM "public"."form_templates"
  WHERE ("form_templates"."business_id" IN ( SELECT "businesses"."id"
           FROM "public"."businesses"
          WHERE ("businesses"."tenant_id" = "auth"."uid"()))))));



CREATE POLICY "Users can update their own tenant" ON "public"."tenants" FOR UPDATE USING (("id" = "auth"."uid"()));



CREATE POLICY "Users can view products of their businesses" ON "public"."products" FOR SELECT USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can view their active businesses" ON "public"."businesses" FOR SELECT USING ((("tenant_id" = "auth"."uid"()) AND ("deleted_at" IS NULL)));



CREATE POLICY "Users can view their active customers" ON "public"."customers" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."businesses"
  WHERE (("businesses"."id" = "customers"."business_id") AND ("businesses"."tenant_id" = "auth"."uid"()) AND ("businesses"."deleted_at" IS NULL)))) AND ("deleted_at" IS NULL)));



CREATE POLICY "Users can view their active form templates" ON "public"."form_templates" FOR SELECT TO "authenticated" USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can view their active products" ON "public"."products" FOR SELECT USING (((EXISTS ( SELECT 1
   FROM "public"."businesses"
  WHERE (("businesses"."id" = "products"."business_id") AND ("businesses"."tenant_id" = "auth"."uid"()) AND ("businesses"."deleted_at" IS NULL)))) AND ("deleted_at" IS NULL)));



CREATE POLICY "Users can view their business SMTP configs" ON "public"."smtp_configs" FOR SELECT USING (("business_id" IN ( SELECT "businesses"."id"
   FROM "public"."businesses"
  WHERE ("businesses"."tenant_id" = "auth"."uid"()))));



CREATE POLICY "Users can view their own admin status" ON "public"."admin_users" FOR SELECT USING (("user_id" = "auth"."uid"()));



CREATE POLICY "Users can view their own feature flags" ON "public"."feature_flags" FOR SELECT USING (("tenant_id" = "auth"."uid"()));



CREATE POLICY "Users can view their own form fields" ON "public"."form_fields" FOR SELECT USING (("form_template_id" IN ( SELECT "form_templates"."id"
   FROM "public"."form_templates"
  WHERE ("form_templates"."business_id" IN ( SELECT "businesses"."id"
           FROM "public"."businesses"
          WHERE ("businesses"."tenant_id" = "auth"."uid"()))))));



CREATE POLICY "Users can view their own notification settings" ON "public"."notification_settings" FOR SELECT USING (("tenant_id" = "auth"."uid"()));



CREATE POLICY "Users can view their own order items" ON "public"."order_items" FOR SELECT USING (("order_id" IN ( SELECT "orders"."id"
   FROM "public"."orders"
  WHERE ("orders"."form_template_id" IN ( SELECT "form_templates"."id"
           FROM "public"."form_templates"
          WHERE ("form_templates"."business_id" IN ( SELECT "businesses"."id"
                   FROM "public"."businesses"
                  WHERE ("businesses"."tenant_id" = "auth"."uid"()))))))));



CREATE POLICY "Users can view their own orders" ON "public"."orders" FOR SELECT USING (("form_template_id" IN ( SELECT "form_templates"."id"
   FROM "public"."form_templates"
  WHERE ("form_templates"."business_id" IN ( SELECT "businesses"."id"
           FROM "public"."businesses"
          WHERE ("businesses"."tenant_id" = "auth"."uid"()))))));



CREATE POLICY "Users can view their own tenant" ON "public"."tenants" FOR SELECT USING (("id" = "auth"."uid"()));



ALTER TABLE "public"."admin_users" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."businesses" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."customers" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."feature_flags" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."form_fields" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."form_templates" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."notification_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."order_items" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."orders" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."products" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."smtp_configs" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."system_settings" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."tenants" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";


GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";

























































































































































GRANT ALL ON FUNCTION "public"."create_default_feature_flags"() TO "anon";
GRANT ALL ON FUNCTION "public"."create_default_feature_flags"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_default_feature_flags"() TO "service_role";



GRANT ALL ON FUNCTION "public"."create_default_notification_settings"() TO "anon";
GRANT ALL ON FUNCTION "public"."create_default_notification_settings"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."create_default_notification_settings"() TO "service_role";



GRANT ALL ON FUNCTION "public"."generate_order_number"() TO "anon";
GRANT ALL ON FUNCTION "public"."generate_order_number"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."generate_order_number"() TO "service_role";



GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "anon";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."handle_new_user"() TO "service_role";



GRANT ALL ON FUNCTION "public"."restore_business"("business_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."restore_business"("business_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."restore_business"("business_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."set_order_number"() TO "anon";
GRANT ALL ON FUNCTION "public"."set_order_number"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."set_order_number"() TO "service_role";



GRANT ALL ON FUNCTION "public"."soft_delete_business"("business_id" "uuid") TO "anon";
GRANT ALL ON FUNCTION "public"."soft_delete_business"("business_id" "uuid") TO "authenticated";
GRANT ALL ON FUNCTION "public"."soft_delete_business"("business_id" "uuid") TO "service_role";



GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "anon";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "authenticated";
GRANT ALL ON FUNCTION "public"."update_updated_at_column"() TO "service_role";


















GRANT ALL ON TABLE "public"."admin_users" TO "anon";
GRANT ALL ON TABLE "public"."admin_users" TO "authenticated";
GRANT ALL ON TABLE "public"."admin_users" TO "service_role";



GRANT ALL ON TABLE "public"."businesses" TO "anon";
GRANT ALL ON TABLE "public"."businesses" TO "authenticated";
GRANT ALL ON TABLE "public"."businesses" TO "service_role";



GRANT ALL ON TABLE "public"."customers" TO "anon";
GRANT ALL ON TABLE "public"."customers" TO "authenticated";
GRANT ALL ON TABLE "public"."customers" TO "service_role";



GRANT ALL ON TABLE "public"."feature_flags" TO "anon";
GRANT ALL ON TABLE "public"."feature_flags" TO "authenticated";
GRANT ALL ON TABLE "public"."feature_flags" TO "service_role";



GRANT ALL ON TABLE "public"."form_fields" TO "anon";
GRANT ALL ON TABLE "public"."form_fields" TO "authenticated";
GRANT ALL ON TABLE "public"."form_fields" TO "service_role";



GRANT ALL ON TABLE "public"."form_templates" TO "anon";
GRANT ALL ON TABLE "public"."form_templates" TO "authenticated";
GRANT ALL ON TABLE "public"."form_templates" TO "service_role";



GRANT ALL ON TABLE "public"."notification_settings" TO "anon";
GRANT ALL ON TABLE "public"."notification_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."notification_settings" TO "service_role";



GRANT ALL ON TABLE "public"."order_items" TO "anon";
GRANT ALL ON TABLE "public"."order_items" TO "authenticated";
GRANT ALL ON TABLE "public"."order_items" TO "service_role";



GRANT ALL ON TABLE "public"."orders" TO "anon";
GRANT ALL ON TABLE "public"."orders" TO "authenticated";
GRANT ALL ON TABLE "public"."orders" TO "service_role";



GRANT ALL ON TABLE "public"."products" TO "anon";
GRANT ALL ON TABLE "public"."products" TO "authenticated";
GRANT ALL ON TABLE "public"."products" TO "service_role";



GRANT ALL ON TABLE "public"."smtp_configs" TO "anon";
GRANT ALL ON TABLE "public"."smtp_configs" TO "authenticated";
GRANT ALL ON TABLE "public"."smtp_configs" TO "service_role";



GRANT ALL ON TABLE "public"."system_settings" TO "anon";
GRANT ALL ON TABLE "public"."system_settings" TO "authenticated";
GRANT ALL ON TABLE "public"."system_settings" TO "service_role";



GRANT ALL ON TABLE "public"."tenants" TO "anon";
GRANT ALL ON TABLE "public"."tenants" TO "authenticated";
GRANT ALL ON TABLE "public"."tenants" TO "service_role";



GRANT ALL ON TABLE "public"."tenant_usage_stats" TO "anon";
GRANT ALL ON TABLE "public"."tenant_usage_stats" TO "authenticated";
GRANT ALL ON TABLE "public"."tenant_usage_stats" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "service_role";































