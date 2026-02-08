import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { uploadToGoogleDrive, getFileUrl } from '@/lib/google-drive'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const orderId = formData.get('orderId') as string

    if (!file || !orderId) {
      return NextResponse.json(
        { error: 'Archivo y orderId requeridos' },
        { status: 400 }
      )
    }

    const supabase = await createClient()

    // Obtener datos del pedido y formulario
    const { data: order } = await supabase
      .from('orders')
      .select(`
        *,
        form_template:form_templates(
          gdrive_folder_id,
          business:businesses(name)
        )
      `)
      .eq('id', orderId)
      .single()

    if (!order) {
      return NextResponse.json({ error: 'Pedido no encontrado' }, { status: 404 })
    }

    const folderId = order.form_template.gdrive_folder_id
    if (!folderId) {
      return NextResponse.json(
        { error: 'Carpeta de Google Drive no configurada' },
        { status: 400 }
      )
    }

    // Generar nombre de archivo
    const fileExt = file.name.split('.').pop()
    const fileName = `${order.order_number}_comprobante.${fileExt}`

    // Subir a Google Drive
    const result = await uploadToGoogleDrive(file, folderId, fileName)

    if (!result.success) {
      return NextResponse.json({ error: result.error }, { status: 500 })
    }

    // Actualizar pedido con URL de Google Drive
    const gdriveUrl = result.fileId ? getFileUrl(result.fileId) : null
    if (gdriveUrl) {
      await supabase
        .from('orders')
        .update({ gdrive_file_url: gdriveUrl })
        .eq('id', orderId)
    }

    return NextResponse.json({
      success: true,
      fileId: result.fileId,
      url: gdriveUrl,
    })
  } catch (error) {
    console.error('Error en API de Google Drive:', error)
    return NextResponse.json(
      { error: 'Error al subir archivo' },
      { status: 500 }
    )
  }
}
