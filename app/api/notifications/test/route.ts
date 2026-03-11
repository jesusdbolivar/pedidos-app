import { NextRequest, NextResponse } from 'next/server'
import { sendTelegramNotification, sendGoogleChatNotification, sendEmailNotification, sendWebPushNotification } from '@/lib/notifications'

export async function POST(request: NextRequest) {
  try {
    const { type, businessId } = await request.json()

    if (!type || !businessId) {
      return NextResponse.json({ error: 'Parámetros requeridos' }, { status: 400 })
    }

    // Datos de prueba
    const testData = {
      businessId,
      orderNumber: 'TEST-001',
      customerName: 'María González',
      totalAmount: 85000,
      deliveryDate: new Date().toLocaleDateString('es', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }) + ' a las 3:00 PM',
      products: [
        { name: 'Producto Premium', quantity: 3 },
        { name: 'Producto Estándar', quantity: 5 },
        { name: 'Producto Especial', quantity: 2 },
      ],
      contact: {
        nombre: 'María González',
        whatsapp: '+57 300 123 4567',
        direccion: 'Calle 123 #45-67, Apto 302, Bogotá',
        requiere_domicilio: true,
      },
      costs: {
        subtotal: 80000,
        delivery_cost: 5000,
        total: 85000,
      },
      paymentMethod: 'Transferencia bancaria',
      observaciones: 'Por favor tocar el timbre al llegar',
      paymentProofUrl: null,
    }

    let result
    if (type === 'telegram') {
      result = await sendTelegramNotification(testData)
    } else if (type === 'gchat') {
      result = await sendGoogleChatNotification(testData)
    } else if (type === 'email') {
      result = await sendEmailNotification(testData)
    } else if (type === 'push') {
      result = await sendWebPushNotification(testData)
    } else {
      return NextResponse.json({ error: 'Tipo de notificación inválido' }, { status: 400 })
    }

    return NextResponse.json(result)
  } catch (_error) {
    console.error('Error sending test notification:', _error)
    return NextResponse.json(
      { success: false, error: 'Error al enviar notificación' },
      { status: 500 }
    )
  }
}
