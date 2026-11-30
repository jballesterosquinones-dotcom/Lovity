"use client";

import { cliente } from "@/lib/nube";

/** CRM comercial: contactos con embudo por etapas, actividades y tareas (solo Ventas y Dirección). */

export type Etapa = "nuevo" | "contactado" | "calificado" | "propuesta" | "ganado" | "perdido";
export type TipoContacto = "paciente" | "medico" | "empresa" | "otro";
export type Origen = "landing" | "app" | "referido" | "redes" | "evento" | "manual";
export type TipoActividad = "llamada" | "whatsapp" | "correo" | "reunion" | "nota" | "tarea";

export type Contacto = {
  id: string;
  tipo: TipoContacto;
  nombre: string;
  correo: string | null;
  telefono: string | null;
  ciudad: string | null;
  empresa: string | null;
  origen: Origen;
  etapa: Etapa;
  interes: string;
  valor_estimado: number;
  responsable: string | null;
  user_id: string | null;
  lead_id: string | null;
  notas: string;
  motivo_perdida: string;
  ultimo_contacto: string | null;
  creado: string;
  actualizado: string;
};
export type Actividad = {
  id: string;
  contacto_id: string;
  tipo: TipoActividad;
  descripcion: string;
  vence: string | null;
  completada: boolean;
  responsable: string | null;
  autor: string | null;
  creado: string;
};
export type Vendedor = { user_id: string; nombre: string; rol: string };
export type Resumen360 = {
  cuenta: boolean;
  alta?: string;
  ultimo_acceso?: string | null;
  perfil?: boolean | null;
  medicos?: string[];
  pedidos?: number;
  compras?: number;
  citas?: number;
  dias_activo_30?: number;
};

export const ETAPAS: { id: Etapa; nombre: string }[] = [
  { id: "nuevo", nombre: "Nuevo" },
  { id: "contactado", nombre: "Contactado" },
  { id: "calificado", nombre: "Calificado" },
  { id: "propuesta", nombre: "Propuesta" },
  { id: "ganado", nombre: "Ganado" },
  { id: "perdido", nombre: "Perdido" },
];
export const TIPOS: Record<TipoContacto, string> = { paciente: "Paciente", medico: "Médico", empresa: "Empresa", otro: "Otro" };
export const ORIGENES: Record<Origen, string> = { landing: "Landing", app: "App", referido: "Referido", redes: "Redes sociales", evento: "Evento", manual: "Captura manual" };
export const ACTIVIDADES: Record<TipoActividad, string> = { llamada: "Llamada", whatsapp: "WhatsApp", correo: "Correo", reunion: "Reunión", nota: "Nota", tarea: "Tarea" };
// Intereses frecuentes (planes y tratamientos); el campo acepta texto libre.
export const INTERESES = ["Freemium", "Control de peso y diabetes", "Salud integral", "Productos del Marketplace", "Red de médicos", "Convenio empresarial"];

function datos<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

const numero = (c: Contacto) => ({ ...c, valor_estimado: Number(c.valor_estimado) });

export async function contactos(): Promise<Contacto[]> {
  return ((datos(await cliente().from("crm_contactos").select("*").order("actualizado", { ascending: false }).limit(1000)) ?? []) as Contacto[]).map(numero);
}

export async function contacto(id: string): Promise<Contacto | null> {
  const c = datos(await cliente().from("crm_contactos").select("*").eq("id", id).maybeSingle()) as Contacto | null;
  return c ? numero(c) : null;
}

export type ContactoEditable = Partial<Omit<Contacto, "id" | "creado" | "actualizado">>;

export async function guardarContacto(id: string | null, cambios: ContactoEditable): Promise<string> {
  const fila = { ...cambios, correo: cambios.correo ? cambios.correo.trim().toLowerCase() : cambios.correo, actualizado: new Date().toISOString() };
  if (id) {
    datos(await cliente().from("crm_contactos").update(fila).eq("id", id));
    return id;
  }
  return (datos(await cliente().from("crm_contactos").insert(fila).select("id").single()) as { id: string }).id;
}

export async function borrarContacto(id: string) {
  datos(await cliente().from("crm_contactos").delete().eq("id", id));
}

export async function actividadesDe(contactoId: string): Promise<Actividad[]> {
  return (datos(await cliente().from("crm_actividades").select("*").eq("contacto_id", contactoId).order("creado", { ascending: false })) ?? []) as Actividad[];
}

export async function registrarActividad(a: Pick<Actividad, "contacto_id" | "tipo" | "descripcion"> & Partial<Pick<Actividad, "vence" | "responsable">>) {
  datos(await cliente().from("crm_actividades").insert(a));
}

export async function completarTarea(id: string, completada: boolean) {
  datos(await cliente().from("crm_actividades").update({ completada }).eq("id", id));
}

/** Tareas pendientes (de todos o de un responsable), con el nombre del contacto. */
export async function tareasPendientes(responsable?: string): Promise<(Actividad & { crm_contactos: { nombre: string; etapa: Etapa } | null })[]> {
  let q = cliente().from("crm_actividades").select("*, crm_contactos(nombre, etapa)").eq("tipo", "tarea").eq("completada", false).order("vence", { ascending: true, nullsFirst: false });
  if (responsable) q = q.eq("responsable", responsable);
  return (datos(await q) ?? []) as (Actividad & { crm_contactos: { nombre: string; etapa: Etapa } | null })[];
}

export async function vendedores(): Promise<Vendedor[]> {
  return (datos(await cliente().rpc("crm_vendedores")) ?? []) as Vendedor[];
}

export async function resumen360(contactoId: string): Promise<Resumen360> {
  return datos(await cliente().rpc("crm_resumen_contacto", { p_contacto: contactoId })) as Resumen360;
}

export const hace = (iso: string | null) => {
  if (!iso) return "Nunca";
  const dias = Math.floor((Date.now() - Date.parse(iso)) / 86_400_000);
  return dias <= 0 ? "Hoy" : dias === 1 ? "Ayer" : `Hace ${dias} días`;
};
