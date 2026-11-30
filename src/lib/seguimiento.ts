import { BIOMARCADOR_POR_CLAVE, type Biomarcador } from "@/data/biomarcadores";
import { CLAVES_PHENOAGE, evaluarBiomarcador, guiaDe, tramosDe, valoresActuales } from "@/lib/calculos";
import type { Datos, Medicion, Sexo } from "@/lib/tipos";

/** Relative distance from a value to its normal band (0 = in range). */
export function distanciaARango(b: Biomarcador, valor: number, sexo: Sexo): number {
  const tramos = tramosDe(b, sexo);
  const i0 = tramos.findIndex((t) => t.estado === "ok");
  let i1 = i0;
  while (i1 + 1 < tramos.length && tramos[i1 + 1].estado === "ok") i1++;
  const lo = i0 === 0 ? -Infinity : tramos[i0 - 1].hasta!;
  const hi = tramos[i1].hasta ?? Infinity;
  if (valor < lo) return (lo - valor) / Math.abs(lo || 1);
  if (valor > hi) return (valor - hi) / Math.abs(hi || 1);
  return 0;
}

export type Tendencia = "mejoro" | "empeoro" | "igual";

export type Cambio = { b: Biomarcador; antes: Medicion; ahora: Medicion; tendencia: Tendencia; /** Both values within the normal band. */ enRango: boolean };

/** Each biomarker's latest value against its previous one. */
export function cambiosEntreEstudios(datos: Datos): Cambio[] {
  const sexo = datos.perfil?.sexo;
  if (!sexo) return [];
  const porClave = new Map<string, Medicion[]>();
  for (const m of datos.mediciones) porClave.set(m.clave, [...(porClave.get(m.clave) ?? []), m]);
  const out: Cambio[] = [];
  for (const [clave, lista] of porClave) {
    const b = BIOMARCADOR_POR_CLAVE[clave];
    if (!b || lista.length < 2) continue;
    const [ahora, antes] = [...lista].sort((a, c) => c.fecha.localeCompare(a.fecha));
    const d0 = distanciaARango(b, antes.valor, sexo);
    const d1 = distanciaARango(b, ahora.valor, sexo);
    const tendencia: Tendencia = d1 < d0 - 0.01 ? "mejoro" : d1 > d0 + 0.01 ? "empeoro" : "igual";
    out.push({ b, antes, ahora, tendencia, enRango: d0 === 0 && d1 === 0 });
  }
  const orden: Record<Tendencia, number> = { empeoro: 0, mejoro: 1, igual: 2 };
  return out.sort((a, c) => orden[a.tendencia] - orden[c.tendencia]);
}

export type ProximoEstudio = {
  fecha: string; // YYYY-MM-DD
  meses: number;
  motivo: string;
  /** Tests to include next time. */
  incluir: string[];
  vencido: boolean;
};

/** Core panel that makes the most of the app (biological age + cardiometabolic risk). */
export const PANEL_BASICO = [...CLAVES_PHENOAGE, "hba1c", "colesterol_total", "ldl", "hdl", "trigliceridos", "alt", "vitamina_d", "ferritina"];

/** When to repeat blood work: sooner the more out-of-range values there are and the more serious they are. */
export function proximoEstudio(datos: Datos, hoy = new Date()): ProximoEstudio | null {
  const perfil = datos.perfil;
  if (!perfil || datos.mediciones.length === 0) return null;
  const ultima = datos.mediciones.map((m) => m.fecha).sort().at(-1)!;
  const valores = valoresActuales(datos.mediciones, perfil);

  let meses = 12;
  let motivo = "Todos tus valores están en rango: basta con un estudio al año.";
  const fuera: string[] = [];
  for (const v of Object.values(valores)) {
    const b = BIOMARCADOR_POR_CLAVE[v.clave];
    if (!b) continue;
    const estado = evaluarBiomarcador(b, v.valor, perfil.sexo).estado;
    if (estado === "ok") continue;
    fuera.push(b.nombre.split(" (")[0]);
    const g = guiaDe(b, v.valor, perfil.sexo);
    if (g && g.urgencia !== "rutina" && meses > 1) {
      meses = 1;
      motivo = "Tienes valores que conviene confirmar pronto con tu médico.";
    } else if (estado === "risk" && meses > 3) {
      meses = 3;
      motivo = "Tienes valores en rango de prioridad: repetirlos en 3 meses te dice si tus cambios están funcionando.";
    } else if (meses > 6) {
      meses = 6;
      motivo = "Tienes valores que requieren atención: repítelos en 6 meses para ver tu avance.";
    }
  }

  const f = new Date(ultima + "T00:00:00");
  const diaOriginal = f.getDate();
  f.setDate(1);
  f.setMonth(f.getMonth() + meses);
  f.setDate(Math.min(diaOriginal, new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate()));
  const fecha = `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, "0")}-${String(f.getDate()).padStart(2, "0")}`;
  const faltantes = PANEL_BASICO.filter((c) => !valores[c]).map((c) => BIOMARCADOR_POR_CLAVE[c].nombre.split(" (")[0]);
  return { fecha, meses, motivo, incluir: [...new Set([...fuera, ...faltantes])], vencido: f < hoy };
}

/** Calendar file (.ics) for an all-day reminder. */
export function archivoCalendario(p: ProximoEstudio): string {
  const d = p.fecha.replaceAll("-", "");
  const sig = new Date(p.fecha + "T00:00:00");
  sig.setDate(sig.getDate() + 1);
  const fin = `${sig.getFullYear()}${String(sig.getMonth() + 1).padStart(2, "0")}${String(sig.getDate()).padStart(2, "0")}`;
  const texto = `Incluir: ${p.incluir.join(", ")}`.replace(/[,;]/g, (c) => "\\" + c);
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//EleviaMD//Recordatorio//ES",
    "BEGIN:VEVENT",
    `UID:estudio-${d}@eleviamd`,
    `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, "").slice(0, 15)}Z`,
    `DTSTART;VALUE=DATE:${d}`,
    `DTEND;VALUE=DATE:${fin}`,
    "SUMMARY:Repetir estudios de laboratorio (EleviaMD)",
    `DESCRIPTION:${texto}`,
    "BEGIN:VALARM",
    "TRIGGER:-P7D",
    "ACTION:DISPLAY",
    "DESCRIPTION:En una semana: estudios de laboratorio",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}
