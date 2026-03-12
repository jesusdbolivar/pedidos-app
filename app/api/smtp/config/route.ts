import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

// Función simple de encriptación (en producción usa una librería como crypto-js)
function encryptPassword(password: string): string {
  // IMPORTANTE: En producción, usar encriptación real
  // Por ahora, solo encoding base64 (NO ES SEGURO PARA PRODUCCIÓN)
  return Buffer.from(password).toString('base64');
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
    
    // Verificar autenticación
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'No autenticado' }, { status: 401 });
    }

    // Verificar que el negocio pertenece al usuario
    const { data: business } = await supabase
      .from('businesses')
      .select('id')
      .eq('id', business_id)
      .eq('tenant_id', user.id)
      .single();

    if (!business) {
      return NextResponse.json({ error: 'Negocio no encontrado' }, { status: 404 });
    }

    // Encriptar contraseña
    const encryptedPassword = encryptPassword(smtp_password);

    // Insertar configuración
    const { data, error } = await supabase
      .from('smtp_configs')
      .insert({
        business_id,
        smtp_host,
        smtp_port,
        smtp_secure,
        smtp_user,
        smtp_password: encryptedPassword,
        smtp_from_email,
        smtp_from_name: smtp_from_name || null,
        is_active: true,
        is_verified: false,
      })
      .select()
      .single();

    if (error) {
      console.error('Error guardando SMTP config:', error);
      return NextResponse.json({ error: 'Error al guardar configuración' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      config: data 
    });

  } catch (_error) {
    console.error('Error en POST /api/smtp/config:', _error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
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

    // Obtener config actual
    const { data: currentConfig } = await supabase
      .from('smtp_configs')
      .select('smtp_password')
      .eq('business_id', business_id)
      .single();

    // Actualizar solo si hay nueva contraseña, sino mantener la actual
    const passwordToSave = smtp_password 
      ? encryptPassword(smtp_password)
      : currentConfig?.smtp_password;

    const { data, error } = await supabase
      .from('smtp_configs')
      .update({
        smtp_host,
        smtp_port,
        smtp_secure,
        smtp_user,
        smtp_password: passwordToSave,
        smtp_from_email,
        smtp_from_name: smtp_from_name || null,
        is_verified: false, // Resetear verificación al cambiar config
      })
      .eq('business_id', business_id)
      .select()
      .single();

    if (error) {
      console.error('Error actualizando SMTP config:', error);
      return NextResponse.json({ error: 'Error al actualizar configuración' }, { status: 500 });
    }

    return NextResponse.json({ 
      success: true, 
      config: data 
    });

  } catch (_error) {
    console.error('Error en PUT /api/smtp/config:', _error);
    return NextResponse.json({ error: 'Error interno del servidor' }, { status: 500 });
  }
}
