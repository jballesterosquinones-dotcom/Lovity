import type { Metadata } from "next";
import { Card, PageHeader } from "@/components/kit";
import { RESPONSABLE } from "@/lib/config";

export const metadata: Metadata = { title: "Aviso de privacidad · EleviaMD" };

// Integral privacy notice (LFPDPPP). Pending legal review before public launch.
export default function PrivacidadPage() {
  return (
    <div className="mx-auto max-w-3xl px-5 py-14 md:py-20">
      <PageHeader eyebrow="Última actualización: 26 de septiembre de 2026" title="Aviso de privacidad" description="Cómo cuidamos tus datos personales y de salud." />
      <Card className="space-y-8 text-[15px] leading-relaxed">
        <Seccion titulo="1. Quién es responsable de tus datos">
          <p>
            {RESPONSABLE.nombre}, con domicilio en {RESPONSABLE.domicilio}, es responsable del tratamiento de tus datos personales. Para cualquier
            asunto de privacidad escríbenos a <strong>{RESPONSABLE.correo}</strong>.
          </p>
        </Seccion>
        <Seccion titulo="2. Qué datos usamos">
          <ul className="list-disc space-y-1 pl-5">
            <li>De identificación y contacto: tu nombre (opcional) y tu correo electrónico si creas una cuenta.</li>
            <li>
              <strong>Datos sensibles de salud:</strong> fecha de nacimiento, sexo, peso, estatura, enfermedades, medicamentos, metas, hábitos
              (alimentación, actividad, sueño, estrés, tabaco y alcohol) y resultados de tus análisis de laboratorio.
            </li>
            <li>
              Solo si conectas un dispositivo (anillo Oura): resúmenes diarios de pasos, minutos de actividad, horas de sueño, pulso en reposo,
              variabilidad cardiaca, recuperación y entrenamientos.
            </li>
          </ul>
        </Seccion>
        <Seccion titulo="3. Para qué los usamos">
          <p>Únicamente para:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Calcular tus evaluaciones (la edad de tu cuerpo, esperanza de vida, prioridades) y darte recomendaciones personalizadas.</li>
            <li>Guardar tu historial para mostrarte cómo cambian tus resultados y recordarte cuándo repetir tus estudios.</li>
            <li>Permitirte acceder a tu información desde cualquier dispositivo si creas una cuenta.</li>
          </ul>
          <p className="mt-2">
            <strong>No vendemos tus datos, no los usamos para publicidad y no los compartimos con aseguradoras, empleadores ni laboratorios.</strong>
          </p>
        </Seccion>
        <Seccion titulo="4. Tu consentimiento">
          <p>
            Por tratarse de datos sensibles, necesitamos tu consentimiento expreso. Te lo pedimos al crear tu cuenta, antes de guardar cualquier
            dato. Al cerrar sesión, tus datos se borran de ese dispositivo y quedan solo en tu cuenta.
          </p>
        </Seccion>
        <Seccion titulo="5. Dónde se guardan">
          <ul className="list-disc space-y-1 pl-5">
            <li>En tu dispositivo (almacenamiento del navegador), siempre.</li>
            <li>
              Si creas una cuenta, también en servidores de Supabase (Amazon Web Services) ubicados en Estados Unidos, que actúa como encargado del
              tratamiento. Tus datos viajan y se guardan cifrados, y las reglas de seguridad permiten que solo tú accedas a tu expediente.
            </li>
          </ul>
        </Seccion>
        <Seccion titulo="6. Transferencias">
          <p>No transferimos tus datos a terceros. El único proveedor que los almacena es el encargado mencionado arriba, para prestarte el servicio.</p>
          <p>
            Plan de alimentación con IA: cuando lo pides, enviamos a un servicio de inteligencia artificial (Google Gemini) solo preferencias
            anónimas, por ejemplo &ldquo;vegetariano, priorizar fibra&rdquo; y la lista de recetas que ya son seguras para ti. Nunca enviamos tu nombre,
            correo, fecha de nacimiento, peso ni los valores de tus análisis, así que esa información no te identifica.
          </p>
          <p>
            Especialistas: si eres especialista y solicitas aparecer en el directorio, guardamos los datos que nos compartes (nombre, especialidad,
            cédula o certificación, consultorio, WhatsApp, correo y lo demás que llenes) para verificar tu cédula en el registro público de la SEP y, con
            tu autorización, publicar tu información de contacto profesional. Puedes pedir en cualquier momento que la corrijamos o la retiremos.
          </p>
          <p>
            Medición de uso: registramos de forma anónima qué páginas se visitan y cuánto tiempo, con un identificador aleatorio guardado
            en tu navegador, para mejorar la plataforma. No usamos servicios de publicidad ni de terceros para esto, y si activas “No
            rastrear” en tu navegador no registramos nada.
          </p>
          <p>
            Tienda: si compras en el Marketplace, compartimos con Mercado Pago lo necesario para cobrarte (los productos, el monto y tu
            correo; los datos de tu tarjeta los captura Mercado Pago, nunca nosotros) y con la paquetería que elijas, a través de envia.com,
            tu nombre, teléfono y dirección de entrega para enviarte el pedido.
          </p>
          <p>
            Resumen para consulta: la hoja que puedes descargar en Especialistas se genera en tu dispositivo; EleviaMD no la envía a nadie.
          </p>
          <p>
            Dispositivos: si conectas tu anillo Oura, Oura nos envía los resúmenes diarios descritos arriba, solo con el permiso que das en su
            página; nosotros no le enviamos tus datos de salud. Las llaves de acceso se guardan cifradas y puedes desconectarlo en cualquier momento
            desde Mi progreso, lo que también retira el permiso en Oura.
          </p>
        </Seccion>
        <Seccion titulo="7. Tus derechos (ARCO) y cómo revocar tu consentimiento">
          <p>Puedes acceder, rectificar, cancelar u oponerte al uso de tus datos, y revocar tu consentimiento en cualquier momento:</p>
          <ul className="list-disc space-y-1 pl-5">
            <li>Desde la app: consulta y edita tus datos en Perfil y Resultados; bórralos en Perfil; elimina tu cuenta en Cuenta.</li>
            <li>
              Por correo a <strong>{RESPONSABLE.correo}</strong>, indicando tu nombre, correo de la cuenta y tu solicitud. Te respondemos en un
              máximo de 20 días hábiles.
            </li>
          </ul>
        </Seccion>
        <Seccion titulo="8. Tecnologías que usamos">
          <p>Usamos el almacenamiento local del navegador para guardar tus datos y tu sesión. No usamos cookies de rastreo ni publicidad.</p>
        </Seccion>
        <Seccion titulo="9. Cambios a este aviso">
          <p>Si este aviso cambia, lo publicaremos en esta página con su nueva fecha y, si el cambio es importante, te pediremos de nuevo tu consentimiento.</p>
        </Seccion>
      </Card>
    </div>
  );
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <section>
      <h2 className="font-heading text-xl font-medium">{titulo}</h2>
      <div className="mt-2 text-muted-foreground [&_strong]:text-foreground">{children}</div>
    </section>
  );
}
