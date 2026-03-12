// PASO 2 — Tipos TypeScript: CustomCardTemplate, CardElement, ViewMode
// Depende de: supabase/migrations/20260305090000_add_custom_card_template.sql
// Es importado por: components/forms/FormBuilder/index.tsx, components/public-forms/ProductSelectionCustom.tsx

// ============================================
// TIPOS DE BASE DE DATOS
// ============================================

export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export interface Database {
  public: {
    Tables: {
      tenants: {
        Row: Tenant
        Insert: Omit<Tenant, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Tenant, 'id' | 'created_at'>>
      }
      businesses: {
        Row: Business
        Insert: Omit<Business, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Business, 'id' | 'created_at'>>
      }
      products: {
        Row: Product
        Insert: Omit<Product, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Product, 'id' | 'created_at'>>
      }
      form_templates: {
        Row: FormTemplate
        Insert: Omit<FormTemplate, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<FormTemplate, 'id' | 'created_at'>>
      }
      form_fields: {
        Row: FormField
        Insert: Omit<FormField, 'id' | 'created_at'>
        Update: Partial<Omit<FormField, 'id' | 'created_at'>>
      }
      orders: {
        Row: Order
        Insert: Omit<Order, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<Order, 'id' | 'created_at'>>
      }
      order_items: {
        Row: OrderItem
        Insert: Omit<OrderItem, 'id' | 'created_at'>
        Update: Partial<Omit<OrderItem, 'id' | 'created_at'>>
      }
      notification_settings: {
        Row: NotificationSettings
        Insert: Omit<NotificationSettings, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<NotificationSettings, 'id' | 'created_at'>>
      }
      feature_flags: {
        Row: FeatureFlags
        Insert: Omit<FeatureFlags, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<FeatureFlags, 'id' | 'created_at'>>
      }
      admin_users: {
        Row: AdminUser
        Insert: Omit<AdminUser, 'id' | 'created_at'>
        Update: Partial<Omit<AdminUser, 'id' | 'created_at'>>
      }
      product_form_positions: {
        Row: ProductFormPosition
        Insert: Omit<ProductFormPosition, 'id' | 'created_at' | 'updated_at'>
        Update: Partial<Omit<ProductFormPosition, 'id' | 'created_at'>>
      }
    }
  }
}

// ============================================
// ENUMS
// ============================================

export type FormType = 'normal' | 'wholesale'
export type FieldType = 'text' | 'textarea' | 'email' | 'datetime-local' | 'file' | 'select'
export type OrderStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'delivered' | 'completed' | 'cancelled'
export type OrderType = 'normal' | 'wholesale'
export type ViewMode = 'grid' | 'list' | 'custom'

export type AuditAction =
  | 'verify_email'
  | 'send_reset_password'
  | 'send_magic_link'
  | 'change_role'
  | 'change_email'
  | 'suspend_user'
  | 'activate_user'
  | 'soft_delete_user'
  | 'hard_delete_user'
  | 'toggle_feature'
  | 'update_feature_flags'
  | 'mfa_activated'
  | 'mfa_deactivated'

// ============================================
// CUSTOM CARD TEMPLATE
// ============================================

export type CardElementType = 'IMAGE' | 'IMAGE_LINK' | 'SHAPE' | 'NAME' | 'DESC' | 'PRICE' | 'BTN_PLUS' | 'BTN_MINUS' | 'QUANTITY' | 'BADGE_AMPLIAR'

export interface CardElement {
  id: string
  type: CardElementType
  x: number        // posición x en píxeles
  y: number        // posición y en píxeles
  width: number    // ancho en píxeles
  height: number   // alto en píxeles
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

// ============================================
// INTERFACES DE MODELOS
// ============================================

export interface Tenant {
  id: string
  email: string
  name: string
  notification_threshold?: number | null
  status: 'active' | 'suspended' | 'inactive'
  created_at: string
  updated_at: string
}

export interface BusinessImages {
  logo?: string | null
  cover?: string | null
  // extensible: agregar más campos aquí en el futuro
}

export interface Business {
  id: string
  tenant_id: string
  name: string
  description: string | null
  slug: string
  contact_email: string | null
  contact_phone: string | null
  images?: BusinessImages | null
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
  // wholesale_min_quantity and wholesale_min_quantity_specific removed to simplify product model
  is_active: boolean
  // Opcional: lista de IDs de formularios donde este producto debe mostrarse.
  // Si es null o vacío, el producto se mostrará en todos los formularios.
  form_template_ids?: string[] | null
  order_index?: number | null
  // Category IDs this product belongs to (populated by API, not in DB)
  category_ids?: string[]
  created_at: string
  updated_at: string
}

export interface ProductFormPosition {
  id: string
  business_id: string
  product_id: string
  form_template_id: string
  order_index: number | null
  created_at: string
  updated_at: string
}

export interface DeliveryTimeSlot {
  start: string // formato "HH:mm"
  end: string   // formato "HH:mm"
}

export interface FormTemplate {
  id: string
  business_id: string
  name: string
  type: FormType
  slug: string
  is_active: boolean
  delivery_min_hours: number
  // legacy global slots removed; scheduling now per-day
  delivery_time_by_day?: { [day: string]: DeliveryTimeSlot[] } | null
  delivery_date_type: 'date' | 'datetime'
  wholesale_min_total_quantity: number | null
  gdrive_folder_id: string | null
  delivery_price: number
  promo_image_urls?: string[] | null
  show_payment_proof: boolean
  default_view_mode?: ViewMode | null
  custom_card_template?: CustomCardTemplate | null
  status: 'open' | 'busy' | 'closed'
  auto_close_by_schedule: boolean
  created_at: string
  updated_at: string
}

export interface FormField {
  id: string
  form_template_id: string
  section_name: string
  field_type: FieldType
  field_label: string
  field_name: string
  is_required: boolean
  order_index: number
  placeholder: string | null
  validation_rules: Json | null
  is_locked?: boolean
  is_conditional?: boolean
  conditional_parent_field?: string | null
  created_at: string
}

export interface Order {
  id: string
  form_template_id: string
  order_number: string
  delivery_date: string
  delivery_date_type: 'date' | 'datetime'
  total_amount: number
  order_type: OrderType
  form_data: Json
  payment_proof_url: string | null
  status: OrderStatus
  created_at: string
  updated_at: string
}

export interface OrderItem {
  id: string
  order_id: string
  product_id: string | null
  quantity: number
  unit_price: number
  subtotal: number
  snapshot_product_name: string | null
  snapshot_product_price: number | null
  created_at: string
}

export interface NotificationSettings {
  id: string
  tenant_id: string
  telegram_enabled: boolean
  telegram_bot_token: string | null
  // one or more chat IDs separated by commas; spaces are trimmed when sending
  telegram_chat_id: string | null
  google_chat_enabled: boolean
  google_chat_webhook_url: string | null
  email_enabled: boolean
  created_at: string
  updated_at: string
}

export interface FeatureFlags {
  id: string
  tenant_id: string
  feature_email_notifications: boolean
  feature_telegram_notifications: boolean
  feature_google_chat_notifications: boolean
  feature_wholesale_forms: boolean
  feature_custom_form_builder: boolean
  feature_multiple_businesses: boolean
  max_businesses: number
  max_products_per_business: number
  max_forms_per_business: number
  max_orders_per_month: number
  additional_orders?: number
  max_product_images: number
  max_business_images: number
  feature_realtime_enabled?: boolean
  created_at: string
  updated_at: string
}

export interface AdminUser {
  id: string
  user_id: string
  is_super_admin: boolean
  created_at: string
}

export interface SystemSettings {
  id: string
  key: string
  value: any // JSONB
  description: string | null
  updated_at: string
  updated_by: string | null
}

export interface AuditLog {
  id: string
  admin_id: string
  action: AuditAction
  target_user_id: string | null
  resource_type: string | null
  resource_id: string | null
  metadata: Record<string, unknown>
  ip_address: string | null
  created_at: string
}

// ============================================
// TIPOS EXTENDIDOS CON RELACIONES
// ============================================

export interface BusinessWithTenant extends Business {
  tenant: Tenant
}

export interface ProductWithBusiness extends Product {
  business: Business
}

export interface FormTemplateWithBusiness extends FormTemplate {
  business: Business
}

export interface FormTemplateWithFields extends FormTemplate {
  fields: FormField[]
}

export interface OrderWithDetails extends Order {
  form_template: FormTemplate
  order_items: (OrderItem & { product: Product })[]
}

export interface OrderItemWithProduct extends OrderItem {
  product: Product
}

// ============================================
// TIPOS PARA FORMULARIOS
// ============================================

export interface CartItem {
  product_id: string
  product_name: string
  quantity: number
  unit_price: number
  subtotal: number
}

export interface PublicFormData {
  customer_data: Record<string, any>
  cart_items: CartItem[]
  total_amount: number
}
