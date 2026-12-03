import { createClient } from "@supabase/supabase-js";
import { usuarioDeSesion } from "@/lib/ia-servidor";
import { enviarWhatsApp, numeroWhatsApp, textoDe, type Plantilla } from "@/lib/whatsapp-servidor";

/**
 * Avisos de agenda por WhatsApp. La app lo llama justo después de cada cambio de una cita:
 *   solicitada  → al especialista (lo pide el paciente que solicitó)
 *   confirmada  → al paciente (lo pide el especialista que aceptó)
 *   rechazada   → al paciente (lo pide el especialista que rechazó)
 *   cancelada   → a la otra parte (lo pide quien canceló)
 * Se verifica que quien llama sea la parte que hizo el cambio y que la cita esté en ese estado. Cada aviso se manda
 * una sola vez y queda en la bitácora avisos_cita.
 */

type Evento = "solicitada" | "confirmada" | "rechazada" | "cancelada";
type Cita = { id: string; medico_id: string; paciente_id: string; inicio: string; estado: string; modalidad: string; motivo: string; telefono_paciente: string | null; nota_respuesta: string; cancelada_por: string | null };

const ZONA = "America/Mexico_City";
const DOMICILIO = "Callejón de las Magnolias 2673, Ciudad Bugambilias, Zapopan, Jalisco";
const cuando = (iso: string) =>
  `${new Date(iso).toLocaleDateString("es-MX", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long" })} a las ${new Date(iso).toLocaleTimeString("es-MX", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false })} h`;
/** "Nota: …." con un solo punto final. */
const conNota = (n: string) => (n.trim() ? ` Nota: ${n.trim().replace(/[.\s]+$/, "")}.` : "");
const tipo = (m: string) => (m === "presencial" ? "presencial" : "por telemedicina");
const primerNombre = (n: string) => n.trim().split(/\s+/)[0] ?? n;

export const maxDuration = 30;

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !servicio) return Response.json({ error: "Servicio no configurado." }, { status: 503 });

  const { cita: citaId, evento } = (await request.json().catch(() => ({}))) as { cita?: string; evento?: Evento };
  if (typeof citaId !== "string" || !/^[0-9a-f-]{36}$/.test(citaId)) return Response.json({ error: "Cita no válida." }, { status: 400 });
  if (!evento || !["solicitada", "confirmada", "rechazada", "cancelada"].includes(evento)) return Response.json({ error: "Evento no válido." }, { status: 400 });

  const admin = createClient(url, servicio, { auth: { persistSession: false } });
  const { data: cita } = await admin
    .from("citas")
    .select("id, medico_id, paciente_id, inicio, estado, modalidad, motivo, telefono_paciente, nota_respuesta, cancelada_por")
    .eq("id", citaId)
    .maybeSingle<Cita>();
  if (!cita) return Response.json({ error: "No existe la cita." }, { status: 404 });

  // Quién puede pedir cada aviso y en qué estado debe estar la cita.
  const esperado: Record<Evento, { estado: string; quien: string | null }> = {
    solicitada: { estado: "solicitada", quien: cita.paciente_id },
    confirmada: { estado: "agendada", quien: cita.medico_id },
    rechazada: { estado: "rechazada", quien: cita.medico_id },
    cancelada: { estado: "cancelada", quien: cita.cancelada_por },
  };
  const regla = esperado[evento];
  if (cita.estado !== regla.estado || regla.quien !== uid || (uid !== cita.medico_id && uid !== cita.paciente_id)) {
    return Response.json({ error: "Este aviso no corresponde." }, { status: 403 });
  }

  const { data: previo } = await admin.from("avisos_cita").select("estado").eq("cita_id", cita.id).eq("evento", evento).maybeSingle<{ estado: string }>();
  if (previo) return Response.json({ estado: previo.estado, repetido: true });

  const [{ data: medico }, { data: exp }] = await Promise.all([
    admin.from("medicos").select("nombre, telefono_whatsapp").eq("user_id", cita.medico_id).maybeSingle<{ nombre: string; telefono_whatsapp: string | null }>(),
    admin.from("expedientes").select("perfil").eq("user_id", cita.paciente_id).maybeSingle<{ perfil: { nombre?: string } | null }>(),
  ]);
  const { data: u } = await admin.auth.admin.getUserById(cita.paciente_id);
  const meta = (u.user?.user_metadata ?? {}) as { nombre?: string; full_name?: string; telefono?: string };
  const nombrePaciente = exp?.perfil?.nombre?.trim() || meta.nombre || meta.full_name || u.user?.email?.split("@")[0] || "Tu paciente";
  // WhatsApp del paciente: el de la cita o, si no, el de su perfil.
  cita.telefono_paciente = cita.telefono_paciente || meta.telefono || null;
  const nombreMedico = medico?.nombre ?? "Tu especialista";
  const origen = new URL(request.url).origin;
  const fecha = cuando(cita.inicio);

  // Destino y mensaje de cada evento.
  let destino: string | null;
  let plantilla: Plantilla;
  let parametros: string[];
  if (evento === "solicitada") {
    destino = medico?.telefono_whatsapp ?? null;
    plantilla = "lovity_cita_solicitud";
    parametros = [primerNombre(nombreMedico), nombrePaciente, tipo(cita.modalidad), fecha, cita.motivo || "sin especificar", `${origen}/medico/agenda?cita=${cita.id}`];
  } else if (evento === "confirmada") {
    destino = cita.telefono_paciente;
    plantilla = "lovity_cita_confirmada";
    const detalle = cita.modalidad === "presencial" ? `Te esperamos en ${DOMICILIO}.` : "Podrás entrar a la videoconsulta desde la app 15 minutos antes.";
    parametros = [primerNombre(nombrePaciente), nombreMedico, tipo(cita.modalidad), fecha, `${detalle}${conNota(cita.nota_respuesta)}`, `${origen}/consultas`];
  } else if (evento === "rechazada") {
    destino = cita.telefono_paciente;
    plantilla = "lovity_cita_rechazada";
    parametros = [primerNombre(nombrePaciente), nombreMedico, fecha, conNota(cita.nota_respuesta).trim(), `${origen}/consultas`];
  } else {
    const avisaAlMedico = uid === cita.paciente_id;
    destino = avisaAlMedico ? (medico?.telefono_whatsapp ?? null) : cita.telefono_paciente;
    plantilla = "lovity_cita_cancelada";
    parametros = avisaAlMedico
      ? [primerNombre(nombreMedico), fecha, nombrePaciente, `${origen}/medico/agenda`]
      : [primerNombre(nombrePaciente), fecha, nombreMedico, `${origen}/consultas`];
  }

  const resultado = await enviarWhatsApp(destino, plantilla, parametros);
  await admin.from("avisos_cita").insert({ cita_id: cita.id, evento, destino: numeroWhatsApp(destino), estado: resultado.estado, detalle: resultado.detalle ?? "" });
  if (resultado.estado === "error") console.error("WhatsApp", cita.id, evento, resultado.detalle);

  // Si el aviso automático no salió, el especialista puede mandarlo él mismo desde su WhatsApp (enlace wa.me).
  const para = numeroWhatsApp(destino);
  const manual = resultado.estado !== "enviado" && uid === cita.medico_id && para ? `https://wa.me/${para}?text=${encodeURIComponent(textoDe(plantilla, parametros))}` : undefined;
  return Response.json({ estado: resultado.estado, manual });
}
