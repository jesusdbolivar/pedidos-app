import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { testSmtpConnection } from '@/lib/email/smtp-service';
import type { SmtpConfig } from '@/types/smtp';

function decryptPassword(encrypted: string): string {
  return Buffer.from(encrypted, 'base64').toString('utf-8');
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const {
      business_id,
      smtp_host,
      smtp_port,
      smtp_secure,
      smtp_user,
      smtp_password,
      smtp_from_email,
      smtp_from_name,
    } = body;

    const supabase = await createClient();
    
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    // Si no viene contraseña, obtener la guardada en BD
    let passwordToUse = smtp_password;
    if (!passwordToUse) {
      const { data: existingConfig } = await supabase
        .from('smtp_configs')
        .select('smtp_password')
        .eq('business_id', business_id)
        .single();

      if (existingConfig?.smtp_password) {
        passwordToUse = decryptPassword(existingConfig.smtp_password);
      } else {
        return NextResponse.json({
          success: false,
          message: 'No hay contraseña guardada',
          error: 'Debes proporcionar una contraseña'
        }, { status: 400 });
      }
    }

    // Crear objeto de config temporal para prueba
    const testConfig: SmtpConfig = {
      id: 'test',
      business_id,
      smtp_host,
      smtp_port,
      smtp_secure,
      smtp_user,
      smtp_password: passwordToUse, // Contraseña desencriptada
      smtp_from_email,
      smtp_from_name,
      is_active: true,
      is_verified: false,
      last_test_at: null,
      last_error: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    // Probar conexión
    const result = await testSmtpConnection(testConfig);

    // Si fue exitoso, actualizar BD
    if (result.success) {
      await supabase
        .from('smtp_configs')
        .update({
          is_verified: true,
          last_test_at: new Date().toISOString(),
          last_error: null,
        })
        .eq('business_id', business_id);
    } else {
      await supabase
        .from('smtp_configs')
        .update({
          is_verified: false,
          last_test_at: new Date().toISOString(),
          last_error: result.error || 'Error desconocido',
        })
        .eq('business_id', business_id);
    }

    return NextResponse.json(result);

  } catch (_error) {
    console.error('Error en POST /api/smtp/test:', _error);
    return NextResponse.json({
      success: false,
      message: 'Error al probar configuración',
      error: _error instanceof Error ? _error.message : 'Error desconocido'
    }, { status: 500 });
  }
}
