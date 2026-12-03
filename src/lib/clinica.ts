"use client";

import { useEffect, useState } from "react";
import { cliente, tokenDeSesion, useNube } from "@/lib/nube";
import type { Area, Dieta, NuevaDieta, TipoIndicacion } from "@/data/nutricion-clinica";
import type { Frecuencia } from "@/lib/registro";
import type { Datos } from "@/lib/tipos";

/**
 * Portal médico y vínculo médico–paciente. Todo pasa por las reglas de seguridad de Supabase: un médico solo puede
 * leer el expediente, las notas y las indicaciones de los pacientes que lo autorizaron con su código.
 */

export type Medico = { user_id: string; nombre: string; especialidad: string; cedula: string; codigo: string; activo: boolean; area: Area; telefono_whatsapp?: string | null };
export type RolEquipo = "direccion" | "ventas" | "almacen" | "contabilidad" | "marketing";
export type Rol = { cargado: boolean; medico: Medico | null; admin: boolean; equipo: RolEquipo | null };

export type MedicoVinculado = { medico_id: string; nombre: string; especialidad: string; cedula: string; desde: string };
export type PacienteVinculado = { paciente_id: string; correo: string; desde: string; nombre?: string | null };

export type Nota = { id: string; medico_id: string; paciente_id: string; texto: string; visible_paciente: boolean; creado: string };

export type EstadoIndicacion = "activa" | "suspendida" | "terminada";
export type Indicacion = {
  id: string;
  medico_id: string;
  paciente_id: string;
  tipo: TipoIndicacion;
  ref: string;
  nombre: string;
  dosis: string;
  frecuencia: Frecuencia;
  cada_dias: number | null;
  inicio: string;
  fin: string | null;
  instrucciones: string;
  estado: EstadoIndicacion;
  creado: string;
  actualizado: string;
};
export type NuevaIndicacion = Pick<Indicacion, "tipo" | "ref" | "nombre" | "dosis" | "frecuencia" | "cada_dias" | "inicio" | "fin" | "instrucciones">;

/** Lanza el error de Supabase para que la pantalla lo muestre. */
function datos<T>(r: { data: T | null; error: { message: string; code?: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

// ---------------------------------------------------------------- Rol de la sesión

/** Si quien tiene la sesión abierta es médico de la red (y si es administrador). */
export function useRol(): Rol {
  const nube = useNube();
  const uid = nube.usuario?.uid ?? null;
  const [rol, setRol] = useState<Rol & { uid: string | null }>({ cargado: false, medico: null, admin: false, equipo: null, uid: null });

  useEffect(() => {
    if (!uid) return;
    let vigente = true;
    void Promise.all([
      cliente().from("medicos").select("user_id, nombre, especialidad, cedula, codigo, activo, area, telefono_whatsapp").eq("user_id", uid).maybeSingle<Medico>(),
      cliente().from("administradores").select("user_id").eq("user_id", uid).maybeSingle(),
      cliente().from("equipo").select("rol, activo").eq("user_id", uid).maybeSingle<{ rol: RolEquipo; activo: boolean }>(),
    ]).then(([m, a, e]) => {
      const equipo = e.data?.activo ? e.data.rol : a.data ? "direccion" : null;
      if (vigente) setRol({ cargado: true, medico: m.data && m.data.activo ? m.data : null, admin: equipo === "direccion", equipo, uid });
    });
    return () => {
      vigente = false;
    };
  }, [uid]);

  if (!nube.listo) return { cargado: false, medico: null, admin: false, equipo: null };
  if (!uid) return { cargado: true, medico: null, admin: false, equipo: null };
  return rol.uid === uid ? rol : { cargado: false, medico: null, admin: false, equipo: null };
}

// ---------------------------------------------------------------- Lado del paciente

const MENSAJES_VINCULO: Record<string, string> = {
  codigo_invalido: "No encontramos un médico con ese código. Revísalo con tu médico.",
  mismo_usuario: "Ese es tu propio código de médico.",
  sin_sesion: "Inicia sesión para continuar.",
};

export function mensajeVinculo(e: unknown): string {
  const texto = typeof e === "object" && e && "message" in e ? String((e as { message: string }).message) : "";
  return MENSAJES_VINCULO[texto] ?? "No se pudo completar. Intenta de nuevo.";
}

export async function vincularMedico(codigo: string): Promise<{ nombre: string; especialidad: string }> {
  const filas = datos(await cliente().rpc("vincular_medico", { p_codigo: codigo }));
  return (filas as { nombre: string; especialidad: string }[])[0];
}

export type EspecialistaDirectorio = { user_id: string; nombre: string; especialidad: string; area: Area; con_horario: boolean; vinculado: boolean };

/** Especialistas activos de Lovity, para que el paciente elija con quién atenderse. */
export async function directorioEspecialistas(): Promise<EspecialistaDirectorio[]> {
  return datos(await cliente().rpc("directorio_especialistas")) ?? [];
}

/** El paciente se vincula con un especialista del directorio (autoriza que vea su expediente) y se le avisa. */
export async function vincularEspecialista(medicoId: string): Promise<{ nombre: string; especialidad: string }> {
  const filas = datos(await cliente().rpc("vincular_especialista", { p_medico: medicoId })) as { nombre: string; especialidad: string }[];
  const token = await tokenDeSesion().catch(() => null);
  if (token) void fetch("/api/vinculo/aviso", { method: "POST", headers: { authorization: `Bearer ${token}`, "content-type": "application/json" }, body: JSON.stringify({ medico: medicoId }) }).catch(() => {});
  return filas[0];
}

export async function desvincularMedico(medicoId: string) {
  datos(await cliente().rpc("desvincular_medico", { p_medico: medicoId }));
}

export async function misMedicos(): Promise<MedicoVinculado[]> {
  return datos(await cliente().rpc("mis_medicos")) ?? [];
}

export async function misIndicaciones(): Promise<Indicacion[]> {
  return datos(await cliente().from("indicaciones").select("*").eq("paciente_id", (await uidActual())!).order("creado", { ascending: false })) ?? [];
}

export async function misNotasCompartidas(): Promise<Nota[]> {
  return datos(await cliente().from("notas_clinicas").select("*").eq("paciente_id", (await uidActual())!).eq("visible_paciente", true).order("creado", { ascending: false })) ?? [];
}

async function uidActual() {
  const { data } = await cliente().auth.getSession();
  return data.session?.user.id ?? null;
}

// ---------------------------------------------------------------- Lado del médico

export async function misPacientes(): Promise<PacienteVinculado[]> {
  return datos(await cliente().rpc("mis_pacientes")) ?? [];
}

type FilaExpediente = Datos & { user_id: string; actualizado: string };

/** Expedientes de los pacientes autorizados (la regla de seguridad filtra al resto). */
export async function expedientesDe(ids: string[]): Promise<Record<string, Datos & { actualizado: string }>> {
  if (!ids.length) return {};
  const filas = datos(await cliente().from("expedientes").select("user_id, perfil, habitos, mediciones, menu, entrenamiento, registro, actualizado").in("user_id", ids)) as FilaExpediente[];
  return Object.fromEntries(filas.map(({ user_id, ...resto }) => [user_id, { ...resto, mediciones: resto.mediciones ?? [] }]));
}

export async function notasDe(pacienteId: string): Promise<Nota[]> {
  return datos(await cliente().from("notas_clinicas").select("*").eq("paciente_id", pacienteId).order("creado", { ascending: false })) ?? [];
}

export async function crearNota(pacienteId: string, medicoId: string, texto: string, visible: boolean) {
  datos(await cliente().from("notas_clinicas").insert({ paciente_id: pacienteId, medico_id: medicoId, texto, visible_paciente: visible }));
}

export async function borrarNota(id: string) {
  datos(await cliente().from("notas_clinicas").delete().eq("id", id));
}

export async function indicacionesDe(pacienteId: string): Promise<Indicacion[]> {
  return datos(await cliente().from("indicaciones").select("*").eq("paciente_id", pacienteId).order("creado", { ascending: false })) ?? [];
}

export async function crearIndicacion(pacienteId: string, medicoId: string, i: NuevaIndicacion) {
  datos(await cliente().from("indicaciones").insert({ ...i, paciente_id: pacienteId, medico_id: medicoId }));
}

export async function actualizarIndicacion(id: string, cambios: Partial<NuevaIndicacion> & { estado?: EstadoIndicacion }) {
  datos(await cliente().from("indicaciones").update({ ...cambios, actualizado: new Date().toISOString() }).eq("id", id));
}

export const ETIQUETA_FRECUENCIA: Record<Frecuencia, string> = {
  diaria: "Diaria",
  semanal: "Semanal",
  personalizada: "Cada cierto número de días",
  ocasional: "Ocasional",
};

export function textoFrecuencia(i: Pick<Indicacion, "frecuencia" | "cada_dias">): string {
  return i.frecuencia === "personalizada" && i.cada_dias ? `Cada ${i.cada_dias} días` : ETIQUETA_FRECUENCIA[i.frecuencia];
}

// ---------------------------------------------------------------- Planes de alimentación

/** Plan de alimentación activo de un paciente (lo puede leer el paciente y sus especialistas vinculados). */
export async function dietaActivaDe(pacienteId: string): Promise<Dieta | null> {
  return datos(await cliente().from("dietas").select("*").eq("paciente_id", pacienteId).eq("estado", "activa").maybeSingle());
}

export async function dietasDe(pacienteId: string): Promise<Dieta[]> {
  return datos(await cliente().from("dietas").select("*").eq("paciente_id", pacienteId).order("creado", { ascending: false })) ?? [];
}

/** Guarda un plan nuevo como el activo: termina antes el plan activo del mismo especialista. */
export async function guardarDieta(pacienteId: string, medicoId: string, d: NuevaDieta): Promise<void> {
  const actual = await dietaActivaDe(pacienteId);
  if (actual && actual.medico_id !== medicoId) throw new Error("otra_dieta");
  if (actual) datos(await cliente().from("dietas").update({ estado: "terminada", actualizado: new Date().toISOString() }).eq("id", actual.id));
  datos(await cliente().from("dietas").insert({ ...d, paciente_id: pacienteId, medico_id: medicoId }));
}

export async function terminarDieta(id: string) {
  datos(await cliente().from("dietas").update({ estado: "terminada", actualizado: new Date().toISOString() }).eq("id", id));
}

/** Plan de alimentación activo de quien tiene la sesión (paciente). */
export async function miDieta(): Promise<Dieta | null> {
  const uid = await uidActual();
  if (!uid) return null;
  return dietaActivaDe(uid);
}
