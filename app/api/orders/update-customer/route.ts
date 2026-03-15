// PASO 6 — API para actualizar datos del cliente en pedido
// Depende de: lib/supabase/server.ts, lib/supabase/admin.ts, lib/auth-server.ts
// Es importado por: components/orders/order-details-dialog.tsx

import { NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/admin'
import { getCurrentUser, isAdmin } from '@/lib/auth-server'

type FulfillmentType = 'delivery' | 'pickup' | 'takeaway' | 'dine_in'

type CustomerDataPayload = {
  nombre?: string
  name?: string
  whatsapp?: string
  phone?: string
  contact_direccion?: string
  direccion?: string
  contact_requiere_domicilio?: 'Si' | 'No'
  fulfillment_type?: FulfillmentType
  delivery_date?: string
  delivery_time_slot?: string
  forma_de_pago?: string
  payment_method?: string
  contact_enviar_correo?: 'Si' | 'No'
  contact_email?: string
  observaciones?: string
  [key: string]: unknown
}

export async function POST(req: Request) {
  try {
    const body = await req.json()
    const { orderId, customerData } = body as { orderId: string; customerData: CustomerDataPayload }

    if (!orderId || !customerData || typeof customerData !== 'object') {
      return NextResponse.json({ error: 'orderId y customerData son requeridos' }, { status: 400 })
    }

    const supabase = await createClient()

    const { data: order, error: fetchError } = await supabase
      .from('orders')
      .select('id, delivery_date_type, form_data, form_template_id, form_template:form_templates(id, business:businesses(tenant_id))')
      .eq('id', orderId)
      .single()

    if (fetchError || !order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 })
    }

    let business: any = null
    try {
      const formTemplate = (order as any).form_template
      if (Array.isArray(formTemplate)) {
        const ft = formTemplate[0]
        if (ft?.business && Array.isArray(ft.business)) business = ft.business[0]
        else if (ft?.business) business = ft.business
      } else if (formTemplate) {
        if (formTemplate.business && Array.isArray(formTemplate.business)) business = formTemplate.business[0]
        else business = formTemplate.business ?? null
      }
    } catch {
      business = null
    }

    if (!business && (order as any).form_template_id) {
      const { data: ft } = await supabase
        .from('form_templates')
        .select('business:businesses(tenant_id)')
        .eq('id', (order as any).form_template_id)
        .single()

      if (ft?.business && Array.isArray(ft.business)) {
        business = ft.business[0]
      }
    }

    const { user, tenant } = await getCurrentUser()
    if (!tenant || !user) {
      return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
    }

    const superAdmin = await isAdmin(user.id)
    if (!business || (!superAdmin && tenant.id !== business.tenant_id)) {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 })
    }

    const currentFormData = ((order as any).form_data || {}) as Record<string, any>
    const currentCustomerData = (currentFormData.customer_data || {}) as Record<string, any>

    const mergedCustomerData = {
      ...currentCustomerData,
      ...customerData,
    }

    const normalizedName = String(mergedCustomerData.nombre || mergedCustomerData.name || '').trim()
    if (!normalizedName) {
      return NextResponse.json({ error: 'El nombre del cliente es obligatorio' }, { status: 400 })
    }

    const normalizedPhone = String(mergedCustomerData.whatsapp || mergedCustomerData.phone || '')
    const normalizedFulfillment = String(mergedCustomerData.fulfillment_type || currentFormData.fulfillment_type || 'takeaway') as FulfillmentType
    const normalizedAddress = normalizedFulfillment === 'delivery'
      ? String(mergedCustomerData.contact_direccion || mergedCustomerData.direccion || '')
      : ''
    const normalizedDeliveryDate = String(mergedCustomerData.delivery_date || currentFormData.delivery_date || '')
    const normalizedDeliverySlot = String(mergedCustomerData.delivery_time_slot || currentFormData.delivery_time_slot || '')
    const normalizedPaymentMethod = String(mergedCustomerData.forma_de_pago || mergedCustomerData.payment_method || '')
    const normalizedEmailOptIn = String(mergedCustomerData.contact_enviar_correo || 'No') === 'Si' ? 'Si' : 'No'
    const normalizedEmail = normalizedEmailOptIn === 'Si' ? String(mergedCustomerData.contact_email || '') : ''
    const normalizedNotes = String(mergedCustomerData.observaciones || currentFormData.observaciones || '')

    const updatedCustomerData = {
      ...mergedCustomerData,
      nombre: normalizedName,
      name: normalizedName,
      whatsapp: normalizedPhone,
      phone: normalizedPhone,
      contact_direccion: normalizedAddress,
      direccion: normalizedAddress,
      fulfillment_type: normalizedFulfillment,
      contact_requiere_domicilio: normalizedFulfillment === 'delivery' ? 'Si' : 'No',
      delivery_date: normalizedDeliveryDate,
      delivery_time_slot: normalizedDeliverySlot,
      forma_de_pago: normalizedPaymentMethod,
      payment_method: normalizedPaymentMethod,
      contact_enviar_correo: normalizedEmailOptIn,
      contact_email: normalizedEmail,
      observaciones: normalizedNotes,
    }

    const updatedFormData = {
      ...currentFormData,
      nombre: normalizedName,
      whatsapp: normalizedPhone,
      direccion: normalizedAddress,
      fulfillment_type: normalizedFulfillment,
      delivery_date: normalizedDeliveryDate,
      delivery_time_slot: normalizedDeliverySlot,
      forma_de_pago: normalizedPaymentMethod,
      payment_method: normalizedPaymentMethod,
      observaciones: normalizedNotes,
      customer_data: updatedCustomerData,
      contact_requiere_domicilio: normalizedFulfillment === 'delivery' ? 'Si' : 'No',
      contact: {
        ...(currentFormData.contact || {}),
        nombre: normalizedName,
        whatsapp: normalizedPhone,
        direccion: normalizedAddress,
        requiere_domicilio: normalizedFulfillment === 'delivery',
        fulfillment_type: normalizedFulfillment,
        delivery_date: normalizedDeliveryDate,
        delivery_time_slot: normalizedDeliverySlot,
      },
    }

    const adminDb = createServiceClient()
    const { error: updateError } = await adminDb
      .from('orders')
      .update({
        form_data: updatedFormData,
        fulfillment_type: normalizedFulfillment,
        delivery_date: normalizedDeliveryDate || (order as any).delivery_date,
      })
      .eq('id', orderId)

    if (updateError) {
      return NextResponse.json({ error: 'Error al actualizar cliente: ' + updateError.message }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Error' }, { status: 500 })
  }
}
