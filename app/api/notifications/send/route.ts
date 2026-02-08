import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@supabase/supabase-js' // Use direct client for admin access
import { sendAllNotifications } from '@/lib/notifications'
import { format } from 'date-fns'
import { es } from 'date-fns/locale'

export async function POST(request: NextRequest) {
  try {
    const { orderId } = await request.json()

    if (!orderId) {
      return NextResponse.json({ error: 'Order ID requerido' }, { status: 400 })
    }

    // Usar Service Role key para bypass RLS y poder leer el pedido creado por anon
    const supabase = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    )

    // Obtener datos del pedido
    const { data: order, error } = await supabase
      .from('orders')
      .select(`
        *,
        business:businesses(*),
        items:order_items(
          *,
          product:products(name)
        )
      `)
      .eq('id', orderId)
      .single()

    if (error || !order) {
      console.error('Error fetching order:', error)
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 })
    }

    // Preparar datos para notificaciones
    const customerName = order.customer_data?.nombre_completo || 
                        order.customer_data?.nombre || 
                        order.customer_data?.name ||
                        'Cliente'

    const deliveryDate = format(new Date(order.delivery_date), "d 'de' MMMM, yyyy HH:mm", { locale: es })

    const notificationData = {
      businessId: order.business_id,
      orderNumber: order.order_number,
      customerName,
      totalAmount: order.total_amount,
      deliveryDate: `${deliveryDate} (${order.delivery_time_slot})`,
      products: order.items.map((item: any) => ({
        name: item.product.name,
        quantity: item.quantity,
      })),
    }

    // Enviar notificaciones
    const results = await sendAllNotifications(notificationData)

    return NextResponse.json({
      success: true,
      orderNumber: order.order_number, // Return order number to client
      results,
    })
  } catch (error) {
    console.error('Error en notificaciones:', error)
    return NextResponse.json(
      { error: 'Error al enviar notificaciones' },
      { status: 500 }
    )
  }
}
