import nodemailer from 'nodemailer';
import type { SmtpConfig, EmailTemplate, SmtpTestResult } from '@/types/smtp';

/**
 * Crear transporter de Nodemailer desde config SMTP
 */
export function createTransporter(config: SmtpConfig) {
  return nodemailer.createTransport({
    host: config.smtp_host,
    port: config.smtp_port,
    secure: config.smtp_secure, // true para 465, false para otros puertos
    auth: {
      user: config.smtp_user,
      pass: config.smtp_password, // Debe estar desencriptado antes de llegar aquí
    },
    // Opciones adicionales
    connectionTimeout: 10000, // 10 segundos
    greetingTimeout: 10000,
  });
}

/**
 * Enviar email usando configuración SMTP
 */
export async function sendEmail(
  config: SmtpConfig,
  emailData: EmailTemplate
): Promise<{ success: boolean; messageId?: string; error?: string }> {
  try {
    const transporter = createTransporter(config);

    const mailOptions = {
      from: config.smtp_from_name 
        ? `"${config.smtp_from_name}" <${config.smtp_from_email}>`
        : config.smtp_from_email,
      to: emailData.to,
      subject: emailData.subject,
      html: emailData.html,
      text: emailData.text || stripHtml(emailData.html),
      attachments: emailData.attachments || [],
    };

    const info = await transporter.sendMail(mailOptions);

    console.log('Email enviado:', info.messageId);

    return {
      success: true,
      messageId: info.messageId,
    };

  } catch (error) {
    console.error('Error enviando email:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Error desconocido',
    };
  }
}

/**
 * Probar configuración SMTP
 */
export async function testSmtpConnection(
  config: SmtpConfig
): Promise<SmtpTestResult> {
  try {
    const transporter = createTransporter(config);
    
    // Verificar conexión
    await transporter.verify();

    // Enviar email de prueba a sí mismo
    const testEmail: EmailTemplate = {
      to: config.smtp_from_email,
      subject: 'Prueba de Configuración SMTP',
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
          <h2 style="color: #4CAF50;">✅ Configuración SMTP Exitosa</h2>
          <p>Esta es una prueba de tu configuración SMTP.</p>
          <p>Si recibiste este email, tu configuración está funcionando correctamente.</p>
          <hr style="border: none; border-top: 1px solid #ddd; margin: 20px 0;">
          <p style="font-size: 12px; color: #666;">
            Servidor: ${config.smtp_host}:${config.smtp_port}<br>
            Usuario: ${config.smtp_user}<br>
            Seguridad: ${config.smtp_secure ? 'SSL' : 'TLS'}
          </p>
        </div>
      `,
    };

    const result = await sendEmail(config, testEmail);

    if (result.success) {
      return {
        success: true,
        message: 'Configuración SMTP verificada exitosamente. Se envió un email de prueba.',
      };
    } else {
      return {
        success: false,
        message: 'La conexión SMTP funciona pero hubo un error al enviar el email de prueba',
        error: result.error,
      };
    }

  } catch (error) {
    console.error('Error probando SMTP:', error);
    
    let errorMessage = 'Error desconocido';
    if (error instanceof Error) {
      errorMessage = error.message;
    }

    return {
      success: false,
      message: 'Error al conectar con el servidor SMTP',
      error: errorMessage,
    };
  }
}

/**
 * Remover HTML tags para versión texto
 */
function stripHtml(html: string): string {
  return html
    .replace(/<style[^>]*>.*<\/style>/gm, '')
    .replace(/<script[^>]*>.*<\/script>/gm, '')
    .replace(/<[^>]+>/gm, '')
    .replace(/\s+/g, ' ')
    .trim();
}
