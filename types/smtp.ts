export interface SmtpConfig {
  id: string;
  business_id: string;
  
  smtp_host: string;
  smtp_port: number;
  smtp_secure: boolean;
  smtp_user: string;
  smtp_password: string; // Encriptado en BD
  smtp_from_email: string;
  smtp_from_name: string | null;
  
  is_active: boolean;
  is_verified: boolean;
  last_test_at: string | null;
  last_error: string | null;
  
  created_at: string;
  updated_at: string;
}

export interface SmtpTestResult {
  success: boolean;
  message: string;
  error?: string;
}

export interface EmailTemplate {
  to: string;
  subject: string;
  html: string;
  text?: string;
  attachments?: Array<{
    filename: string;
    path?: string;
    content?: Buffer;
  }>;
}

export interface OrderEmailData {
  order: {
    order_number: string;
    total_amount: number;
    delivery_date: string;
    delivery_date_type: 'date' | 'datetime';
  };
  customer: {
    nombre: string;
    whatsapp: string;
    direccion: string;
    email: string;
  };
  products: Array<{
    name: string;
    quantity: number;
    unit_price: number;
    subtotal: number;
  }>;
  costs: {
    subtotal: number;
    delivery_cost: number;
    total: number;
  };
  payment_proof_url?: string;
  observaciones?: string;
  paymentMethod?: string;
  business: {
    name: string;
    contact_email?: string;
    contact_phone?: string;
  };
}
