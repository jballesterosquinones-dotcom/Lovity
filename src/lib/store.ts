"use client";

import { useSyncExternalStore } from "react";
import type { PlanEntreno } from "@/lib/entrenamiento";
import type { MenuGuardado } from "@/lib/menu";
import { REGISTRO_VACIO, type ConexionDispositivo, type DatosReloj, type Medida, type RegistroDia, type RevisionSemana, type Tratamiento } from "@/lib/registro";
import type { Datos, Habitos, Medicion, Perfil } from "@/lib/tipos";

// Los datos siempre viven en este navegador (localStorage); con sesión iniciada también se sincronizan con Supabase (lib/nube.ts).
const KEY = "saludplus:datos:v1";
const VACIO: Datos = { perfil: null, habitos: null, mediciones: [], menu: null, entrenamiento: null, registro: null };

let cache: Datos | null = null;
const listeners = new Set<() => void>();
/** Observadores de cada escritura local (la sincronización con la nube los usa para subir cambios). */
const observadores = new Set<(d: Datos) => void>();

function leer(): Datos {
  if (cache) return cache;
  try {
    cache = { ...VACIO, ...JSON.parse(localStorage.getItem(KEY) ?? "null") };
    // El antiguo perfil de ejemplo ("Carlos (ejemplo)") ya no existe: si quedó guardado, se borra.
    if (cache!.perfil?.nombre?.includes("(ejemplo)")) {
      cache = VACIO;
      localStorage.removeItem(KEY);
    }
  } catch {
    cache = VACIO;
  }
  return cache!;
}

function escribir(d: Datos, { notificar = true }: { notificar?: boolean } = {}) {
  cache = d;
  try {
    localStorage.setItem(KEY, JSON.stringify(d));
  } catch {
    // Almacenamiento lleno o bloqueado: seguimos trabajando en memoria durante esta sesión.
  }
  listeners.forEach((l) => l());
  if (notificar) observadores.forEach((o) => o(d));
}

export function leerDatos(): Datos {
  return leer();
}

/** Reemplaza los datos locales con los que llegaron de la nube, sin volver a subirlos. */
export function reemplazarDesdeNube(d: Datos) {
  escribir({ ...VACIO, ...d }, { notificar: false });
}

export function alCambiarDatos(fn: (d: Datos) => void) {
  observadores.add(fn);
  return () => observadores.delete(fn);
}

function subscribe(l: () => void) {
  listeners.add(l);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      l();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", onStorage);
  };
}

/** Devuelve null durante el render del servidor y la hidratación; después, los datos guardados. */
export function useDatos(): Datos | null {
  return useSyncExternalStore(subscribe, leer, () => null);
}

export function guardarPerfil(perfil: Perfil) {
  escribir({ ...leer(), perfil });
}

export function guardarHabitos(habitos: Habitos) {
  escribir({ ...leer(), habitos });
}

export function guardarMenu(menu: MenuGuardado | null) {
  escribir({ ...leer(), menu });
}

export function guardarEntrenamiento(entrenamiento: PlanEntreno | null) {
  escribir({ ...leer(), entrenamiento });
}

// ---------------------------------------------------------------- Mi progreso

const registroActual = () => ({ ...REGISTRO_VACIO, ...(leer().registro ?? {}) });

/** Actualiza el registro de un día (se combina con lo que ya había). */
export function actualizarDia(fecha: string, cambios: Partial<RegistroDia>) {
  const r = registroActual();
  const dia = { ...(r.dias[fecha] ?? {}), ...cambios };
  escribir({ ...leer(), registro: { ...r, dias: { ...r.dias, [fecha]: dia } } });
}

/** Guarda peso y/o cintura de una fecha; lo que no venga se conserva de lo que ya había ese día. */
export function guardarMedida(m: Medida) {
  const r = registroActual();
  const previa = r.medidas.find((x) => x.fecha === m.fecha);
  const completa: Medida = { ...previa, ...m };
  const medidas = [...r.medidas.filter((x) => x.fecha !== m.fecha), completa].sort((a, b) => a.fecha.localeCompare(b.fecha));
  const datos = leer();
  // Si es el peso más reciente, también actualiza el perfil: el IMC, el plan y las porciones usan el peso actual.
  const ultimoPeso = medidas.filter((x) => x.pesoKg).at(-1);
  const perfil = datos.perfil && m.pesoKg && ultimoPeso?.fecha === m.fecha ? { ...datos.perfil, pesoKg: m.pesoKg } : datos.perfil;
  escribir({ ...datos, perfil, registro: { ...r, medidas } });
}

export function borrarMedida(fecha: string) {
  const r = registroActual();
  escribir({ ...leer(), registro: { ...r, medidas: r.medidas.filter((x) => x.fecha !== fecha) } });
}

export function guardarTratamiento(t: Tratamiento) {
  const r = registroActual();
  const existe = r.tratamientos.some((x) => x.id === t.id);
  const tratamientos = existe ? r.tratamientos.map((x) => (x.id === t.id ? t : x)) : [...r.tratamientos, t];
  escribir({ ...leer(), registro: { ...r, tratamientos } });
}

export function borrarTratamiento(id: string) {
  const r = registroActual();
  escribir({ ...leer(), registro: { ...r, tratamientos: r.tratamientos.filter((x) => x.id !== id) } });
}

export function guardarRevision(lunes: string, revision: RevisionSemana) {
  const r = registroActual();
  // Se conservan las últimas 26 semanas de revisiones.
  const revisiones = Object.fromEntries(
    Object.entries({ ...(r.revisiones ?? {}), [lunes]: revision })
      .sort(([a], [b]) => b.localeCompare(a))
      .slice(0, 26),
  );
  escribir({ ...leer(), registro: { ...r, revisiones } });
}

/** Guarda (o borra, con null) la conexión con Oura. Al desconectar se conservan los datos que ya se leyeron. */
export function guardarConexionOura(conexion: ConexionDispositivo | null) {
  const r = registroActual();
  const dispositivos = { ...(r.dispositivos ?? {}) };
  if (conexion) dispositivos.oura = conexion;
  else delete dispositivos.oura;
  escribir({ ...leer(), registro: { ...r, dispositivos } });
}

/** Aplica lo que leyó el dispositivo (reemplaza solo la parte del dispositivo de cada día) y actualiza la conexión. */
export function aplicarDatosReloj(dias: Record<string, DatosReloj>, conexion: ConexionDispositivo) {
  const r = registroActual();
  const nuevos = { ...r.dias };
  for (const [fecha, reloj] of Object.entries(dias)) nuevos[fecha] = { ...(nuevos[fecha] ?? {}), reloj };
  // El expediente en la nube tiene un tamaño máximo: los datos del dispositivo se conservan 400 días.
  const limite = new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10);
  for (const [fecha, dia] of Object.entries(nuevos)) {
    if (fecha >= limite || !dia.reloj) continue;
    const resto = { ...dia };
    delete resto.reloj;
    if (Object.keys(resto).length) nuevos[fecha] = resto;
    else delete nuevos[fecha];
  }
  escribir({ ...leer(), registro: { ...r, dias: nuevos, dispositivos: { ...(r.dispositivos ?? {}), oura: conexion } } });
}

/** Agrega o reemplaza los valores de un estudio en una fecha; un valor `null` borra ese análisis del estudio. */
export function guardarMediciones(fecha: string, valores: Record<string, number | null>) {
  const actuales = leer().mediciones.filter((m) => !(m.fecha === fecha && m.clave in valores));
  const nuevas: Medicion[] = Object.entries(valores)
    .filter((par): par is [string, number] => par[1] !== null)
    .map(([clave, valor]) => ({ clave, valor, fecha }));
  escribir({ ...leer(), mediciones: [...actuales, ...nuevas] });
}

export function borrarEstudio(fecha: string) {
  escribir({ ...leer(), mediciones: leer().mediciones.filter((m) => m.fecha !== fecha) });
}

export function borrarTodo() {
  escribir(VACIO);
}
