import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import SmtpConfigForm from '@/components/smtp/SmtpConfigForm';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default async function SmtpSettingsPage({ 
  params 
}: { 
  params: Promise<{ businessId: string }> 
}) {
  const { businessId } = await params;
  const supabase = await createClient();
  
  // Verificar autenticación
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  // Obtener negocio
  const { data: business } = await supabase
    .from('businesses')
    .select('*')
    .eq('id', businessId)
    .single();

  if (!business) redirect('/dashboard/businesses');

  // Verificar feature flag
  const { data: featureFlags } = await supabase
    .from('feature_flags')
    .select('feature_custom_smtp')
    .eq('tenant_id', user.id)
    .single();

  if (!featureFlags?.feature_custom_smtp) {
    return (
      <div className="container mx-auto py-8">
        <Card>
          <CardHeader>
            <CardTitle>Funcionalidad no disponible</CardTitle>
            <CardDescription>
              La configuración SMTP personalizada no está habilitada en tu plan.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  // Obtener configuración SMTP existente
  const { data: smtpConfig } = await supabase
    .from('smtp_configs')
    .select('*')
    .eq('business_id', businessId)
    .single();

  return (
    <div className="container mx-auto py-8 max-w-4xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Configuración de Email</h1>
        <p className="text-muted-foreground mt-2">
          Configura tu servidor SMTP para enviar emails automáticos a tus clientes
        </p>
      </div>

      <SmtpConfigForm 
        businessId={businessId}
        businessName={business.name}
        existingConfig={smtpConfig}
      />
    </div>
  );
}
