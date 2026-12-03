/**
 * Envío de avisos por WhatsApp con la API oficial de WhatsApp Business (Meta Cloud API). Solo corre en el servidor.
 *
 * Variables de entorno:
 *   WHATSAPP_TOKEN            token permanente de la app de Meta (usuario del sistema)
 *   WHATSAPP_PHONE_NUMBER_ID  identificador del número de Lovity en WhatsApp Business
 *   WHATSAPP_MODO             "plantilla" (por defecto) o "texto". Meta solo deja iniciar conversaciones con
 *                             plantillas aprobadas; "texto" sirve para pruebas dentro de una conversación abierta.
 *
 * Plantillas que hay que dar de alta en Meta (idioma es_MX, categoría "Utilidad"): ver PLANTILLAS abajo.
 */

export type ResultadoWhatsApp = { estado: "enviado" | "no_configurado" | "sin_telefono" | "error"; detalle?: string };

/** Texto de cada plantilla tal como se registra en Meta; {{n}} son los parámetros en orden. */
export const PLANTILLAS = {
  lovity_cita_solicitud: "Hola {{1}}, {{2}} solicitó una cita {{3}} el {{4}}. Motivo: {{5}}. Acéptala o recházala en tu agenda de Lovity: {{6}}",
  lovity_cita_confirmada: "Hola {{1}}, {{2}} confirmó tu cita {{3}} el {{4}}. {{5}} Consulta los detalles en tu app de Lovity: {{6}}",
  lovity_cita_rechazada: "Hola {{1}}, {{2}} no podrá atenderte el {{3}}. {{4}} Elige otro horario en tu app de Lovity: {{5}}",
  lovity_cita_cancelada: "Hola {{1}}, se canceló la cita del {{2}} con {{3}}. Puedes revisar tu agenda en Lovity: {{4}}",
  lovity_nuevo_paciente: "Hola {{1}}, {{2}} se vinculó contigo en Lovity y te autorizó a ver su expediente para darle seguimiento. Revísalo aquí: {{3}}",
} as const;
export type Plantilla = keyof typeof PLANTILLAS;

/** Número en formato internacional de WhatsApp: 10 dígitos de México → 52 + número. */
export function numeroWhatsApp(telefono: string | null | undefined): string | null {
  const d = (telefono ?? "").replace(/\D/g, "");
  if (d.length === 10) return `52${d}`;
  if (d.length >= 11 && d.length <= 13) return d;
  return null;
}

/** El mismo mensaje en texto plano (para modo "texto" y para enlaces wa.me de respaldo). */
export function textoDe(plantilla: Plantilla, parametros: string[]): string {
  return PLANTILLAS[plantilla].replace(/\{\{(\d+)\}\}/g, (_, n: string) => parametros[Number(n) - 1] ?? "");
}

export const whatsappConfigurado = () => Boolean(process.env.WHATSAPP_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID);

export async function enviarWhatsApp(telefono: string | null | undefined, plantilla: Plantilla, parametros: string[]): Promise<ResultadoWhatsApp> {
  const para = numeroWhatsApp(telefono);
  if (!para) return { estado: "sin_telefono" };
  if (!whatsappConfigurado()) return { estado: "no_configurado" };
  // Meta no acepta saltos de línea ni parámetros vacíos dentro de una plantilla.
  const limpios = parametros.map((p) => p.replace(/\s+/g, " ").trim() || "—");
  const cuerpo =
    process.env.WHATSAPP_MODO === "texto"
      ? { messaging_product: "whatsapp", to: para, type: "text", text: { body: textoDe(plantilla, limpios) } }
      : {
          messaging_product: "whatsapp",
          to: para,
          type: "template",
          template: { name: plantilla, language: { code: "es_MX" }, components: [{ type: "body", parameters: limpios.map((text) => ({ type: "text", text })) }] },
        };
  try {
    const r = await fetch(`https://graph.facebook.com/v21.0/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST",
      headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "content-type": "application/json" },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(10_000),
    });
    if (!r.ok) return { estado: "error", detalle: `${r.status}: ${(await r.text()).slice(0, 300)}` };
    return { estado: "enviado" };
  } catch (e) {
    return { estado: "error", detalle: e instanceof Error ? e.message : "sin respuesta" };
  }
}
