import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { FileText } from 'lucide-react'

export const metadata = {
  title: 'Política de Tratamiento de Datos Personales | Oasis',
  description: 'Política de Tratamiento de Datos Personales de Oasis',
}

export default function PoliticaPrivacidadPage() {
  return (
    <div className="font-poppins min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto">
        <Card className="shadow-lg border-t-4 border-t-primary">
          <CardHeader className="text-center pb-8 border-b">
            <div className="mx-auto bg-primary/10 w-16 h-16 flex items-center justify-center rounded-full mb-4">
              <FileText className="h-8 w-8 text-primary" />
            </div>
            <CardTitle className="text-3xl font-bold text-slate-800">
              Política de Tratamiento de Datos Personales
            </CardTitle>
            <p className="text-slate-500 mt-2">
              <strong>Última actualización:</strong> 02/06/2026
            </p>
          </CardHeader>
          <CardContent className="prose prose-slate max-w-none pt-8 space-y-8">
            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">1. Responsable del tratamiento de los datos</h2>
              <p>Esta Política de Tratamiento de Datos Personales regula la recolección, almacenamiento, uso, circulación y supresión de los datos personales suministrados por los usuarios de la plataforma de pedidos <strong>Oasis</strong>.</p>
              <ul className="bg-slate-50 p-4 rounded-lg list-none pl-0">
                <li><strong>Responsable del tratamiento:</strong> Jesus Bolivar</li>
                <li><strong>NIT o identificación:</strong> 1193083109</li>
                <li><strong>Correo electrónico:</strong> negocioselboli@gmail.com</li>
                <li><strong>Ciudad:</strong> Valledupar, Colombia</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">2. Datos que recopilamos</h2>
              <p>A través de la plataforma podemos recopilar la siguiente información:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Nombre y apellidos.</li>
                <li>Número de teléfono (WhatsApp).</li>
                <li>Dirección de entrega.</li>
                <li>Correo electrónico (opcional).</li>
                <li>Información relacionada con los pedidos realizados.</li>
                <li>Comentarios o instrucciones proporcionadas por el cliente para la entrega.</li>
                <li>Información técnica básica necesaria para el funcionamiento del servicio, como dirección IP, navegador utilizado, fecha y hora de acceso.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">3. Finalidades del tratamiento</h2>
              <p>Los datos personales serán utilizados para:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Procesar y gestionar pedidos realizados por los usuarios.</li>
                <li>Coordinar entregas y comunicaciones relacionadas con los pedidos.</li>
                <li>Brindar soporte al cliente.</li>
                <li>Resolver solicitudes, peticiones, quejas o reclamos.</li>
                <li>Mantener registros históricos de pedidos.</li>
                <li>Mejorar la calidad del servicio y la experiencia del usuario.</li>
                <li>Cumplir obligaciones legales y regulatorias.</li>
                <li>Prevenir fraudes o usos indebidos de la plataforma.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">4. Autorización del titular</h2>
              <p>Al enviar un pedido o proporcionar sus datos personales mediante la plataforma, el usuario autoriza de manera libre, previa, expresa e informada el tratamiento de sus datos personales conforme a la presente política.</p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">5. Derechos del titular</h2>
              <p>El titular de los datos personales tiene derecho a:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Conocer, actualizar y rectificar sus datos personales.</li>
                <li>Solicitar prueba de la autorización otorgada.</li>
                <li>Ser informado sobre el uso dado a sus datos.</li>
                <li>Presentar consultas o reclamos relacionados con el tratamiento de sus datos.</li>
                <li>Solicitar la eliminación de sus datos cuando sea procedente.</li>
                <li>Revocar la autorización otorgada, salvo cuando exista un deber legal o contractual que impida su eliminación.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">6. Transferencia y transmisión de datos</h2>
              <p>La plataforma no venderá ni comercializará los datos personales de los usuarios.</p>
              <p>Los datos podrán ser compartidos únicamente cuando sea necesario para:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Gestionar la entrega de productos o servicios.</li>
                <li>Cumplir obligaciones legales.</li>
                <li>Atender requerimientos de autoridades competentes.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">7. Seguridad de la información</h2>
              <p>Se implementan medidas técnicas, administrativas y organizacionales razonables para proteger los datos personales contra pérdida, acceso no autorizado, alteración, divulgación o destrucción.</p>
              <p>No obstante, ningún sistema es completamente seguro, por lo que no se puede garantizar una seguridad absoluta.</p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">8. Conservación de la información</h2>
              <p>Los datos personales serán conservados durante el tiempo necesario para cumplir las finalidades descritas en esta política, obligaciones legales, contractuales o para la atención de posibles reclamaciones.</p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">9. Uso de cookies y tecnologías similares</h2>
              <p>La plataforma podrá utilizar cookies y tecnologías similares para mejorar la experiencia de navegación, analizar el uso del servicio y optimizar su funcionamiento.</p>
              <p>El usuario puede configurar su navegador para rechazar algunas o todas las cookies, aunque esto podría afectar determinadas funcionalidades del sitio.</p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">10. Procedimiento para consultas y reclamos</h2>
              <p>Los titulares podrán ejercer sus derechos enviando una solicitud al correo electrónico: <a href="mailto:negocioselboli@gmail.com" className="text-primary hover:underline">negocioselboli@gmail.com</a></p>
              <p>La solicitud deberá incluir:</p>
              <ul className="list-disc pl-5 space-y-1">
                <li>Nombre completo.</li>
                <li>Medio de contacto.</li>
                <li>Descripción de la solicitud.</li>
                <li>Información necesaria para identificar al titular.</li>
              </ul>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">11. Modificaciones de la política</h2>
              <p>Nos reservamos el derecho de modificar esta Política de Tratamiento de Datos Personales en cualquier momento. Cualquier cambio será publicado en la plataforma y entrará en vigor desde su fecha de publicación.</p>
            </section>

            <section>
              <h2 className="text-xl font-semibold text-slate-800 border-b pb-2">12. Vigencia</h2>
              <p>La presente Política de Tratamiento de Datos Personales entra en vigencia a partir de su publicación y permanecerá vigente mientras la plataforma realice tratamiento de datos personales.</p>
            </section>

            <section className="bg-slate-100 p-6 rounded-lg text-center font-medium text-slate-700 mt-8">
              <p>Al utilizar la plataforma y enviar un pedido, el usuario declara haber leído y aceptado esta Política de Tratamiento de Datos Personales.</p>
            </section>
          </CardContent>
        </Card>
      </div>
    </div>
  )
}
