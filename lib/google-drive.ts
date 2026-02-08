import { google } from 'googleapis'

export async function uploadToGoogleDrive(
  file: File,
  folderId: string,
  fileName: string
): Promise<{ success: boolean; fileId?: string; error?: string }> {
  try {
    // Verificar que las credenciales estén configuradas
    const credentials = process.env.GOOGLE_SERVICE_ACCOUNT_CREDENTIALS
    if (!credentials) {
      return { success: false, error: 'Credenciales de Google Drive no configuradas' }
    }

    // Parsear credenciales
    const auth = new google.auth.GoogleAuth({
      credentials: JSON.parse(credentials),
      scopes: ['https://www.googleapis.com/auth/drive.file'],
    })

    const drive = google.drive({ version: 'v3', auth })

    // Convertir File a Buffer
    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Subir archivo
    const response = await drive.files.create({
      requestBody: {
        name: fileName,
        parents: [folderId],
      },
      media: {
        mimeType: file.type,
        body: buffer,
      },
      fields: 'id',
    })

    return { success: true, fileId: response.data.id || undefined }
  } catch (error) {
    console.error('Error subiendo a Google Drive:', error)
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error desconocido',
    }
  }
}

export async function getFileUrl(fileId: string): Promise<string> {
  return `https://drive.google.com/file/d/${fileId}/view`
}
