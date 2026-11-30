import { CARDIO, MOVILIDAD } from "./cardio-movilidad";
import { FUERZA } from "./fuerza";
import type { Ejercicio } from "./tipos";

export const EJERCICIOS: Ejercicio[] = [...FUERZA, ...CARDIO, ...MOVILIDAD];

export const EJERCICIO_POR_ID: Record<string, Ejercicio> = Object.fromEntries(EJERCICIOS.map((e) => [e.id, e]));

/** Búsqueda en YouTube para ver la técnica (no es un video específico, así nunca apunta a algo inexistente). */
export const urlComoSeHace = (e: Ejercicio) => `https://www.youtube.com/results?search_query=${encodeURIComponent(`cómo hacer ${e.nombre} técnica correcta`)}`;
