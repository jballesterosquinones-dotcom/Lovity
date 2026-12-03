"use client";

import { cliente, tokenDeSesion } from "@/lib/nube";

/** Panel de administración: solicitudes de la landing y médicos de la red (las reglas de Supabase exigen ser administrador). */

export type EstadoSolicitud = "nuevo" | "contactado" | "aprobado" | "descartado";
export type Solicitud = {
  id: string;
  created_at: string;
  profile: "paciente" | "medico";
  name: string;
  email: string;
  phone: string | null;
  treatment: string | null;
  specialty: string | null;
  city: string | null;
  status: EstadoSolicitud;
  nota_admin: string;
};
export type MedicoRed = { area?: string;
  user_id: string;
  nombre: string;
  especialidad: string;
  cedula: string;
  codigo: string;
  activo: boolean;
  /** Dado de baja para siempre: sin acceso, pero sus notas siguen en los expedientes. */
  baja: boolean;
  creado: string;
  correo: string;
  pacientes: number;
  citas_proximas: number;
};
export type ResultadoAlta = { codigo: string; nuevo: boolean; contrasena: string | null };

function datos<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

export async function solicitudes(perfil: "paciente" | "medico"): Promise<Solicitud[]> {
  return datos(await cliente().from("leads").select("*").eq("profile", perfil).order("created_at", { ascending: false })) ?? [];
}

export async function actualizarSolicitud(id: string, cambios: Partial<Pick<Solicitud, "status" | "nota_admin">>) {
  datos(await cliente().from("leads").update(cambios).eq("id", id));
}

/** Por el servidor: así la ven Dirección y Ventas, con quién está dado de baja. */
export async function medicosRed(): Promise<MedicoRed[]> {
  const token = await tokenDeSesion();
  const r = await fetch("/api/admin/medicos", { headers: { authorization: `Bearer ${token}` } }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  const cuerpo = (await r.json().catch(() => ({}))) as MedicoRed[] | { error?: string };
  if (!r.ok || !Array.isArray(cuerpo)) throw new Error((!Array.isArray(cuerpo) && cuerpo.error) || "No se pudo cargar la lista de médicos.");
  return cuerpo;
}

/** Baja definitiva: el médico ya no puede entrar; sus notas e indicaciones se conservan. */
export async function darDeBajaMedico(userId: string) {
  const token = await tokenDeSesion();
  const r = await fetch("/api/admin/medicos", { method: "DELETE", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ user_id: userId }) }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  if (!r.ok) throw new Error(((await r.json().catch(() => ({}))) as { error?: string }).error ?? "No se pudo dar de baja al médico.");
}

export async function cambiarActivo(userId: string, activo: boolean) {
  datos(await cliente().from("medicos").update({ activo }).eq("user_id", userId));
}

export async function darDeAltaMedico(alta: { correo: string; nombre: string; especialidad: string; cedula: string; area: string; solicitud?: string }): Promise<ResultadoAlta> {
  const token = await tokenDeSesion();
  const r = await fetch("/api/admin/medicos", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify(alta) }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  const cuerpo = (await r.json().catch(() => ({}))) as ResultadoAlta & { error?: string };
  if (!r.ok) throw new Error(cuerpo.error ?? "No se pudo dar de alta al médico.");
  return cuerpo;
}

export const ETIQUETA_ESTADO: Record<EstadoSolicitud, string> = { nuevo: "Nueva", contactado: "Contactada", aprobado: "Aprobada", descartado: "Descartada" };
export const ETIQUETA_TRATAMIENTO: Record<string, string> = { peso: "Control de peso", diabetes: "Diabetes y prediabetes", longevidad: "Longevidad", prevencion: "Nutrición y prevención" };
