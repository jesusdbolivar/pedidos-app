'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useForm, type Resolver } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { object as zObject, string as zString, number as zNumber, boolean as zBoolean, preprocess as zPreprocess, type infer as zInfer } from 'zod';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { 
  Mail, 
  Server, 
  Lock, 
  CheckCircle2, 
  AlertCircle,
  Loader2,
  TestTube
} from 'lucide-react';
import { toast } from 'sonner';
import type { SmtpConfig } from '@/types/smtp';
import { formatFechaColombia } from '@/lib/fecha';

export default function SmtpConfigForm({
  businessId,
  businessName,
  existingConfig
}: {
  businessId: string;
  businessName: string;
  existingConfig?: SmtpConfig | null;
}) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  // Schema dinámico: contraseña opcional si hay config existente
  const smtpSchema = zObject({
    smtp_host: zString().min(1, 'El host es requerido'),
    smtp_port: zPreprocess((val) => (typeof val === 'string' && val !== '' ? Number(val) : val), zNumber().int().min(1).max(65535, 'Puerto inválido')),
    smtp_secure: zBoolean(),
    smtp_user: zString().min(1, 'El usuario es requerido'),
    smtp_password: existingConfig 
      ? zString().optional() // Opcional al editar
      : zString().min(1, 'La contraseña es requerida'), // Requerido al crear
    smtp_from_email: zString().email('Email inválido'),
    smtp_from_name: zString().optional(),
  });

  type SmtpFormData = zInfer<typeof smtpSchema>;

  const form = useForm<SmtpFormData>({
    resolver: zodResolver(smtpSchema) as unknown as Resolver<SmtpFormData>,
    defaultValues: existingConfig ? {
      smtp_host: existingConfig.smtp_host,
      smtp_port: existingConfig.smtp_port,
      smtp_secure: existingConfig.smtp_secure,
      smtp_user: existingConfig.smtp_user,
      smtp_password: '', // No mostrar contraseña por seguridad
      smtp_from_email: existingConfig.smtp_from_email,
      smtp_from_name: existingConfig.smtp_from_name || '',
    } : {
      smtp_host: '',
      smtp_port: 587,
      smtp_secure: false,
      smtp_user: '',
      smtp_password: '',
      smtp_from_email: '',
      smtp_from_name: businessName,
    }
  });

  async function onSubmit(data: SmtpFormData) {
    setIsLoading(true);

    try {
      const response = await fetch('/api/smtp/config', {
        method: existingConfig ? 'PUT' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: businessId,
          ...data
        })
      });

      if (!response.ok) {
        const error = await response.json();
        throw new Error(error.error || 'Error al guardar configuración');
      }

      toast.success('Configuración SMTP guardada correctamente');
      router.refresh();

    } catch (_error) {
      console.error('Error:', _error);
      toast.error(_error instanceof Error ? _error.message : 'Error al guardar');
    } finally {
      setIsLoading(false);
    }
  }

  async function testConfiguration() {
    setIsTesting(true);

    try {
      // Validar formulario primero
      const isValid = await form.trigger();
      if (!isValid) {
        toast.error('Por favor completa todos los campos correctamente');
        return;
      }

      const values = form.getValues();

      const response = await fetch('/api/smtp/test', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          business_id: businessId,
          ...values
        })
      });

      const result = await response.json();

      if (result.success) {
        toast.success(result.message);
        // Refrescar para mostrar el estado actualizado
        router.refresh();
      } else {
        toast.error(result.message, {
          description: result.error
        });
      }

    } catch (_error) {
      console.error('Error:', _error);
      toast.error('Error al probar configuración');
    } finally {
      setIsTesting(false);
    }
  }

  return (
    <div className="space-y-6">
      
      {/* Información de estado */}
      {existingConfig && (
        <Alert className={existingConfig.is_verified ? 'border-green-500 bg-green-50' : 'border-yellow-500 bg-yellow-50'}>
          {existingConfig.is_verified ? (
            <CheckCircle2 className="h-4 w-4 text-green-600" />
          ) : (
            <AlertCircle className="h-4 w-4 text-yellow-600" />
          )}
          <AlertDescription className="ml-2">
            {existingConfig.is_verified ? (
              <span className="text-green-700 font-semibold">
                ✅ Configuración verificada y funcionando
              </span>
            ) : (
              <span className="text-yellow-700 font-semibold">
                ⚠️ Configuración guardada pero no verificada. Prueba la conexión.
              </span>
            )}
            {existingConfig.last_test_at && (
              <span className="block text-sm mt-1" suppressHydrationWarning>
                Última prueba: {formatFechaColombia(existingConfig.last_test_at)}
              </span>
            )}
          </AlertDescription>
        </Alert>
      )}

      {/* Guía de configuración */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Guía Rápida
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div>
            <h4 className="font-semibold text-sm mb-2">📧 Gmail</h4>
            <div className="text-sm text-muted-foreground space-y-1 pl-4">
              <p>• Host: <code className="bg-gray-100 px-2 py-1 rounded">smtp.gmail.com</code></p>
              <p>• Puerto: <code className="bg-gray-100 px-2 py-1 rounded">587</code> (TLS)</p>
              <p>• Usa una <strong>contraseña de aplicación</strong>, no tu contraseña normal</p>
              <p>• <a href="https://support.google.com/accounts/answer/185833" target="_blank" className="text-blue-600 hover:underline">Cómo generar contraseña de aplicación →</a></p>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-sm mb-2">📮 Outlook/Hotmail</h4>
            <div className="text-sm text-muted-foreground space-y-1 pl-4">
              <p>• Host: <code className="bg-gray-100 px-2 py-1 rounded">smtp-mail.outlook.com</code></p>
              <p>• Puerto: <code className="bg-gray-100 px-2 py-1 rounded">587</code> (TLS)</p>
            </div>
          </div>

          <div>
            <h4 className="font-semibold text-sm mb-2">🚀 Otros proveedores</h4>
            <div className="text-sm text-muted-foreground pl-4">
              <p>Consulta la documentación de tu proveedor de email para obtener los datos SMTP.</p>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Formulario */}
      <Card>
        <CardHeader>
          <CardTitle>Configuración del Servidor SMTP</CardTitle>
          <CardDescription>
            Configura los datos de tu servidor de correo
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
            
            {/* Servidor y Puerto */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 space-y-2">
                <Label htmlFor="smtp_host">
                  <Server className="h-4 w-4 inline mr-2" />
                  Servidor SMTP
                </Label>
                <Input
                  id="smtp_host"
                  placeholder="smtp.gmail.com"
                  {...form.register('smtp_host')}
                />
                {form.formState.errors.smtp_host && (
                  <p className="text-sm text-red-600">
                    {form.formState.errors.smtp_host.message}
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <Label htmlFor="smtp_port">Puerto</Label>
                <Input
                  id="smtp_port"
                  type="number"
                  placeholder="587"
                  {...form.register('smtp_port')}
                />
                {form.formState.errors.smtp_port && (
                  <p className="text-sm text-red-600">
                    {form.formState.errors.smtp_port.message}
                  </p>
                )}
              </div>
            </div>

            {/* SSL/TLS */}
            <div className="flex items-center justify-between p-4 border rounded-lg">
              <div className="space-y-0.5">
                <Label htmlFor="smtp_secure" className="text-base">
                  <Lock className="h-4 w-4 inline mr-2" />
                  Usar SSL (Puerto 465)
                </Label>
                <p className="text-sm text-muted-foreground">
                  Desactiva esto si usas TLS (Puerto 587)
                </p>
              </div>
              <Switch
                id="smtp_secure"
                checked={form.watch('smtp_secure')}
                onCheckedChange={(checked) => form.setValue('smtp_secure', checked)}
              />
            </div>

            {/* Usuario */}
            <div className="space-y-2">
              <Label htmlFor="smtp_user">Usuario / Email</Label>
              <Input
                id="smtp_user"
                type="email"
                placeholder="tu-email@gmail.com"
                {...form.register('smtp_user')}
              />
              {form.formState.errors.smtp_user && (
                <p className="text-sm text-red-600">
                  {form.formState.errors.smtp_user.message}
                </p>
              )}
            </div>

            {/* Contraseña */}
            <div className="space-y-2">
              <Label htmlFor="smtp_password">
                Contraseña {existingConfig && '(dejar vacío para mantener la actual)'}
              </Label>
              <div className="relative">
                <Input
                  id="smtp_password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder={existingConfig ? '••••••••' : 'Contraseña o token de aplicación'}
                  {...form.register('smtp_password')}
                />
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="absolute right-2 top-1/2 -translate-y-1/2"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? '🙈' : '👁️'}
                </Button>
              </div>
              {form.formState.errors.smtp_password && (
                <p className="text-sm text-red-600">
                  {form.formState.errors.smtp_password.message}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                ⚠️ Para Gmail, usa una <strong>contraseña de aplicación</strong>, no tu contraseña normal
              </p>
            </div>

            {/* Email remitente */}
            <div className="space-y-2">
              <Label htmlFor="smtp_from_email">Email Remitente</Label>
              <Input
                id="smtp_from_email"
                type="email"
                placeholder="noreply@tudominio.com"
                {...form.register('smtp_from_email')}
              />
              {form.formState.errors.smtp_from_email && (
                <p className="text-sm text-red-600">
                  {form.formState.errors.smtp_from_email.message}
                </p>
              )}
              <p className="text-xs text-muted-foreground">
                Este será el email que verán tus clientes como remitente
              </p>
            </div>

            {/* Nombre remitente */}
            <div className="space-y-2">
              <Label htmlFor="smtp_from_name">Nombre Remitente (opcional)</Label>
              <Input
                id="smtp_from_name"
                placeholder={businessName}
                {...form.register('smtp_from_name')}
              />
              <p className="text-xs text-muted-foreground">
                Ej: &quot;{businessName}&quot; - Aparecerá como &quot;{businessName} &lt;email@dominio.com&gt;&quot;
              </p>
            </div>

            {/* Botones */}
            <div className="flex gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={testConfiguration}
                disabled={isTesting || isLoading}
              >
                {isTesting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Probando...
                  </>
                ) : (
                  <>
                    <TestTube className="h-4 w-4 mr-2" />
                    Probar Conexión
                  </>
                )}
              </Button>

              <Button
                type="submit"
                disabled={isLoading || isTesting}
                className="flex-1"
              >
                {isLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Guardando...
                  </>
                ) : (
                  <>
                    Guardar Configuración
                  </>
                )}
              </Button>
            </div>

          </form>
        </CardContent>
      </Card>

    </div>
  );
}
