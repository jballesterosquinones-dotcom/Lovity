import { cliente } from "@/lib/nube";

/**
 * Programa de control de diabetes y prediabetes. Métricas según el consenso internacional de monitoreo continuo de
 * glucosa (tiempo en rango 70–180 mg/dL >70%, debajo de 70 <4%, debajo de 54 <1%, variabilidad ≤36%, 14 días de datos)
 * y chequeos periódicos según los Estándares de Atención de la ADA. Todo en mg/dL.
 */

// ---------------------------------------------------------------- Catálogos

export type TipoDiabetes = "prediabetes" | "tipo1" | "tipo2" | "gestacional" | "lada" | "otra";
export const TIPOS: Record<TipoDiabetes, string> = {
  prediabetes: "Prediabetes / resistencia a la insulina",
  tipo1: "Diabetes tipo 1",
  tipo2: "Diabetes tipo 2",
  gestacional: "Diabetes gestacional",
  lada: "Diabetes LADA (autoinmune del adulto)",
  otra: "Otro tipo de diabetes",
};
export const TRATAMIENTOS: Record<string, string> = {
  estilo_vida: "Alimentación y ejercicio",
  metformina: "Metformina",
  sulfonilurea: "Sulfonilurea (glibenclamida, glimepirida)",
  isglt2: "iSGLT2 (empagliflozina, dapagliflozina)",
  idpp4: "iDPP-4 (sitagliptina, linagliptina)",
  glp1: "GLP-1 / GIP (semaglutida, tirzepatida)",
  insulina_basal: "Insulina basal (glargina, degludec)",
  insulina_rapida: "Insulina rápida en comidas",
  bomba: "Bomba de insulina / páncreas artificial",
};
export const DISPOSITIVOS = { glucometro: "Glucómetro (tiras)", libre: "Sensor FreeStyle Libre", dexcom: "Sensor Dexcom", otro: "Otro sensor", ninguno: "Aún no mido en casa" } as const;
export type Dispositivo = keyof typeof DISPOSITIVOS;

export const MOMENTOS: Record<string, string> = {
  ayuno: "En ayunas",
  antes_comida: "Antes de comer",
  despues_comida: "2 h después de comer",
  antes_dormir: "Antes de dormir",
  madrugada: "Madrugada",
  otro: "Otro momento",
  sensor: "Sensor",
};
export const TIPOS_INSULINA: Record<string, string> = { basal: "Basal (lenta)", rapida: "Rápida (comida o corrección)", mixta: "Mixta" };

export type TipoRegistro = "glucosa" | "insulina" | "carbohidratos" | "cetonas" | "hipoglucemia";
export type Registro = { id: number; user_id: string; fecha: string; tipo: TipoRegistro; valor: number; detalle: string; fuente: "manual" | "libre" | "dexcom" | "otro"; nota: string };

export type PerfilDiabetes = {
  user_id: string;
  tipo: TipoDiabetes;
  diagnostico: number | null;
  tratamientos: string[];
  dispositivo: Dispositivo;
  meta_min: number;
  meta_max: number;
  meta_ayuno_max: number;
  meta_post_max: number;
  meta_hba1c: number;
  metas_por: string | null;
  metas_nota: string;
  actualizado: string;
};
export const METAS_INICIALES = { meta_min: 70, meta_max: 180, meta_ayuno_max: 130, meta_post_max: 180, meta_hba1c: 7 };
export const esDiabetes = (t: TipoDiabetes) => t !== "prediabetes";
export const usaInsulina = (p: Pick<PerfilDiabetes, "tipo" | "tratamientos">) => p.tipo === "tipo1" || p.tipo === "lada" || p.tratamientos.some((t) => t.startsWith("insulina") || t === "bomba");

/** Chequeos periódicos (meses entre uno y otro; 0 = una sola vez). Fuente: Estándares de Atención de la ADA. */
export type Chequeo = { clave: string; nombre: string; porque: string; meses: number; mesesPrediabetes?: number; soloDiabetes?: boolean };
export const CHEQUEOS: Chequeo[] = [
  { clave: "hba1c", nombre: "Hemoglobina glucosilada (HbA1c)", porque: "Promedio de glucosa de 3 meses; cada 3 meses si no estás en meta o cambió tu tratamiento.", meses: 3, mesesPrediabetes: 12 },
  { clave: "presion", nombre: "Presión arterial", porque: "Meta habitual <130/80. Se revisa en cada consulta.", meses: 3, mesesPrediabetes: 6 },
  { clave: "lipidos", nombre: "Perfil de lípidos", porque: "Colesterol y triglicéridos: el corazón es la principal complicación de la diabetes.", meses: 12 },
  { clave: "rinon", nombre: "Función renal (albúmina en orina y TFGe)", porque: "Detecta daño al riñón años antes de que dé síntomas.", meses: 12, soloDiabetes: true },
  { clave: "ojos", nombre: "Examen de retina (fondo de ojo)", porque: "La retinopatía no duele al inicio; se detecta con una revisión anual.", meses: 12, soloDiabetes: true },
  { clave: "pies", nombre: "Revisión completa de pies", porque: "Sensibilidad, pulsos y piel: previene úlceras y amputaciones.", meses: 12, soloDiabetes: true },
  { clave: "dental", nombre: "Revisión dental", porque: "La enfermedad de encías empeora el control de la glucosa.", meses: 12, soloDiabetes: true },
  { clave: "nutricion", nombre: "Consulta de nutrición", porque: "Ajustar el plan de alimentación a tu tratamiento y metas.", meses: 6 },
  { clave: "educacion", nombre: "Educación en diabetes", porque: "Sesión con educador: hipoglucemia, días de enfermedad, conteo de carbohidratos.", meses: 12 },
  { clave: "influenza", nombre: "Vacuna contra influenza", porque: "Anual; la diabetes aumenta el riesgo de complicaciones por influenza.", meses: 12, soloDiabetes: true },
  { clave: "neumococo", nombre: "Vacuna neumocócica", porque: "Protege contra neumonía; se aplica una vez (refuerzo según edad).", meses: 0, soloDiabetes: true },
  { clave: "hepatitis_b", nombre: "Vacuna contra hepatitis B", porque: "Recomendada a adultos con diabetes que no la tengan.", meses: 0, soloDiabetes: true },
];
export type RegistroChequeo = { id: string; user_id: string; clave: string; fecha: string; resultado: string; autor: string | null; creado: string };
export type EstadoChequeo = { chequeo: Chequeo; ultimo: RegistroChequeo | null; proximo: string | null; estado: "al_dia" | "por_vencer" | "vencido" | "pendiente" };

const sumarMeses = (f: string, m: number) => {
  const d = new Date(`${f}T12:00:00`);
  d.setMonth(d.getMonth() + m);
  return d.toISOString().slice(0, 10);
};
const hoy = () => new Date(Date.now() - 6 * 3600_000).toISOString().slice(0, 10);

export function estadoChequeos(tipo: TipoDiabetes, registros: RegistroChequeo[]): EstadoChequeo[] {
  const h = hoy();
  const en30 = new Date(Date.parse(`${h}T12:00:00`) + 30 * 86_400_000).toISOString().slice(0, 10);
  return CHEQUEOS.filter((c) => esDiabetes(tipo) || !c.soloDiabetes).map((chequeo) => {
    const ultimo = registros.filter((r) => r.clave === chequeo.clave).sort((a, b) => b.fecha.localeCompare(a.fecha))[0] ?? null;
    const meses = !esDiabetes(tipo) && chequeo.mesesPrediabetes ? chequeo.mesesPrediabetes : chequeo.meses;
    if (!ultimo) return { chequeo, ultimo, proximo: null, estado: "pendiente" };
    if (meses === 0) return { chequeo, ultimo, proximo: null, estado: "al_dia" };
    const proximo = sumarMeses(ultimo.fecha, meses);
    return { chequeo, ultimo, proximo, estado: proximo < h ? "vencido" : proximo <= en30 ? "por_vencer" : "al_dia" };
  });
}

// ---------------------------------------------------------------- Métricas

export type Bandas = { muy_bajo: number; bajo: number; rango: number; alto: number; muy_alto: number };
export type Metricas = {
  lecturas: number;
  dias: number;
  sensor: boolean;
  suficiencia: number | null; // % de lecturas esperadas del sensor (cada 15 min)
  promedio: number | null;
  de: number | null;
  cv: number | null;
  gmi: number | null;
  bandas: Bandas; // % del tiempo (o de lecturas)
  hipos: number; // episodios <70
  hiposSeveras: number; // episodios <54
  ayuno: number | null;
  despues: number | null;
  enMetaAyuno: number | null;
};

const promedio = (xs: number[]) => (xs.length ? xs.reduce((s, x) => s + x, 0) / xs.length : null);

/** Métricas del periodo (por defecto los últimos 14 días, como pide el consenso). */
export function metricas(registros: Registro[], perfil: Pick<PerfilDiabetes, "meta_min" | "meta_max" | "meta_ayuno_max">, dias = 14, ahora = Date.now()): Metricas {
  const desde = ahora - dias * 86_400_000;
  const g = registros.filter((r) => r.tipo === "glucosa" && Date.parse(r.fecha) >= desde).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const valores = g.map((r) => Number(r.valor));
  const n = valores.length;
  const prom = promedio(valores);
  const de = prom !== null && n > 1 ? Math.sqrt(valores.reduce((s, x) => s + (x - prom) ** 2, 0) / (n - 1)) : null;
  const pct = (f: (v: number) => boolean) => (n ? Math.round((valores.filter(f).length / n) * 1000) / 10 : 0);
  const sensor = g.filter((r) => r.fuente !== "manual").length > n / 2;
  // Episodios: lecturas bajas consecutivas cuentan como uno; se separan si pasan 30 min sin estar bajo.
  const episodios = (umbral: number) => {
    let cuenta = 0;
    let ultimo = -Infinity;
    for (const r of g) {
      if (Number(r.valor) < umbral) {
        const t = Date.parse(r.fecha);
        if (t - ultimo > 30 * 60_000) cuenta++;
        ultimo = t;
      }
    }
    return cuenta;
  };
  const ayunos = g.filter((r) => r.detalle === "ayuno").map((r) => Number(r.valor));
  const despues = g.filter((r) => r.detalle === "despues_comida").map((r) => Number(r.valor));
  const r0 = (x: number | null, d = 0) => (x === null ? null : Math.round(x * 10 ** d) / 10 ** d);
  return {
    lecturas: n,
    dias,
    sensor,
    suficiencia: sensor ? Math.min(100, Math.round((g.filter((r) => r.fuente !== "manual").length / (dias * 96)) * 100)) : null,
    promedio: r0(prom),
    de: r0(de),
    cv: prom && de ? r0((de / prom) * 100, 1) : null,
    gmi: prom ? r0(3.31 + 0.02392 * prom, 1) : null,
    bandas: {
      muy_bajo: pct((v) => v < 54),
      bajo: pct((v) => v >= 54 && v < perfil.meta_min),
      rango: pct((v) => v >= perfil.meta_min && v <= perfil.meta_max),
      alto: pct((v) => v > perfil.meta_max && v <= 250),
      muy_alto: pct((v) => v > 250),
    },
    hipos: episodios(70),
    hiposSeveras: episodios(54),
    ayuno: r0(promedio(ayunos)),
    despues: r0(promedio(despues)),
    enMetaAyuno: ayunos.length ? Math.round((ayunos.filter((v) => v >= 70 && v <= perfil.meta_ayuno_max).length / ayunos.length) * 100) : null,
  };
}

/** Perfil ambulatorio de glucosa (AGP): percentiles 5, 25, 50, 75 y 95 por hora del día (hora del centro de México). */
export type PuntoAgp = { hora: number; p5: number; p25: number; p50: number; p75: number; p95: number; n: number };
export function perfilAgp(registros: Registro[], dias = 14, ahora = Date.now()): PuntoAgp[] {
  const desde = ahora - dias * 86_400_000;
  const porHora: number[][] = Array.from({ length: 24 }, () => []);
  for (const r of registros) {
    if (r.tipo !== "glucosa" || Date.parse(r.fecha) < desde) continue;
    const hora = new Date(Date.parse(r.fecha) - 6 * 3600_000).getUTCHours();
    porHora[hora].push(Number(r.valor));
  }
  const p = (xs: number[], q: number) => {
    const i = (xs.length - 1) * q;
    const a = Math.floor(i);
    return Math.round(xs[a] + (xs[Math.min(a + 1, xs.length - 1)] - xs[a]) * (i - a));
  };
  return porHora.flatMap((xs, hora) => {
    if (xs.length < 3) return [];
    const s = [...xs].sort((a, b) => a - b);
    return [{ hora, p5: p(s, 0.05), p25: p(s, 0.25), p50: p(s, 0.5), p75: p(s, 0.75), p95: p(s, 0.95), n: s.length }];
  });
}

// ---------------------------------------------------------------- Alertas para el paciente

export type AvisoDiabetes = { id: string; nivel: "risk" | "warn" | "info"; titulo: string; detalle: string };
export function avisos(perfil: PerfilDiabetes, registros: Registro[], m: Metricas, ahora = Date.now()): AvisoDiabetes[] {
  const salida: AvisoDiabetes[] = [];
  const glucosas = registros.filter((r) => r.tipo === "glucosa").sort((a, b) => b.fecha.localeCompare(a.fecha));
  const ultima = glucosas[0];
  const reciente = ultima && ahora - Date.parse(ultima.fecha) < 12 * 3600_000;
  if (reciente && ultima.valor < 54)
    salida.push({ id: "muy-baja", nivel: "risk", titulo: `Glucosa muy baja: ${ultima.valor} mg/dL`, detalle: "Toma 15 g de azúcar rápida ya (½ vaso de jugo o 3–4 tabletas de glucosa) y avisa a alguien. Si no puedes tragar o estás confundido, llamen al 911." });
  else if (reciente && ultima.valor < perfil.meta_min)
    salida.push({ id: "baja", nivel: "warn", titulo: `Glucosa baja: ${ultima.valor} mg/dL`, detalle: "Regla 15-15: toma 15 g de azúcar rápida, espera 15 minutos y vuelve a medir. Repite hasta pasar de 70 y luego come algo." });
  else if (reciente && ultima.valor > 250)
    salida.push({
      id: "alta",
      nivel: "warn",
      titulo: `Glucosa alta: ${ultima.valor} mg/dL`,
      detalle: usaInsulina(perfil)
        ? "Toma agua, revisa si te faltó insulina y mide cetonas. Con cetonas de 1.5 mmol/L o más, náusea o vómito, contacta a tu médico o acude a urgencias."
        : "Toma agua, camina 10–15 minutos si te sientes bien y vuelve a medir en 2 horas. Si sigue arriba de 250 o te sientes mal, escribe a tu médico.",
    });
  const cetona = registros.filter((r) => r.tipo === "cetonas").sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
  if (cetona && ahora - Date.parse(cetona.fecha) < 24 * 3600_000 && cetona.valor >= 0.6)
    salida.push({ id: "cetonas", nivel: cetona.valor >= 1.5 ? "risk" : "warn", titulo: `Cetonas ${cetona.valor} mmol/L`, detalle: cetona.valor >= 1.5 ? "Riesgo de cetoacidosis: contacta a tu médico ahora o acude a urgencias." : "Toma agua, sigue tu plan de días de enfermedad y vuelve a medir en 2 horas." });
  if (m.lecturas >= 10 && m.bandas.muy_bajo + m.bandas.bajo > 4)
    salida.push({ id: "tbr", nivel: "warn", titulo: `${Math.round((m.bandas.muy_bajo + m.bandas.bajo) * 10) / 10}% del tiempo debajo de ${perfil.meta_min}`, detalle: "La meta es menos de 4%. Tu médico ya lo ve en tu expediente; platíquenlo para ajustar tu tratamiento." });
  if (!ultima || ahora - Date.parse(ultima.fecha) > 3 * 86_400_000)
    salida.push({ id: "sin-datos", nivel: "info", titulo: "Hace más de 3 días que no registras tu glucosa", detalle: "Medir seguido es lo que permite a tu médico ajustar tu tratamiento a tiempo." });
  const ayunosAltos = glucosas.filter((r) => r.detalle === "ayuno" && ahora - Date.parse(r.fecha) < 7 * 86_400_000 && r.valor > perfil.meta_ayuno_max).length;
  if (ayunosAltos >= 3) salida.push({ id: "ayunos", nivel: "info", titulo: `${ayunosAltos} ayunos arriba de ${perfil.meta_ayuno_max} esta semana`, detalle: "Suele mejorar cenando más temprano y ligero. Tu médico puede ajustar tu medicamento nocturno." });
  return salida;
}

// ---------------------------------------------------------------- Importar datos de sensores (CSV)

export type LecturaImportada = { fecha: string; valor: number };

function filasCsv(texto: string): string[][] {
  const lineas = texto.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  const sep = [",", ";", "\t"].map((s) => [s, (lineas.slice(0, 5).join("").match(new RegExp(s === "\t" ? "\t" : `\\${s}`, "g")) ?? []).length] as const).sort((a, b) => b[1] - a[1])[0][0];
  return lineas.map((linea) => {
    const celdas: string[] = [];
    let actual = "";
    let comillas = false;
    for (const c of linea) {
      if (c === '"') comillas = !comillas;
      else if (c === sep && !comillas) {
        celdas.push(actual.trim());
        actual = "";
      } else actual += c;
    }
    celdas.push(actual.trim());
    return celdas;
  });
}

/** Convierte la fecha del archivo (hora local del dispositivo, se asume centro de México) a ISO. */
function fechaArchivo(t: string): string | null {
  t = t.trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})[T ](\d{1,2}):(\d{2})(?::(\d{2}))?/);
  if (m) return iso(new Date(`${m[1]}-${m[2]}-${m[3]}T${m[4].padStart(2, "0")}:${m[5]}:${m[6] ?? "00"}-06:00`));
  m = t.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AaPp]\.?\s?[Mm]\.?)?/);
  if (!m) return null;
  let [a, b] = [Number(m[1]), Number(m[2])];
  const ampm = m[6]?.toLowerCase().replace(/[.\s]/g, "");
  // Con AM/PM el formato es mes-día (configuración en inglés); sin AM/PM, día-mes (español). Si un número pasa de 12, manda.
  let [mes, dia] = ampm ? [a, b] : [b, a];
  if (mes > 12) [mes, dia] = [dia, mes];
  let hora = Number(m[4]);
  if (ampm === "pm" && hora < 12) hora += 12;
  if (ampm === "am" && hora === 12) hora = 0;
  a = mes;
  b = dia;
  if (a < 1 || a > 12 || b < 1 || b > 31) return null;
  return iso(new Date(`${m[3]}-${String(a).padStart(2, "0")}-${String(b).padStart(2, "0")}T${String(hora).padStart(2, "0")}:${m[5]}:00-06:00`));
}

/** Una fecha imposible (31/02, hora 25) se descarta en lugar de abortar toda la importación. */
const iso = (d: Date) => (Number.isNaN(d.getTime()) ? null : d.toISOString());

/** Lee exportaciones de LibreView (FreeStyle Libre), Dexcom Clarity o un CSV genérico con fecha y glucosa. */
export function leerCsvSensor(texto: string): { fuente: "libre" | "dexcom" | "otro"; lecturas: LecturaImportada[] } {
  const filas = filasCsv(texto);
  const i = filas.findIndex((f) => f.some((c) => /timestamp|fecha|hora|date|time/i.test(c)) && f.some((c) => /glucos|glucose/i.test(c)));
  if (i < 0) throw new Error("No encontramos columnas de fecha y glucosa en el archivo.");
  const enc = filas[i].map((c) => c.toLowerCase());
  const dexcom = enc.some((c) => c.includes("event type"));
  const libre = enc.some((c) => c.includes("record type")) || enc.some((c) => c.includes("historic glucose") || c.includes("glucosa histórica"));
  const col = (re: RegExp) => enc.findIndex((c) => re.test(c));
  const cFecha = dexcom ? col(/^timestamp/) : libre ? col(/device timestamp|marca de tiempo|fecha/) : col(/timestamp|fecha|date|time/);
  const cTipo = dexcom ? col(/event type/) : libre ? col(/record type|tipo de registro/) : -1;
  const columnasGlucosa = enc.map((c, k) => (/glucos|glucose/.test(c) && !/unit|unidad/.test(c) ? k : -1)).filter((k) => k >= 0);
  const mmol = enc.some((c) => c.includes("mmol"));
  const lecturas: LecturaImportada[] = [];
  for (const f of filas.slice(i + 1)) {
    if (dexcom && cTipo >= 0 && f[cTipo] && f[cTipo].toUpperCase() !== "EGV") continue;
    if (libre && cTipo >= 0 && !["0", "1"].includes(f[cTipo])) continue;
    const fecha = cFecha >= 0 ? fechaArchivo(f[cFecha] ?? "") : null;
    if (!fecha) continue;
    const crudo = columnasGlucosa.map((k) => f[k]).find((v) => v && v !== "");
    if (!crudo) continue;
    let valor = /^low|^bajo/i.test(crudo) ? 40 : /^high|^alto/i.test(crudo) ? 400 : Number(crudo.replace(",", "."));
    if (!Number.isFinite(valor) || valor <= 0) continue;
    if (mmol && valor < 40) valor = valor * 18;
    lecturas.push({ fecha, valor: Math.round(valor) });
  }
  if (!lecturas.length) throw new Error("El archivo no tiene lecturas de glucosa que podamos leer.");
  return { fuente: dexcom ? "dexcom" : libre ? "libre" : "otro", lecturas };
}

// ---------------------------------------------------------------- Datos

function datos<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw r.error;
  return r.data as T;
}

export async function perfilDiabetes(uid: string): Promise<PerfilDiabetes | null> {
  return datos(await cliente().from("diabetes_perfil").select("*").eq("user_id", uid).maybeSingle()) as PerfilDiabetes | null;
}

export async function guardarPerfilDiabetes(p: Partial<PerfilDiabetes> & { user_id: string }) {
  datos(await cliente().from("diabetes_perfil").upsert({ ...p, actualizado: new Date().toISOString() }));
}

/** Cambios a un perfil existente (lo usa el médico para personalizar metas). */
export async function actualizarPerfilDiabetes(uid: string, cambios: Partial<PerfilDiabetes>) {
  const r = await cliente().from("diabetes_perfil").update({ ...cambios, actualizado: new Date().toISOString() }).eq("user_id", uid).select("user_id");
  if (r.error) throw r.error;
  if (!r.data?.length) throw new Error("sin_permiso");
}

export async function registrosDiabetes(uid: string, dias = 90): Promise<Registro[]> {
  const desde = new Date(Date.now() - dias * 86_400_000).toISOString();
  const todas: Registro[] = [];
  // Con sensor son ~96 lecturas al día: se pide por páginas.
  for (let pagina = 0; pagina < 12; pagina++) {
    const filas = datos(await cliente().from("diabetes_registros").select("*").eq("user_id", uid).gte("fecha", desde).order("fecha", { ascending: false }).range(pagina * 1000, pagina * 1000 + 999)) as Registro[];
    todas.push(...filas.map((r) => ({ ...r, valor: Number(r.valor) })));
    if (filas.length < 1000) break;
  }
  return todas;
}

export async function agregarRegistro(r: Pick<Registro, "fecha" | "tipo" | "valor" | "detalle" | "nota">) {
  datos(await cliente().from("diabetes_registros").insert({ ...r, fuente: "manual" }));
}

export async function borrarRegistro(id: number) {
  datos(await cliente().from("diabetes_registros").delete().eq("id", id));
}

/** Guarda lecturas importadas; las repetidas (misma fecha y fuente) se ignoran. */
export async function importarLecturas(fuente: "libre" | "dexcom" | "otro", lecturas: LecturaImportada[]): Promise<number> {
  let total = 0;
  for (let i = 0; i < lecturas.length; i += 1000) {
    const lote = lecturas.slice(i, i + 1000).map((l) => ({ fecha: l.fecha, valor: l.valor, tipo: "glucosa", detalle: "sensor", fuente }));
    const r = await cliente().from("diabetes_registros").upsert(lote, { onConflict: "user_id,tipo,fecha,fuente", ignoreDuplicates: true }).select("id");
    if (r.error) throw r.error;
    total += r.data?.length ?? 0;
  }
  return total;
}

export async function chequeosDe(uid: string): Promise<RegistroChequeo[]> {
  return datos(await cliente().from("diabetes_chequeos").select("*").eq("user_id", uid).order("fecha", { ascending: false })) as RegistroChequeo[];
}

export async function registrarChequeo(uid: string, clave: string, fecha: string, resultado: string) {
  datos(await cliente().from("diabetes_chequeos").insert({ user_id: uid, clave, fecha, resultado }));
}

export type ResumenPaciente = { paciente_id: string; tipo: TipoDiabetes; lecturas: number; promedio: number | null; en_rango: number | null; bajo: number | null; muy_bajo: number | null; alto: number | null; hipos_7d: number; ultima: string | null; ultima_valor: number | null };
export async function resumenDiabetesPacientes(): Promise<ResumenPaciente[]> {
  return (datos(await cliente().rpc("resumen_diabetes_pacientes")) ?? []) as ResumenPaciente[];
}

/** ¿El plan de la persona incluye el programa de diabetes? */
export const PLANES_DIABETES = ["control", "integral"];

/** Alertas de glucosa para el tablero del médico (mismo formato que las del expediente). */
export function alertasGlucosa(r: ResumenPaciente | undefined, ahora = Date.now()): { id: string; severidad: "risk" | "warn" | "info"; titulo: string; detalle: string }[] {
  if (!r) return [];
  const salida: { id: string; severidad: "risk" | "warn" | "info"; titulo: string; detalle: string }[] = [];
  const bajo = Number(r.bajo ?? 0);
  // Consenso: debajo de 70 menos de 4% y debajo de 54 menos de 1% (en 14 días).
  const muyBajo = Number(r.muy_bajo ?? 0);
  if (muyBajo >= 1 || bajo >= 4) salida.push({ id: "glu-hipo", severidad: "risk", titulo: `${bajo}% del tiempo debajo de 70`, detalle: `${muyBajo}% debajo de 54 · metas <4% y <1% (14 días)` });
  else if (r.hipos_7d > 0) salida.push({ id: "glu-hipo", severidad: "warn", titulo: "Glucosas bajas esta semana", detalle: `${bajo}% del tiempo debajo de 70 (meta <4%)` });
  if (r.lecturas >= 10 && Number(r.en_rango ?? 0) < 50) salida.push({ id: "glu-tir", severidad: "warn", titulo: `Tiempo en rango ${r.en_rango}%`, detalle: `Promedio ${r.promedio} mg/dL · ${r.alto}% arriba de rango` });
  if (r.ultima_valor !== null && Number(r.ultima_valor) > 300 && r.ultima && ahora - Date.parse(r.ultima) < 24 * 3600_000) salida.push({ id: "glu-alta", severidad: "warn", titulo: `Última glucosa ${r.ultima_valor} mg/dL`, detalle: "Hiperglucemia en las últimas 24 horas" });
  if (!r.ultima || ahora - Date.parse(r.ultima) > 7 * 86_400_000) salida.push({ id: "glu-sin", severidad: "info", titulo: "Sin registros de glucosa en 7 días", detalle: TIPOS[r.tipo] });
  return salida;
}
