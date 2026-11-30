import type { DatosReloj } from "@/lib/registro";

/**
 * Anillo Oura (API v2): convierte sus resúmenes diarios a nuestro formato. Se usa en el servidor (/api/oura) y en
 * las pruebas; no contiene llaves ni llamadas a la red.
 */

// Solo lo necesario: resúmenes diarios (actividad, sueño, recuperación) y entrenamientos.
export const OURA_PERMISOS = ["daily", "workout"];

type Actividad = { day: string; steps?: number | null; high_activity_time?: number | null; medium_activity_time?: number | null };
type PeriodoSueno = { day: string; type?: string | null; total_sleep_duration?: number | null; lowest_heart_rate?: number | null; average_hrv?: number | null };
type Recuperacion = { day: string; score?: number | null };
type Entreno = { day: string; start_datetime: string; end_datetime: string };

export type RespuestasOura = { actividad: Actividad[]; sueno: PeriodoSueno[]; recuperacion: Recuperacion[]; entrenos: Entreno[] };

// Periodos que cuentan como sueño real (se excluyen los borrados y las siestas que la persona rechazó).
const TIPOS_SUENO = new Set(["long_sleep", "sleep", "late_nap"]);

const numero = (x: unknown): number | undefined => (typeof x === "number" && Number.isFinite(x) ? x : undefined);
const fechaValida = (d: unknown): d is string => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);

/** Un resumen por día (AAAA-MM-DD) con lo que haya medido el anillo. */
export function normalizarOura(r: RespuestasOura): Record<string, DatosReloj> {
  const dias: Record<string, DatosReloj> = {};
  const dia = (f: string) => (dias[f] ??= { fuente: "oura" });

  for (const a of r.actividad) {
    if (!fechaValida(a.day)) continue;
    const d = dia(a.day);
    const pasos = numero(a.steps);
    if (pasos !== undefined) d.pasos = Math.round(pasos);
    const activo = (numero(a.high_activity_time) ?? 0) + (numero(a.medium_activity_time) ?? 0);
    if (numero(a.high_activity_time) !== undefined || numero(a.medium_activity_time) !== undefined) d.minutosActivos = Math.round(activo / 60);
  }

  // Sueño: se suman los periodos del día; el pulso y la variabilidad salen del periodo principal (el más largo).
  const porDia = new Map<string, PeriodoSueno[]>();
  for (const s of r.sueno) {
    if (!fechaValida(s.day) || !TIPOS_SUENO.has(s.type ?? "") || !numero(s.total_sleep_duration)) continue;
    porDia.set(s.day, [...(porDia.get(s.day) ?? []), s]);
  }
  for (const [f, periodos] of porDia) {
    const d = dia(f);
    const segundos = periodos.reduce((t, p) => t + (numero(p.total_sleep_duration) ?? 0), 0);
    d.suenoH = Math.round((segundos / 3600) * 10) / 10;
    const principal = [...periodos].sort((a, b) => (numero(b.total_sleep_duration) ?? 0) - (numero(a.total_sleep_duration) ?? 0))[0];
    const fc = numero(principal.lowest_heart_rate);
    const vfc = numero(principal.average_hrv);
    if (fc) d.fcReposo = Math.round(fc);
    if (vfc) d.vfc = Math.round(vfc);
  }

  for (const x of r.recuperacion) {
    const score = numero(x.score);
    if (fechaValida(x.day) && score !== undefined) dia(x.day).recuperacion = Math.round(score);
  }

  for (const e of r.entrenos) {
    if (!fechaValida(e.day)) continue;
    const minutos = Math.max(0, Math.round((Date.parse(e.end_datetime) - Date.parse(e.start_datetime)) / 60_000));
    const d = dia(e.day);
    d.entrenos = (d.entrenos ?? 0) + 1;
    d.minutosEntreno = (d.minutosEntreno ?? 0) + (Number.isFinite(minutos) ? minutos : 0);
  }
  return dias;
}
