export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  graphql_public: {
    Tables: {
      [_ in never]: never
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      graphql: {
        Args: {
          extensions?: Json
          operationName?: string
          query?: string
          variables?: Json
        }
        Returns: Json
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
  public: {
    Tables: {
      admin_users: {
        Row: {
          created_at: string
          id: string
          is_super_admin: boolean
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          is_super_admin?: boolean
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          is_super_admin?: boolean
          user_id?: string
        }
        Relationships: []
      }
      audit_logs: {
        Row: {
          action: Database["public"]["Enums"]["audit_action"]
          admin_id: string
          created_at: string
          id: string
          ip_address: unknown
          metadata: Json | null
          resource_id: string | null
          resource_type: string | null
          target_user_id: string | null
        }
        Insert: {
          action: Database["public"]["Enums"]["audit_action"]
          admin_id: string
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          target_user_id?: string | null
        }
        Update: {
          action?: Database["public"]["Enums"]["audit_action"]
          admin_id?: string
          created_at?: string
          id?: string
          ip_address?: unknown
          metadata?: Json | null
          resource_id?: string | null
          resource_type?: string | null
          target_user_id?: string | null
        }
        Relationships: []
      }
      business_inventory_settings: {
        Row: {
          business_id: string
          deduction_status: string | null
          is_inventory_enabled: boolean | null
        }
        Insert: {
          business_id: string
          deduction_status?: string | null
          is_inventory_enabled?: boolean | null
        }
        Update: {
          business_id?: string
          deduction_status?: string | null
          is_inventory_enabled?: boolean | null
        }
        Relationships: [
          {
            foreignKeyName: "business_inventory_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      businesses: {
        Row: {
          contact_email: string | null
          contact_phone: string | null
          created_at: string
          deleted_at: string | null
          description: string | null
          id: string
          images: Json | null
          name: string
          slug: string
          tenant_id: string
          updated_at: string
        }
        Insert: {
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          images?: Json | null
          name: string
          slug: string
          tenant_id: string
          updated_at?: string
        }
        Update: {
          contact_email?: string | null
          contact_phone?: string | null
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          id?: string
          images?: Json | null
          name?: string
          slug?: string
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "businesses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenant_usage_stats"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "businesses_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      categories: {
        Row: {
          business_id: string
          created_at: string
          id: string
          name: string
          updated_at: string
        }
        Insert: {
          business_id: string
          created_at?: string
          id?: string
          name: string
          updated_at?: string
        }
        Update: {
          business_id?: string
          created_at?: string
          id?: string
          name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "categories_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      consumable_lots: {
        Row: {
          consumable_id: string
          cost_per_purchase_unit: number
          id: string
          purchase_quantity: number
          purchased_at: string | null
        }
        Insert: {
          consumable_id: string
          cost_per_purchase_unit: number
          id?: string
          purchase_quantity: number
          purchased_at?: string | null
        }
        Update: {
          consumable_id?: string
          cost_per_purchase_unit?: number
          id?: string
          purchase_quantity?: number
          purchased_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consumable_lots_consumable_id_fkey"
            columns: ["consumable_id"]
            isOneToOne: false
            referencedRelation: "consumables"
            referencedColumns: ["id"]
          },
        ]
      }
      consumables: {
        Row: {
          business_id: string
          created_at: string | null
          id: string
          name: string
          stock_units: number | null
          updated_at: string | null
        }
        Insert: {
          business_id: string
          created_at?: string | null
          id?: string
          name: string
          stock_units?: number | null
          updated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          id?: string
          name?: string
          stock_units?: number | null
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "consumables_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      feature_flags: {
        Row: {
          additional_orders: number | null
          created_at: string
          feature_custom_form_builder: boolean
          feature_custom_smtp: boolean | null
          feature_email_notifications: boolean
          feature_gdrive_integration: boolean
          feature_google_chat_notifications: boolean
          feature_multiple_businesses: boolean
          feature_realtime_enabled: boolean | null
          feature_telegram_notifications: boolean
          feature_wholesale_forms: boolean
          id: string
          max_business_images: number
          max_businesses: number
          max_forms_per_business: number
          max_orders_per_month: number
          max_product_images: number
          max_products_per_business: number
          tenant_id: string
          updated_at: string
        }
        Insert: {
          additional_orders?: number | null
          created_at?: string
          feature_custom_form_builder?: boolean
          feature_custom_smtp?: boolean | null
          feature_email_notifications?: boolean
          feature_gdrive_integration?: boolean
          feature_google_chat_notifications?: boolean
          feature_multiple_businesses?: boolean
          feature_realtime_enabled?: boolean | null
          feature_telegram_notifications?: boolean
          feature_wholesale_forms?: boolean
          id?: string
          max_business_images?: number
          max_businesses?: number
          max_forms_per_business?: number
          max_orders_per_month?: number
          max_product_images?: number
          max_products_per_business?: number
          tenant_id: string
          updated_at?: string
        }
        Update: {
          additional_orders?: number | null
          created_at?: string
          feature_custom_form_builder?: boolean
          feature_custom_smtp?: boolean | null
          feature_email_notifications?: boolean
          feature_gdrive_integration?: boolean
          feature_google_chat_notifications?: boolean
          feature_multiple_businesses?: boolean
          feature_realtime_enabled?: boolean | null
          feature_telegram_notifications?: boolean
          feature_wholesale_forms?: boolean
          id?: string
          max_business_images?: number
          max_businesses?: number
          max_forms_per_business?: number
          max_orders_per_month?: number
          max_product_images?: number
          max_products_per_business?: number
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "feature_flags_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenant_usage_stats"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "feature_flags_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: true
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      form_fields: {
        Row: {
          conditional_parent_field: string | null
          created_at: string
          field_label: string
          field_name: string
          field_type: Database["public"]["Enums"]["field_type"]
          form_template_id: string
          id: string
          is_conditional: boolean | null
          is_locked: boolean | null
          is_required: boolean
          order_index: number
          placeholder: string | null
          section_name: string
          validation_rules: Json | null
        }
        Insert: {
          conditional_parent_field?: string | null
          created_at?: string
          field_label: string
          field_name: string
          field_type: Database["public"]["Enums"]["field_type"]
          form_template_id: string
          id?: string
          is_conditional?: boolean | null
          is_locked?: boolean | null
          is_required?: boolean
          order_index: number
          placeholder?: string | null
          section_name: string
          validation_rules?: Json | null
        }
        Update: {
          conditional_parent_field?: string | null
          created_at?: string
          field_label?: string
          field_name?: string
          field_type?: Database["public"]["Enums"]["field_type"]
          form_template_id?: string
          id?: string
          is_conditional?: boolean | null
          is_locked?: boolean | null
          is_required?: boolean
          order_index?: number
          placeholder?: string | null
          section_name?: string
          validation_rules?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "form_fields_form_template_id_fkey"
            columns: ["form_template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      form_templates: {
        Row: {
          auto_close_by_schedule: boolean
          business_id: string
          created_at: string
          custom_card_template: Json | null
          default_view_mode: Database["public"]["Enums"]["view_mode"]
          deleted_at: string | null
          delivery_date_type: string
          delivery_min_hours: number
          delivery_price: number
          delivery_time_by_day: Json | null
          description: string | null
          gdrive_folder_id: string | null
          id: string
          is_active: boolean
          name: string
          promo_image_urls: string[] | null
          show_payment_proof: boolean | null
          slug: string
          status: string
          type: Database["public"]["Enums"]["form_type"]
          updated_at: string
          whatsapp_message_template: string | null
          wholesale_min_total_quantity: number | null
        }
        Insert: {
          auto_close_by_schedule?: boolean
          business_id: string
          created_at?: string
          custom_card_template?: Json | null
          default_view_mode?: Database["public"]["Enums"]["view_mode"]
          deleted_at?: string | null
          delivery_date_type?: string
          delivery_min_hours?: number
          delivery_price?: number
          delivery_time_by_day?: Json | null
          description?: string | null
          gdrive_folder_id?: string | null
          id?: string
          is_active?: boolean
          name: string
          promo_image_urls?: string[] | null
          show_payment_proof?: boolean | null
          slug: string
          status?: string
          type?: Database["public"]["Enums"]["form_type"]
          updated_at?: string
          whatsapp_message_template?: string | null
          wholesale_min_total_quantity?: number | null
        }
        Update: {
          auto_close_by_schedule?: boolean
          business_id?: string
          created_at?: string
          custom_card_template?: Json | null
          default_view_mode?: Database["public"]["Enums"]["view_mode"]
          deleted_at?: string | null
          delivery_date_type?: string
          delivery_min_hours?: number
          delivery_price?: number
          delivery_time_by_day?: Json | null
          description?: string | null
          gdrive_folder_id?: string | null
          id?: string
          is_active?: boolean
          name?: string
          promo_image_urls?: string[] | null
          show_payment_proof?: boolean | null
          slug?: string
          status?: string
          type?: Database["public"]["Enums"]["form_type"]
          updated_at?: string
          whatsapp_message_template?: string | null
          wholesale_min_total_quantity?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "form_templates_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      ingredient_lots: {
        Row: {
          cost_per_purchase_unit: number
          id: string
          ingredient_id: string
          purchase_quantity: number
          purchased_at: string | null
        }
        Insert: {
          cost_per_purchase_unit: number
          id?: string
          ingredient_id: string
          purchase_quantity: number
          purchased_at?: string | null
        }
        Update: {
          cost_per_purchase_unit?: number
          id?: string
          ingredient_id?: string
          purchase_quantity?: number
          purchased_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ingredient_lots_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
        ]
      }
      ingredients: {
        Row: {
          business_id: string
          created_at: string | null
          id: string
          min_stock_alert_in_base_unit: number | null
          name: string
          stock_in_base_unit: number | null
          unit_type_id: string
          updated_at: string | null
        }
        Insert: {
          business_id: string
          created_at?: string | null
          id?: string
          min_stock_alert_in_base_unit?: number | null
          name: string
          stock_in_base_unit?: number | null
          unit_type_id: string
          updated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          id?: string
          min_stock_alert_in_base_unit?: number | null
          name?: string
          stock_in_base_unit?: number | null
          unit_type_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "ingredients_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "ingredients_unit_type_id_fkey"
            columns: ["unit_type_id"]
            isOneToOne: false
            referencedRelation: "unit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      inventory_transactions: {
        Row: {
          business_id: string
          consumable_id: string | null
          created_at: string | null
          id: string
          ingredient_id: string | null
          notes: string | null
          order_id: string | null
          quantity_change_in_base: number
          reverted_at: string | null
          stock_after_in_base: number
          transaction_type: string
        }
        Insert: {
          business_id: string
          consumable_id?: string | null
          created_at?: string | null
          id?: string
          ingredient_id?: string | null
          notes?: string | null
          order_id?: string | null
          quantity_change_in_base: number
          reverted_at?: string | null
          stock_after_in_base: number
          transaction_type: string
        }
        Update: {
          business_id?: string
          consumable_id?: string | null
          created_at?: string | null
          id?: string
          ingredient_id?: string | null
          notes?: string | null
          order_id?: string | null
          quantity_change_in_base?: number
          reverted_at?: string | null
          stock_after_in_base?: number
          transaction_type?: string
        }
        Relationships: [
          {
            foreignKeyName: "inventory_transactions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_transactions_consumable_id_fkey"
            columns: ["consumable_id"]
            isOneToOne: false
            referencedRelation: "consumables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_transactions_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "inventory_transactions_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      notification_settings: {
        Row: {
          business_id: string | null
          created_at: string
          email_enabled: boolean
          google_chat_enabled: boolean
          google_chat_webhook_url: string | null
          id: string
          telegram_bot_token: string | null
          telegram_chat_id: string | null
          telegram_enabled: boolean
          tenant_id: string
          updated_at: string
        }
        Insert: {
          business_id?: string | null
          created_at?: string
          email_enabled?: boolean
          google_chat_enabled?: boolean
          google_chat_webhook_url?: string | null
          id?: string
          telegram_bot_token?: string | null
          telegram_chat_id?: string | null
          telegram_enabled?: boolean
          tenant_id: string
          updated_at?: string
        }
        Update: {
          business_id?: string | null
          created_at?: string
          email_enabled?: boolean
          google_chat_enabled?: boolean
          google_chat_webhook_url?: string | null
          id?: string
          telegram_bot_token?: string | null
          telegram_chat_id?: string | null
          telegram_enabled?: boolean
          tenant_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "notification_settings_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "notification_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenant_usage_stats"
            referencedColumns: ["tenant_id"]
          },
          {
            foreignKeyName: "notification_settings_tenant_id_fkey"
            columns: ["tenant_id"]
            isOneToOne: false
            referencedRelation: "tenants"
            referencedColumns: ["id"]
          },
        ]
      }
      order_consumables: {
        Row: {
          consumable_id: string
          deducted_at: string | null
          id: string
          is_manual_addition: boolean | null
          order_id: string
          quantity: number
        }
        Insert: {
          consumable_id: string
          deducted_at?: string | null
          id?: string
          is_manual_addition?: boolean | null
          order_id: string
          quantity: number
        }
        Update: {
          consumable_id?: string
          deducted_at?: string | null
          id?: string
          is_manual_addition?: boolean | null
          order_id?: string
          quantity?: number
        }
        Relationships: [
          {
            foreignKeyName: "order_consumables_consumable_id_fkey"
            columns: ["consumable_id"]
            isOneToOne: false
            referencedRelation: "consumables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_consumables_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
        ]
      }
      order_items: {
        Row: {
          created_at: string
          id: string
          order_id: string
          product_id: string | null
          quantity: number
          snapshot_product_name: string | null
          snapshot_product_price: number | null
          subtotal: number
          unit_price: number
          unit_price_snapshot: number | null
          variant_id: string | null
          variant_name_snapshot: string | null
        }
        Insert: {
          created_at?: string
          id?: string
          order_id: string
          product_id?: string | null
          quantity: number
          snapshot_product_name?: string | null
          snapshot_product_price?: number | null
          subtotal: number
          unit_price: number
          unit_price_snapshot?: number | null
          variant_id?: string | null
          variant_name_snapshot?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          order_id?: string
          product_id?: string | null
          quantity?: number
          snapshot_product_name?: string | null
          snapshot_product_price?: number | null
          subtotal?: number
          unit_price?: number
          unit_price_snapshot?: number | null
          variant_id?: string | null
          variant_name_snapshot?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "order_items_order_id_fkey"
            columns: ["order_id"]
            isOneToOne: false
            referencedRelation: "orders"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "order_items_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      orders: {
        Row: {
          created_at: string
          deleted_at: string | null
          delivery_date: string
          delivery_date_type: string
          form_data: Json
          form_template_id: string
          fulfillment_type: string | null
          gdrive_file_url: string | null
          id: string
          order_number: string
          order_type: Database["public"]["Enums"]["order_type_enum"]
          payment_proof_url: string | null
          status: Database["public"]["Enums"]["order_status"]
          stock_deducted_at: string | null
          total_amount: number
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          delivery_date: string
          delivery_date_type?: string
          form_data?: Json
          form_template_id: string
          fulfillment_type?: string | null
          gdrive_file_url?: string | null
          id?: string
          order_number: string
          order_type?: Database["public"]["Enums"]["order_type_enum"]
          payment_proof_url?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stock_deducted_at?: string | null
          total_amount: number
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          delivery_date?: string
          delivery_date_type?: string
          form_data?: Json
          form_template_id?: string
          fulfillment_type?: string | null
          gdrive_file_url?: string | null
          id?: string
          order_number?: string
          order_type?: Database["public"]["Enums"]["order_type_enum"]
          payment_proof_url?: string | null
          status?: Database["public"]["Enums"]["order_status"]
          stock_deducted_at?: string | null
          total_amount?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "orders_form_template_id_fkey"
            columns: ["form_template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
        ]
      }
      product_categories: {
        Row: {
          category_id: string
          created_at: string
          product_id: string
        }
        Insert: {
          category_id: string
          created_at?: string
          product_id: string
        }
        Update: {
          category_id?: string
          created_at?: string
          product_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "product_categories_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "categories"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_categories_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_consumables: {
        Row: {
          applies_on: string[]
          applies_to_product_qty: number
          consumable_id: string
          consumable_quantity: number
          id: string
          product_id: string
          variant_id: string | null
        }
        Insert: {
          applies_on: string[]
          applies_to_product_qty?: number
          consumable_id: string
          consumable_quantity?: number
          id?: string
          product_id: string
          variant_id?: string | null
        }
        Update: {
          applies_on?: string[]
          applies_to_product_qty?: number
          consumable_id?: string
          consumable_quantity?: number
          id?: string
          product_id?: string
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_consumables_consumable_id_fkey"
            columns: ["consumable_id"]
            isOneToOne: false
            referencedRelation: "consumables"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_consumables_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_consumables_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_form_positions: {
        Row: {
          business_id: string
          created_at: string | null
          form_template_id: string
          id: string
          order_index: number | null
          product_id: string
          updated_at: string | null
        }
        Insert: {
          business_id: string
          created_at?: string | null
          form_template_id: string
          id?: string
          order_index?: number | null
          product_id: string
          updated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          form_template_id?: string
          id?: string
          order_index?: number | null
          product_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_form_positions_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_form_positions_form_template_id_fkey"
            columns: ["form_template_id"]
            isOneToOne: false
            referencedRelation: "form_templates"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_form_positions_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      product_ingredients: {
        Row: {
          id: string
          ingredient_id: string
          product_id: string
          quantity_in_base_unit: number
          variant_id: string | null
        }
        Insert: {
          id?: string
          ingredient_id: string
          product_id: string
          quantity_in_base_unit: number
          variant_id?: string | null
        }
        Update: {
          id?: string
          ingredient_id?: string
          product_id?: string
          quantity_in_base_unit?: number
          variant_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_ingredients_ingredient_id_fkey"
            columns: ["ingredient_id"]
            isOneToOne: false
            referencedRelation: "ingredients"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_ingredients_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "product_ingredients_variant_id_fkey"
            columns: ["variant_id"]
            isOneToOne: false
            referencedRelation: "product_variants"
            referencedColumns: ["id"]
          },
        ]
      }
      product_variants: {
        Row: {
          created_at: string | null
          description: string | null
          display_order: number | null
          id: string
          is_active: boolean | null
          name: string
          price_override: number | null
          product_id: string
          updated_at: string | null
        }
        Insert: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name: string
          price_override?: number | null
          product_id: string
          updated_at?: string | null
        }
        Update: {
          created_at?: string | null
          description?: string | null
          display_order?: number | null
          id?: string
          is_active?: boolean | null
          name?: string
          price_override?: number | null
          product_id?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "product_variants_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      products: {
        Row: {
          business_id: string
          created_at: string
          deleted_at: string | null
          description: string | null
          form_template_ids: string[] | null
          id: string
          image_urls: string[] | null
          is_active: boolean
          low_stock_alert: number
          name: string
          order_index: number | null
          price_normal: number
          price_wholesale: number | null
          stock_quantity: number | null
          track_inventory: boolean
          updated_at: string
          wholesale_min_quantity: number | null
          wholesale_min_quantity_specific: number | null
        }
        Insert: {
          business_id: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          form_template_ids?: string[] | null
          id?: string
          image_urls?: string[] | null
          is_active?: boolean
          low_stock_alert?: number
          name: string
          order_index?: number | null
          price_normal: number
          price_wholesale?: number | null
          stock_quantity?: number | null
          track_inventory?: boolean
          updated_at?: string
          wholesale_min_quantity?: number | null
          wholesale_min_quantity_specific?: number | null
        }
        Update: {
          business_id?: string
          created_at?: string
          deleted_at?: string | null
          description?: string | null
          form_template_ids?: string[] | null
          id?: string
          image_urls?: string[] | null
          is_active?: boolean
          low_stock_alert?: number
          name?: string
          order_index?: number | null
          price_normal?: number
          price_wholesale?: number | null
          stock_quantity?: number | null
          track_inventory?: boolean
          updated_at?: string
          wholesale_min_quantity?: number | null
          wholesale_min_quantity_specific?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "products_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      smtp_configs: {
        Row: {
          business_id: string
          created_at: string | null
          id: string
          is_active: boolean | null
          is_verified: boolean | null
          last_error: string | null
          last_test_at: string | null
          smtp_from_email: string
          smtp_from_name: string | null
          smtp_host: string
          smtp_password: string
          smtp_port: number
          smtp_secure: boolean | null
          smtp_user: string
          updated_at: string | null
        }
        Insert: {
          business_id: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_verified?: boolean | null
          last_error?: string | null
          last_test_at?: string | null
          smtp_from_email: string
          smtp_from_name?: string | null
          smtp_host: string
          smtp_password: string
          smtp_port?: number
          smtp_secure?: boolean | null
          smtp_user: string
          updated_at?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          id?: string
          is_active?: boolean | null
          is_verified?: boolean | null
          last_error?: string | null
          last_test_at?: string | null
          smtp_from_email?: string
          smtp_from_name?: string | null
          smtp_host?: string
          smtp_password?: string
          smtp_port?: number
          smtp_secure?: boolean | null
          smtp_user?: string
          updated_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "smtp_configs_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: true
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
        ]
      }
      system_settings: {
        Row: {
          description: string | null
          id: string
          key: string
          updated_at: string
          updated_by: string | null
          value: Json
        }
        Insert: {
          description?: string | null
          id?: string
          key: string
          updated_at?: string
          updated_by?: string | null
          value: Json
        }
        Update: {
          description?: string | null
          id?: string
          key?: string
          updated_at?: string
          updated_by?: string | null
          value?: Json
        }
        Relationships: []
      }
      tenants: {
        Row: {
          created_at: string
          deleted_at: string | null
          email: string
          id: string
          name: string
          notification_threshold: number | null
          status: Database["public"]["Enums"]["tenant_status"]
          updated_at: string
        }
        Insert: {
          created_at?: string
          deleted_at?: string | null
          email: string
          id?: string
          name: string
          notification_threshold?: number | null
          status?: Database["public"]["Enums"]["tenant_status"]
          updated_at?: string
        }
        Update: {
          created_at?: string
          deleted_at?: string | null
          email?: string
          id?: string
          name?: string
          notification_threshold?: number | null
          status?: Database["public"]["Enums"]["tenant_status"]
          updated_at?: string
        }
        Relationships: []
      }
      unit_types: {
        Row: {
          base_unit: string
          id: string
          name: string
        }
        Insert: {
          base_unit: string
          id?: string
          name: string
        }
        Update: {
          base_unit?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      units: {
        Row: {
          abbreviation: string
          business_id: string
          conversion_to_base: number
          id: string
          name: string
          unit_type_id: string
        }
        Insert: {
          abbreviation: string
          business_id: string
          conversion_to_base: number
          id?: string
          name: string
          unit_type_id: string
        }
        Update: {
          abbreviation?: string
          business_id?: string
          conversion_to_base?: number
          id?: string
          name?: string
          unit_type_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "units_business_id_fkey"
            columns: ["business_id"]
            isOneToOne: false
            referencedRelation: "businesses"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "units_unit_type_id_fkey"
            columns: ["unit_type_id"]
            isOneToOne: false
            referencedRelation: "unit_types"
            referencedColumns: ["id"]
          },
        ]
      }
      web_push_subscriptions: {
        Row: {
          business_id: string
          created_at: string | null
          endpoint: string
          id: string
          keys: Json
          tenant_id: string | null
        }
        Insert: {
          business_id: string
          created_at?: string | null
          endpoint: string
          id?: string
          keys: Json
          tenant_id?: string | null
        }
        Update: {
          business_id?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          keys?: Json
          tenant_id?: string | null
        }
        Relationships: []
      }
    }
    Views: {
      tenant_usage_stats: {
        Row: {
          businesses_count: number | null
          forms_count: number | null
          orders_month_count: number | null
          products_count: number | null
          tenant_id: string | null
        }
        Insert: {
          businesses_count?: never
          forms_count?: never
          orders_month_count?: never
          products_count?: never
          tenant_id?: string | null
        }
        Update: {
          businesses_count?: never
          forms_count?: never
          orders_month_count?: never
          products_count?: never
          tenant_id?: string | null
        }
        Relationships: []
      }
    }
    Functions: {
      confirm_order_with_inventory: {
        Args: { p_order_id: string }
        Returns: Json
      }
      deduct_order_inventory: {
        Args: {
          p_business_id: string
          p_consumables: Json
          p_ingredients: Json
          p_order_id: string
        }
        Returns: undefined
      }
      generate_order_number: { Args: never; Returns: string }
      restore_business: { Args: { business_id: string }; Returns: Json }
      reverse_order_inventory: {
        Args: { p_business_id: string; p_order_id: string }
        Returns: undefined
      }
      soft_delete_business: { Args: { business_id: string }; Returns: Json }
    }
    Enums: {
      audit_action:
        | "verify_email"
        | "send_reset_password"
        | "send_magic_link"
        | "change_role"
        | "change_email"
        | "suspend_user"
        | "activate_user"
        | "soft_delete_user"
        | "hard_delete_user"
        | "toggle_feature"
        | "update_feature_flags"
        | "mfa_activated"
        | "mfa_deactivated"
      field_type:
        | "text"
        | "textarea"
        | "email"
        | "datetime-local"
        | "file"
        | "select"
      form_type: "normal" | "wholesale"
      order_status:
        | "pending"
        | "confirmed"
        | "completed"
        | "cancelled"
        | "preparing"
        | "ready"
        | "delivered"
      order_type_enum: "normal" | "wholesale"
      tenant_status: "active" | "suspended" | "inactive"
      view_mode: "grid" | "list" | "custom"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  graphql_public: {
    Enums: {},
  },
  public: {
    Enums: {
      audit_action: [
        "verify_email",
        "send_reset_password",
        "send_magic_link",
        "change_role",
        "change_email",
        "suspend_user",
        "activate_user",
        "soft_delete_user",
        "hard_delete_user",
        "toggle_feature",
        "update_feature_flags",
        "mfa_activated",
        "mfa_deactivated",
      ],
      field_type: [
        "text",
        "textarea",
        "email",
        "datetime-local",
        "file",
        "select",
      ],
      form_type: ["normal", "wholesale"],
      order_status: [
        "pending",
        "confirmed",
        "completed",
        "cancelled",
        "preparing",
        "ready",
        "delivered",
      ],
      order_type_enum: ["normal", "wholesale"],
      tenant_status: ["active", "suspended", "inactive"],
      view_mode: ["grid", "list", "custom"],
    },
  },
} as const

// Legacy compatibility exports used across the codebase.
export type FormType = Enums<"form_type">
export type FieldType = Enums<"field_type">
export type OrderStatus = Enums<"order_status">
export type OrderType = Enums<"order_type_enum">
export type ViewMode = Enums<"view_mode">
export type AuditAction = Enums<"audit_action">

export type Tenant = Tables<"tenants">
export interface Business {
  id: string
  tenant_id: string
  name: string
  description: string | null
  slug: string
  contact_email: string | null
  contact_phone: string | null
  images?: {
    logo?: string | null
    cover?: string | null
  } | null
  created_at: string
  updated_at: string
}

export interface Product {
  id: string
  business_id: string
  name: string
  description: string | null
  image_urls: string[] | null
  price_normal: number
  price_wholesale: number | null
  is_active: boolean
  form_template_ids?: string[] | null
  order_index?: number | null
  created_at: string
  updated_at: string
  category_ids?: string[]
  variants?: Tables<"product_variants">[]
}

export interface FormTemplate {
  id: string
  business_id: string
  name: string
  type: FormType
  slug: string
  is_active: boolean
  delivery_min_hours: number
  delivery_time_by_day?: { [day: string]: DeliveryTimeSlot[] } | null
  delivery_date_type: "date" | "datetime"
  wholesale_min_total_quantity: number | null
  gdrive_folder_id: string | null
  delivery_price: number
  promo_image_urls?: string[] | null
  show_payment_proof: boolean
  default_view_mode?: ViewMode | null
  custom_card_template?: CustomCardTemplate | null
  status: "open" | "busy" | "closed"
  auto_close_by_schedule: boolean
  created_at: string
  updated_at: string
}

export type FormField = Tables<"form_fields">
export type Order = Tables<"orders">
export type OrderItem = Tables<"order_items">
export type NotificationSettings = Tables<"notification_settings">
export type FeatureFlags = Tables<"feature_flags">
export type AdminUser = Tables<"admin_users">

export type CardElementType =
  | "IMAGE"
  | "IMAGE_LINK"
  | "SHAPE"
  | "NAME"
  | "DESC"
  | "PRICE"
  | "BTN_PLUS"
  | "BTN_MINUS"
  | "QUANTITY"
  | "BADGE_AMPLIAR"

export interface CardElement {
  id: string
  type: CardElementType
  x: number
  y: number
  width: number
  height: number
  content?: string
  fontSize?: number
  color?: string
  fontWeight?: string
  fontFamily?: string
  fontStyle?: string
  textDecoration?: string
  textAlign?: string
  bgType?: string
  bgColor?: string
  bgOpacity?: number
  gradientColor1?: string
  gradientOpacity1?: number
  gradientColor2?: string
  gradientOpacity2?: number
  gradientDirection?: string
  borderWidth?: number
  borderColor?: string
  borderRadius?: number
}

export interface CardTheme {
  bgType: string
  bgColor: string
  gradientColor1: string
  gradientOpacity1: number
  gradientColor2: string
  gradientOpacity2: number
  gradientDirection: string
  fontFamily: string
  cardRadius: number
  shadowEnabled: boolean
  shadowX: number
  shadowY: number
  shadowBlur: number
  shadowColor: string
  shadowOpacity: number
  cardBorderWidth: number
  cardBorderColor: string
}

export interface CustomCardTemplate {
  canvas: {
    width: number
    height: number
  }
  theme: CardTheme
  elements: CardElement[]
  customFonts?: string[]
}

export interface DeliveryTimeSlot {
  start: string
  end: string
}

