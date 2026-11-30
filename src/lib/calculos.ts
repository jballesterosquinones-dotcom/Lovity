import { BIOMARCADOR_POR_CLAVE, type Biomarcador, type Tramo } from "@/data/biomarcadores";
import { SECCIONES } from "@/data/cuestionario";
import { GUIAS, type Guia, type Urgencia } from "@/data/guias";
import type { Estado, Habitos, Medicion, Perfil, Sexo } from "@/lib/tipos";

export function edadEnAnios(fechaNacimiento: string, hoy = new Date()): number {
  const n = new Date(fechaNacimiento + "T00:00:00");
  let edad = hoy.getFullYear() - n.getFullYear();
  const m = hoy.getMonth() - n.getMonth();
  if (m < 0 || (m === 0 && hoy.getDate() < n.getDate())) edad--;
  return edad;
}

export function imc(perfil: Perfil): number {
  const m = perfil.estaturaCm / 100;
  return perfil.pesoKg / (m * m);
}

export function estadoImc(valor: number): { estado: Estado; etiqueta: string } {
  if (valor < 18.5) return { estado: "warn", etiqueta: "Bajo peso" };
  if (valor < 25) return { estado: "ok", etiqueta: "Peso saludable" };
  if (valor < 30) return { estado: "warn", etiqueta: "Sobrepeso" };
  return { estado: "risk", etiqueta: "Obesidad" };
}

export function tramosDe(b: Biomarcador, sexo: Sexo): Tramo[] {
  return typeof b.tramos === "function" ? b.tramos(sexo) : b.tramos;
}

export function evaluarBiomarcador(b: Biomarcador, valor: number, sexo: Sexo): Tramo {
  const tramos = tramosDe(b, sexo);
  return tramos.find((t) => t.hasta === undefined || valor < t.hasta) ?? tramos[tramos.length - 1];
}

/** Whether an out-of-range value sits above or below the normal band; null when it is in range. */
export function direccionFueraDeRango(b: Biomarcador, valor: number, sexo: Sexo): "alto" | "bajo" | null {
  // Sex-dependent ranges are rebuilt on every call, so locate the band within this same array.
  const tramos = tramosDe(b, sexo);
  const i = tramos.findIndex((t) => t.hasta === undefined || valor < t.hasta);
  const idx = i === -1 ? tramos.length - 1 : i;
  if (tramos[idx].estado === "ok") return null;
  const primerOk = tramos.findIndex((t) => t.estado === "ok");
  return idx < primerOk ? "bajo" : "alto";
}

/** Guidance for an out-of-range value; every biomarker gets at least a generic one. */
export function guiaDe(b: Biomarcador, valor: number, sexo: Sexo): Guia | null {
  const dir = direccionFueraDeRango(b, valor, sexo);
  if (!dir) return null;
  const especifica = GUIAS[b.clave]?.[dir]?.(valor, sexo);
  if (especifica) return especifica;
  const grave = evaluarBiomarcador(b, valor, sexo).estado === "risk";
  return {
    urgencia: grave ? "pronto" : "rutina",
    texto: `Tu valor está ${dir === "alto" ? "por arriba" : "por debajo"} del rango normal. Tu médico puede interpretarlo junto con el resto de tus estudios.`,
  };
}

const PESO_URGENCIA: Record<Urgencia, number> = { rutina: 0, pronto: 1, urgente: 2 };

/** Out-of-range values that warrant seeing a doctor soon ("pronto" or "urgente"), most urgent first. */
export function valoresParaMedico(valores: Record<string, ValorActual>, sexo: Sexo) {
  return Object.values(valores)
    .map((v) => {
      const b = BIOMARCADOR_POR_CLAVE[v.clave];
      const g = b ? guiaDe(b, v.valor, sexo) : null;
      return g && g.urgencia !== "rutina" ? { b, v, g } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, c) => PESO_URGENCIA[c.g.urgencia] - PESO_URGENCIA[a.g.urgencia]);
}

/** eGFR with the race-free CKD-EPI 2021 equation (creatinine in mg/dL). */
export function tfgeCkdEpi2021(creatinina: number, edad: number, sexo: Sexo): number {
  const k = sexo === "F" ? 0.7 : 0.9;
  const a = sexo === "F" ? -0.241 : -0.302;
  const r = creatinina / k;
  return 142 * Math.min(r, 1) ** a * Math.max(r, 1) ** -1.2 * 0.9938 ** edad * (sexo === "F" ? 1.012 : 1);
}

export type ValorActual = { clave: string; valor: number; fecha: string; calculado?: boolean };

/**
 * Latest value per biomarker. eGFR is derived from creatinine when the lab didn't report it.
 */
export function valoresActuales(mediciones: Medicion[], perfil: Perfil | null): Record<string, ValorActual> {
  const out: Record<string, ValorActual> = {};
  for (const m of mediciones) {
    const prev = out[m.clave];
    if (!prev || m.fecha > prev.fecha) out[m.clave] = { ...m };
  }
  const cr = out.creatinina;
  if (cr && perfil && (!out.tfge || out.tfge.fecha < cr.fecha)) {
    const edad = edadEnAnios(perfil.fechaNacimiento, new Date(cr.fecha + "T00:00:00"));
    out.tfge = { clave: "tfge", valor: Math.round(tfgeCkdEpi2021(cr.valor, edad, perfil.sexo)), fecha: cr.fecha, calculado: true };
  }
  return out;
}

/** The 9 blood markers PhenoAge needs (Levine et al., Aging 2018). */
export const CLAVES_PHENOAGE = [
  "albumina",
  "creatinina",
  "glucosa",
  "pcr",
  "linfocitos_pct",
  "vcm",
  "rdw",
  "fosfatasa_alcalina",
  "leucocitos",
] as const;

export type ResultadoPhenoAge =
  | { ok: true; edadBiologica: number; edadCronologica: number; diferencia: number }
  | { ok: false; faltan: string[] };

/**
 * PhenoAge (Levine 2018). Inputs are converted from conventional lab units to the model's:
 * albumin g/L, creatinine µmol/L, glucose mmol/L, CRP ln(mg/dL).
 */
export function phenoAge(valores: Record<string, ValorActual>, perfil: Perfil): ResultadoPhenoAge {
  const faltan = CLAVES_PHENOAGE.filter((c) => valores[c] === undefined);
  if (faltan.length) return { ok: false, faltan: faltan.map((c) => BIOMARCADOR_POR_CLAVE[c].nombre) };

  const v = (c: (typeof CLAVES_PHENOAGE)[number]) => valores[c].valor;
  // Age at the date of the most recent of these tests.
  const fecha = CLAVES_PHENOAGE.map((c) => valores[c].fecha).sort().at(-1)!;
  const edad = edadEnAnios(perfil.fechaNacimiento, new Date(fecha + "T00:00:00"));

  const xb =
    -19.9067 -
    0.0336 * (v("albumina") * 10) +
    0.0095 * (v("creatinina") * 88.4) +
    0.1953 * (v("glucosa") / 18.016) +
    0.0954 * Math.log(Math.max(v("pcr"), 0.01) / 10) -
    0.012 * v("linfocitos_pct") +
    0.0268 * v("vcm") +
    0.3306 * v("rdw") +
    0.00188 * v("fosfatasa_alcalina") +
    0.0554 * v("leucocitos") +
    0.0804 * edad;
  const g = 0.0076927;
  const mortalidad = 1 - Math.exp((-Math.exp(xb) * (Math.exp(120 * g) - 1)) / g);
  const edadBiologica = 141.50225 + Math.log(-0.00553 * Math.log(1 - mortalidad)) / 0.090165;

  return { ok: true, edadBiologica, edadCronologica: edad, diferencia: edadBiologica - edad };
}

export type PuntajeSeccion = { id: string; nombre: string; puntaje: number; estado: Estado; etiqueta: string };

export function puntajesHabitos(habitos: Habitos): PuntajeSeccion[] {
  return SECCIONES.map((s) => {
    const puntos = s.preguntas
      .filter((p) => !p.informativa)
      .map((p) => p.opciones.find((o) => o.id === habitos[p.id])?.puntos)
      .filter((x): x is number => x !== undefined);
    const puntaje = puntos.length ? puntos.reduce((a, b) => a + b, 0) / puntos.length : 0;
    const [estado, etiqueta]: [Estado, string] =
      puntaje >= 4 ? ["ok", "Bien"] : puntaje >= 2.75 ? ["warn", "Se puede mejorar"] : ["risk", "Necesita atención"];
    return { id: s.id, nombre: s.nombre, puntaje, estado, etiqueta };
  });
}

/** Parses user input accepting both "5.6" and "5,6". */
export function parseNumero(texto: string): number | undefined {
  const n = Number(texto.trim().replace(",", "."));
  return texto.trim() === "" || Number.isNaN(n) ? undefined : n;
}

export function fechaLarga(fecha: string): string {
  return new Date(fecha + "T00:00:00").toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
}

export function hoyISO(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

/** "1 valor" / "3 valores". */
export const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;

export function formatoNumero(n: number, decimales = 1): string {
  return n.toLocaleString("es-MX", { maximumFractionDigits: decimales });
}
