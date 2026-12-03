"use client";

import { cliente, tokenDeSesion } from "@/lib/nube";

/**
 * Telemedicina: horarios del médico, citas y mensajes. Las horas se manejan en la del centro de México
 * (UTC−6 todo el año desde 2022); las reglas de Supabase validan cada reserva en el servidor.
 */

export const ZONA = "America/Mexico_City";
const DESFASE = "-06:00";
export const DIAS = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];

export type Bloque = { id?: string; dia_semana: number; hora_inicio: string; hora_fin: string; duracion_min: number };
export type EstadoCita = "solicitada" | "agendada" | "rechazada" | "cancelada" | "completada";
export type Modalidad = "telemedicina" | "presencial";
export type Cita = { id: string; medico_id: string; paciente_id: string; inicio: string; fin: string; estado: EstadoCita; motivo: string; sala: string | null; cancelada_por: string | null; modalidad?: Modalidad; creada_por?: string | null; telefono_paciente?: string | null; respondida?: string | null; nota_respuesta?: string };
export type BloqueoAgenda = { id: string; medico_id: string; inicio: string; fin: string; motivo: string };
export type Mensaje = { id: string; medico_id: string; paciente_id: string; autor_id: string; texto: string; creado: string; leido: string | null };

function datos<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

// ---------------------------------------------------------------- Formato de fechas en hora de México

export const horaMx = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { timeZone: ZONA, hour: "numeric", minute: "2-digit" });
export const fechaMx = (iso: string) => new Date(iso).toLocaleDateString("es-MX", { timeZone: ZONA, weekday: "long", day: "numeric", month: "long" });
/** Fecha AAAA-MM-DD en hora de México. */
export const diaMx = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: ZONA });

/** Puede entrar a la sala: desde 15 minutos antes hasta 30 minutos después del fin. */
export const salaAbierta = (c: Cita, ahora = Date.now()) => c.modalidad !== "presencial" && c.estado === "agendada" && ahora >= Date.parse(c.inicio) - 15 * 60_000 && ahora <= Date.parse(c.fin) + 30 * 60_000;

// ---------------------------------------------------------------- Horarios

export async function disponibilidadDe(medicoId: string): Promise<Bloque[]> {
  return datos(await cliente().from("disponibilidad").select("id, dia_semana, hora_inicio, hora_fin, duracion_min").eq("medico_id", medicoId).order("dia_semana").order("hora_inicio")) ?? [];
}

/** Reemplaza todos los horarios del médico por los nuevos. */
export async function guardarDisponibilidad(medicoId: string, bloques: Bloque[]) {
  datos(await cliente().from("disponibilidad").delete().eq("medico_id", medicoId));
  if (bloques.length) datos(await cliente().from("disponibilidad").insert(bloques.map(({ dia_semana, hora_inicio, hora_fin }) => ({ medico_id: medicoId, dia_semana, hora_inicio, hora_fin, duracion_min: 30 }))));
}

const minutos = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

/** Anticipación mínima para solicitar (el especialista necesita tiempo para aceptar). */
export const ANTICIPACION_MIN = 120;
/** Las citas que solicita el paciente duran siempre 30 minutos. */
export const DURACION_PACIENTE = 30;

/** Horarios libres de los próximos días, agrupados por fecha (hora de México): fuera de citas, solicitudes y bloqueos. */
export async function horariosLibres(medicoId: string, dias = 21): Promise<{ fecha: string; horarios: { inicio: string; duracion: number }[] }[]> {
  const bloques = await disponibilidadDe(medicoId);
  const ahora = new Date();
  const hasta = new Date(ahora.getTime() + (dias + 1) * 86_400_000);
  const ocupados = ((datos(await cliente().rpc("horarios_ocupados", { p_medico: medicoId, p_desde: ahora.toISOString(), p_hasta: hasta.toISOString() })) ?? []) as { inicio: string; fin: string }[]).map((o) => [Date.parse(o.inicio), Date.parse(o.fin)] as const);
  const minimo = ahora.getTime() + ANTICIPACION_MIN * 60_000;
  const salida: { fecha: string; horarios: { inicio: string; duracion: number }[] }[] = [];
  for (let i = 0; i < dias; i++) {
    const fecha = diaMx(new Date(ahora.getTime() + i * 86_400_000));
    const dow = new Date(`${fecha}T12:00:00${DESFASE}`).getUTCDay();
    const horarios: { inicio: string; duracion: number }[] = [];
    for (const b of bloques.filter((x) => x.dia_semana === dow)) {
      for (let m = minutos(b.hora_inicio); m + DURACION_PACIENTE <= minutos(b.hora_fin); m += DURACION_PACIENTE) {
        const ini = new Date(`${fecha}T${hhmm(m)}:00${DESFASE}`).getTime();
        const fin = ini + DURACION_PACIENTE * 60_000;
        if (ini >= minimo && !ocupados.some(([a, z]) => a < fin && z > ini) && !horarios.some((h) => h.inicio === new Date(ini).toISOString())) horarios.push({ inicio: new Date(ini).toISOString(), duracion: DURACION_PACIENTE });
      }
    }
    if (horarios.length) salida.push({ fecha, horarios: horarios.sort((a, b) => a.inicio.localeCompare(b.inicio)) });
  }
  return salida;
}

// ---------------------------------------------------------------- Bloqueos del especialista

export async function bloqueosEntre(medicoId: string, desde: Date, hasta: Date): Promise<BloqueoAgenda[]> {
  return datos(await cliente().from("bloqueos_agenda").select("*").eq("medico_id", medicoId).lt("inicio", hasta.toISOString()).gt("fin", desde.toISOString()).order("inicio")) ?? [];
}

export async function crearBloqueo(b: { medicoId: string; inicio: string; fin: string; motivo: string }) {
  datos(await cliente().from("bloqueos_agenda").insert({ medico_id: b.medicoId, inicio: b.inicio, fin: b.fin, motivo: b.motivo }));
}

export async function borrarBloqueo(id: string) {
  datos(await cliente().from("bloqueos_agenda").delete().eq("id", id));
}

/** WhatsApp del paciente, guardado en su cuenta (se usa en todas sus citas sin volver a pedirlo). */
export async function miTelefono(): Promise<string> {
  const { data } = await cliente().auth.getUser();
  return String(data.user?.user_metadata?.telefono ?? "");
}

export async function guardarMiTelefono(telefono: string) {
  const limpio = telefono.replace(/\D/g, "");
  const { error } = await cliente().auth.updateUser({ data: { telefono: limpio } });
  if (error) throw error;
}

export async function guardarWhatsappMedico(telefono: string) {
  datos(await cliente().rpc("guardar_whatsapp_medico", { p_telefono: telefono }));
}

// ---------------------------------------------------------------- Citas

const MENSAJES_CITA: Record<string, string> = {
  sin_vinculo: "Primero vincúlate con tu especialista en “Mi especialista”.",
  muy_pronto: "Elige un horario con al menos 2 horas de anticipación.",
  muy_lejos: "Solo se puede agendar dentro de los próximos 60 días.",
  fuera_de_horario: "Ese horario ya no está disponible.",
  ya_tiene_cita: "Ya tienes una cita próxima (o una solicitud pendiente) con este especialista. Cancélala si quieres cambiarla.",
  ocupado: "Alguien acaba de tomar ese horario. Elige otro.",
  empalme: "Ya tienes otra cita en ese horario. Elige otra hora.",
  en_el_pasado: "Esa hora ya pasó. Elige una fecha y hora futuras.",
  no_es_medico: "Solo los especialistas activos pueden agendar.",
  duracion: "Elige una duración válida.",
  modalidad: "Elige si la cita es presencial o por telemedicina.",
  telefono: "Escribe un número de WhatsApp válido de 10 dígitos.",
  no_pendiente: "Esta solicitud ya fue respondida o cancelada.",
};

export function mensajeCita(e: unknown): string {
  const texto = typeof e === "object" && e && "message" in e ? String((e as { message: string }).message) : "";
  return MENSAJES_CITA[texto] ?? "No se pudo agendar. Intenta de nuevo.";
}

/** El paciente solicita un horario libre; queda "por confirmar" hasta que el especialista lo acepta. */
export async function solicitarCita(c: { medicoId: string; inicio: string; modalidad: Modalidad; motivo: string; telefono: string }): Promise<string> {
  return datos(await cliente().rpc("solicitar_cita", { p_medico: c.medicoId, p_inicio: c.inicio, p_modalidad: c.modalidad, p_motivo: c.motivo, p_telefono: c.telefono })) as string;
}

/** El especialista acepta o rechaza una solicitud. */
export async function responderCita(id: string, aceptar: boolean, nota = "") {
  datos(await cliente().rpc("responder_cita", { p_cita: id, p_aceptar: aceptar, p_nota: nota }));
}

export type ResultadoAviso = { estado: "enviado" | "no_configurado" | "sin_telefono" | "error"; manual?: string };

/** Pide al servidor el aviso por WhatsApp del cambio de una cita. Nunca falla: si no sale, lo dice. */
export async function avisarCita(citaId: string, evento: "solicitada" | "confirmada" | "rechazada" | "cancelada"): Promise<ResultadoAviso> {
  try {
    const token = await tokenDeSesion();
    const r = await fetch("/api/citas/aviso", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ cita: citaId, evento }) });
    const cuerpo = (await r.json().catch(() => ({}))) as Partial<ResultadoAviso>;
    return { estado: cuerpo.estado ?? "error", manual: cuerpo.manual };
  } catch {
    return { estado: "error" };
  }
}

/** El especialista agenda una cita con un paciente vinculado (presencial o por telemedicina). */
export async function agendarCitaMedico(c: { pacienteId: string; inicio: string; duracion: number; modalidad: Modalidad; motivo: string }): Promise<string> {
  return datos(await cliente().rpc("agendar_cita_medico", { p_paciente: c.pacienteId, p_inicio: c.inicio, p_duracion: c.duracion, p_modalidad: c.modalidad, p_motivo: c.motivo })) as string;
}

/** Citas de la sesión actual entre dos fechas (para la vista de semana). */
export async function citasEntre(desde: Date, hasta: Date): Promise<Cita[]> {
  return datos(await cliente().from("citas").select("*").gte("inicio", desde.toISOString()).lt("inicio", hasta.toISOString()).order("inicio")) ?? [];
}

/** ISO de una fecha (AAAA-MM-DD) y hora (HH:MM) en hora del centro de México. */
export const isoMx = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00${DESFASE}`).toISOString();

export async function cancelarCita(id: string) {
  datos(await cliente().rpc("cancelar_cita", { p_cita: id }));
}

export async function completarCita(id: string) {
  datos(await cliente().from("citas").update({ estado: "completada" }).eq("id", id));
}

/** Citas de la sesión actual (como médico o como paciente) desde hace un día. */
export async function misCitas(): Promise<Cita[]> {
  const desde = new Date(Date.now() - 86_400_000).toISOString();
  return datos(await cliente().from("citas").select("*").gte("inicio", desde).order("inicio")) ?? [];
}

export async function cita(id: string): Promise<Cita | null> {
  return datos(await cliente().from("citas").select("*").eq("id", id).maybeSingle());
}

/** Pide al servidor la sala de Daily y el pase personal para entrar. */
export async function entrarVideoconsulta(citaId: string): Promise<{ url: string; token: string }> {
  const token = await tokenDeSesion();
  const r = await fetch("/api/videoconsulta", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ cita: citaId }) }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  const cuerpo = (await r.json().catch(() => ({}))) as { url?: string; token?: string; error?: string };
  if (!r.ok || !cuerpo.url || !cuerpo.token) throw new Error(cuerpo.error ?? "No se pudo abrir la sala.");
  return { url: cuerpo.url, token: cuerpo.token };
}

// ---------------------------------------------------------------- Mensajes

export async function conversacion(medicoId: string, pacienteId: string): Promise<Mensaje[]> {
  return datos(await cliente().from("mensajes").select("*").eq("medico_id", medicoId).eq("paciente_id", pacienteId).order("creado").limit(500)) ?? [];
}

export async function enviarMensaje(medicoId: string, pacienteId: string, autorId: string, texto: string) {
  datos(await cliente().from("mensajes").insert({ medico_id: medicoId, paciente_id: pacienteId, autor_id: autorId, texto }));
}

export async function marcarLeidos(medicoId: string, pacienteId: string) {
  datos(await cliente().rpc("marcar_leidos", { p_medico: medicoId, p_paciente: pacienteId }));
}

/** Mensajes sin leer dirigidos a la sesión actual, por conversación ("medico:paciente"). */
export async function noLeidos(uid: string): Promise<Record<string, number>> {
  const filas = (datos(await cliente().from("mensajes").select("medico_id, paciente_id").is("leido", null).neq("autor_id", uid)) ?? []) as { medico_id: string; paciente_id: string }[];
  return filas.reduce<Record<string, number>>((acc, f) => {
    const k = `${f.medico_id}:${f.paciente_id}`;
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});
}

/** Avisa de cada mensaje nuevo de una conversación (Supabase Realtime). Devuelve la función para dejar de escuchar. */
export function escucharMensajes(medicoId: string, pacienteId: string, alLlegar: (m: Mensaje) => void): () => void {
  const canal = cliente()
    .channel(`mensajes-${medicoId}-${pacienteId}`)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "mensajes", filter: `paciente_id=eq.${pacienteId}` }, (p) => {
      const m = p.new as Mensaje;
      if (m.medico_id === medicoId) alLlegar(m);
    })
    .subscribe();
  return () => void cliente().removeChannel(canal);
}
