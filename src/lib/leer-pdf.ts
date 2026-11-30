"use client";

import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";

/**
 * Lee el PDF de un laboratorio completamente en el navegador (el archivo nunca sale del dispositivo) y encuentra
 * nuestros biomarcadores por los nombres que usan los laboratorios de México. Funciona con PDFs digitales (con texto);
 * los escaneados no traen texto. La persona siempre revisa los valores antes de guardar.
 */

/** `saltar`: texto que sigue al nombre y forma parte de él (como "25-OH" en "Vitamina D 25-OH"), no del valor. */
type Sinonimos = { nombres: string[]; rechazar?: RegExp; requiere?: RegExp; saltar?: RegExp };

// Nombres normalizados (minúsculas, sin acentos). Los nombres largos ganan a los cortos en la misma posición.
const SINONIMOS: Record<string, Sinonimos> = {
  glucosa: { nombres: ["glucosa en ayunas", "glucosa serica", "glucosa"], rechazar: /glucosilada|glicosilada|post|curva|promedio|estimad|eag|orina|urinari/ },
  hba1c: { nombres: ["hemoglobina glucosilada", "hemoglobina glicosilada", "hemoglobina glicada", "hba1c", "hb a1c", "a1c"] },
  insulina: { nombres: ["insulina basal", "insulina en ayunas", "insulina"], rechazar: /post|curva|homa/ },
  colesterol_total: { nombres: ["colesterol total", "colesterol"], rechazar: /hdl|ldl|vldl|relacion|indice/ },
  ldl: { nombres: ["colesterol ldl", "ldl colesterol", "ldl-c", "c-ldl", "ldl"], rechazar: /vldl|sd ldl|relacion|indice|\/hdl|hdl\// },
  hdl: { nombres: ["colesterol hdl", "hdl colesterol", "hdl-c", "c-hdl", "hdl"], rechazar: /no hdl|no-hdl|relacion|indice|\/ldl|ldl\// },
  trigliceridos: { nombres: ["trigliceridos"], rechazar: /relacion|indice/ },
  apob: { nombres: ["apolipoproteina b", "apo b", "apob"] },
  pcr: {
    nombres: ["proteina c reactiva ultrasensible", "proteina c reactiva alta sensibilidad", "pcr ultrasensible", "pcr-us", "hs-crp", "proteina c reactiva", "pcr"],
    // "PCR" también es la prueba molecular (COVID, VPH…), que no es este análisis.
    rechazar: /sars|cov|covid|tiempo real|reaccion en cadena|adn|arn|dna|rna|vph|hpv/,
  },
  alt: { nombres: ["alanina aminotransferasa", "tgp", "alt", "alat"], rechazar: /relacion|\/alt|alt\/|ast\// },
  ast: { nombres: ["aspartato aminotransferasa", "tgo", "ast", "asat"], rechazar: /relacion|ast\/|\/ast|\/alt/ },
  ggt: {
    nombres: [
      "gamma glutamil transpeptidasa",
      "gama glutamil transpeptidasa",
      "gamma glutamil transferasa",
      "gamma glutamiltransferasa",
      "gama glutamil transferasa",
      "gamma-glutamil transferasa",
      "ggt",
    ],
  },
  fosfatasa_alcalina: { nombres: ["fosfatasa alcalina total", "fosfatasa alcalina", "f. alcalina", "falc", "alp"] },
  albumina: { nombres: ["albumina"], rechazar: /relacion|globulina|orina|micro/ },
  bilirrubina_total: { nombres: ["bilirrubina total"] },
  creatinina: { nombres: ["creatinina serica", "creatinina"], rechazar: /depuracion|orina|relacion|urea\// },
  tfge: { nombres: ["tasa de filtracion glomerular", "filtracion glomerular estimada", "tfge", "egfr", "tfg"], rechazar: /estadio|categoria/ },
  bun: { nombres: ["nitrogeno de urea en sangre", "nitrogeno ureico", "nitrogeno de urea", "bun"], rechazar: /relacion/ },
  acido_urico: { nombres: ["acido urico"] },
  hierro: { nombres: ["hierro serico", "hierro"], rechazar: /fijacion|capacidad|captacion|saturacion|transferrina/ },
  ferritina: { nombres: ["ferritina"] },
  saturacion_transferrina: { nombres: ["saturacion de transferrina", "porcentaje de saturacion", "saturacion de hierro", "% de saturacion"] },
  vitamina_d: {
    nombres: ["25-hidroxivitamina d", "25 hidroxi vitamina d", "25-oh vitamina d", "vitamina d total", "vitamina d3", "vitamina d"],
    saltar: /^[\s,]*(25[\s-]*(oh|hidroxi\w*)|total)/,
  },
  vitamina_b12: { nombres: ["vitamina b12", "cianocobalamina", "b12"] },
  magnesio: { nombres: ["magnesio"] },
  calcio: { nombres: ["calcio serico", "calcio total", "calcio"], rechazar: /ionico|orina/ },
  hemoglobina: { nombres: ["hemoglobina"], rechazar: /glucosilada|glicosilada|glicada|corpuscular|corp\.|media|a1c/ },
  leucocitos: { nombres: ["leucocitos totales", "globulos blancos", "leucocitos"], rechazar: /orina|urinari|leu\/|cel\/|\/campo|sedimento/ },
  // Solo el porcentaje: el conteo absoluto usa el mismo nombre.
  linfocitos_pct: { nombres: ["linfocitos %", "% linfocitos", "linfocitos"], requiere: /%/, rechazar: /#|absolut|x10|10\^|\/ul|\/mm|mil\/|miles/ },
  vcm: { nombres: ["volumen corpuscular medio", "volumen corp. medio", "vol. corpuscular medio", "vcm", "mcv"] },
  rdw: {
    nombres: [
      "amplitud de distribucion eritrocitaria",
      "ancho de distribucion eritrocitaria",
      "ancho de distrib. de eritrocitos",
      "ancho de distribucion de eritrocitos",
      "rdw-cv",
      "rdw",
    ],
    rechazar: /rdw-sd|\(sd\)/,
  },
  plaquetas: { nombres: ["recuento de plaquetas", "plaquetas"], rechazar: /volumen|vpm|mpv/ },
  tsh: { nombres: ["hormona estimulante de tiroides", "hormona estimulante de la tiroides", "tirotropina", "tsh"] },
  testosterona: { nombres: ["testosterona total", "testosterona"], rechazar: /libre|biodisponible/ },
};

// Renglones de examen de orina o resultados cualitativos: comparten nombres con la sangre ("Glucosa Negativo").
const CUALITATIVO = /negativ|positiv|ausente|escasa|trazas|abundante|\/campo|no detect|detectado|reactivo|\(\+|leu\/ul|cel\/ul|sedimento/;

const normalizar = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/\s+/g, " ");

const escapar = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Todos los nombres, del más largo al más corto, cada uno con límites de palabra.
const PATRONES = Object.entries(SINONIMOS)
  .flatMap(([clave, s]) => s.nombres.map((n) => ({ clave, n, re: new RegExp(`(^|[^a-z0-9])${escapar(n)}(?![a-z0-9])`) })))
  .sort((a, b) => b.n.length - a.n.length);

// Un número pegado a su unidad ("115mg/dL", "5.4%") sí es un valor; se le separa la unidad.
const UNIDAD_PEGADA = /(\d)(mg\/|g\/|ng\/|pg\/|ug\/|[uμµ]g\/|ui\/|u\/|mui\/|[uμµ]ui\/|mmol|[uμµ]mol|nmol|pmol|meq|%|fl\b|pg\b|x ?10)/g;
// Rango de referencia impreso junto al resultado ("70 - 100", "70 a 100"): no es un valor.
const RANGO = /(?<![\d.,])\d+(?:[.,]\d+)?\s*(?:-|–|—|a|hasta)\s*\d+(?:[.,]\d+)?(?![\d.,])/g;

/**
 * Números después del nombre: entiende "5,6", "250,000" y separa unidades pegadas. Un número con "<" o ">" es un
 * límite de detección ("<0.5"), no un resultado: se descarta para no guardarlo como si fuera el valor exacto.
 */
export function numerosDespues(texto: string): number[] {
  const out: number[] = [];
  const limpio = texto.replace(UNIDAD_PEGADA, "$1 $2").replace(RANGO, " ");
  // Un número pegado a letras es parte de un nombre ("A1c", "B12", "G3a"), no un valor.
  for (const m of limpio.matchAll(/(?<![a-z0-9.,])(\d{1,3}(?:,\d{3})+(?![\d.,])|\d+(?:[.,]\d+)?)(?![a-z])/g)) {
    if (/[<>]\s*$/.test(limpio.slice(0, m.index))) continue;
    const bruto = m[1];
    const n = /^\d{1,3}(,\d{3})+$/.test(bruto) ? Number(bruto.replaceAll(",", "")) : Number(bruto.replace(",", "."));
    if (!Number.isNaN(n)) out.push(n);
    if (out.length >= 3) break;
  }
  return out;
}

// Factores para pasar de la unidad alterna (según el renglón) a la nuestra.
const FACTORES: Record<string, Partial<Record<"mmol" | "umol" | "nmol" | "pmol" | "meq" | "gl", number>>> = {
  glucosa: { mmol: 18.016 },
  colesterol_total: { mmol: 38.67 },
  ldl: { mmol: 38.67 },
  hdl: { mmol: 38.67 },
  trigliceridos: { mmol: 88.57 },
  creatinina: { umol: 1 / 88.4 },
  acido_urico: { umol: 1 / 59.48, mmol: 1000 / 59.48 },
  bun: { mmol: 2.8 },
  bilirrubina_total: { umol: 1 / 17.1 },
  calcio: { mmol: 4.008, meq: 2.004 },
  magnesio: { mmol: 2.431, meq: 1.215 },
  hierro: { umol: 5.585 },
  testosterona: { nmol: 28.84 },
  vitamina_d: { nmol: 1 / 2.496 },
  vitamina_b12: { pmol: 1.355 },
  insulina: { pmol: 1 / 6.945 },
  albumina: { gl: 0.1 },
  hemoglobina: { gl: 0.1 },
};

/** Lleva unidades alternas a las nuestras según lo que diga el renglón (mg/dL, mmol/L, células por µL). */
function ajustarUnidades(clave: string, n: number, linea: string) {
  if ((clave === "plaquetas" && n > 2000) || (clave === "leucocitos" && n > 200)) return n / 1000;
  if (clave === "pcr" && /mg\/dl/.test(linea)) return Math.round(n * 10 * 100) / 100;
  const f = FACTORES[clave];
  if (!f) return n;
  const unidad = /mmol\/l/.test(linea) ? "mmol" : /[uμµ]mol\/l/.test(linea) ? "umol" : /nmol\/l/.test(linea) ? "nmol" : /pmol\/l/.test(linea) ? "pmol" : /meq\/l/.test(linea) ? "meq" : /(^|[^m])g\/l\b/.test(linea) ? "gl" : null;
  const factor = unidad ? f[unidad] : undefined;
  if (!factor) return n;
  const v = n * factor;
  return v >= 10 ? Math.round(v) : Math.round(v * 100) / 100;
}

// Un renglón que solo trae números (el valor impreso debajo del nombre).
const SOLO_VALOR = /^\s*[<>]?\s*\d/;

export function extraerDeLineas(lineas: string[]): Record<string, number> {
  const encontrados: Record<string, number> = {};
  lineas.forEach((original, i) => {
    const contexto = normalizar(original);
    if (CUALITATIVO.test(contexto)) return;
    let linea = contexto;
    // Primero los nombres más largos, para que "colesterol hdl" nunca cuente como "colesterol".
    for (const { clave, n, re } of PATRONES) {
      const m = re.exec(linea);
      if (!m) continue;
      const fin = m.index + m[0].length;
      const sin = SINONIMOS[clave];
      linea = linea.slice(0, m.index + m[1].length) + " ".repeat(n.length) + linea.slice(fin);
      if (encontrados[clave] !== undefined) continue;
      if (sin.rechazar?.test(contexto)) continue;
      if (sin.requiere && !sin.requiere.test(contexto)) continue;
      const b = BIOMARCADOR_POR_CLAVE[clave];
      // Lo que va entre paréntesis después del nombre es parte del nombre: "(TGO)", "(25,hidroxi)", "(CV)".
      const resto = contexto
        .slice(fin)
        .replace(/\([^)]*[a-z][^)]*\)/g, " ")
        .replace(sin.saltar ?? /$^/, " ");
      // El valor va en el mismo renglón, o en el siguiente si ese renglón solo trae números.
      const siguiente = lineas[i + 1] !== undefined ? normalizar(lineas[i + 1]) : "";
      const usarSiguiente = SOLO_VALOR.test(siguiente) && !CUALITATIVO.test(siguiente);
      const candidatos = [
        ...numerosDespues(resto).map((c) => ajustarUnidades(clave, c, contexto)),
        ...(usarSiguiente ? numerosDespues(siguiente).map((c) => ajustarUnidades(clave, c, siguiente)) : []),
      ];
      const valor = candidatos.find((c) => c >= b.min && c <= b.max);
      if (valor !== undefined) encontrados[clave] = valor;
    }
  });
  return encontrados;
}

type Pieza = { x: number; y: number; alto: number; s: string };

/**
 * Agrupa las piezas de texto de una página en renglones. Algunos laboratorios imprimen el valor fuera de rango
 * (columnas "Bajo" o "Sobre") un punto más arriba o más abajo que el nombre; por eso se agrupa por cercanía
 * y no por posición exacta.
 */
function agruparRenglones(piezas: Pieza[]): string[] {
  const ordenadas = [...piezas].sort((a, b) => b.y - a.y);
  const renglones: { y: number; tolerancia: number; piezas: Pieza[] }[] = [];
  for (const p of ordenadas) {
    const actual = renglones.at(-1);
    if (actual && Math.abs(actual.y - p.y) <= actual.tolerancia) actual.piezas.push(p);
    else renglones.push({ y: p.y, tolerancia: Math.max(1.5, Math.min(4, (p.alto || 8) * 0.4)), piezas: [p] });
  }
  return renglones.map((r) =>
    r.piezas
      .sort((a, b) => a.x - b.x)
      .map((p) => p.s)
      .join(" "),
  );
}

const MESES: Record<string, number> = { ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12 };

/**
 * Fecha del estudio. Cada fecha se clasifica por lo que dice justo antes:
 * toma de muestra (la mejor) > registro, recepción o ingreso > "fecha" genérica > impresión o liberación.
 * Nunca se toma la fecha de nacimiento, y se descartan fechas futuras o de hace más de 10 años.
 */
export function extraerFecha(texto: string): string | undefined {
  const t = normalizar(texto);
  const hoy = new Date();
  const limite = new Date(hoy);
  limite.setFullYear(limite.getFullYear() - 10);

  const candidatas: { iso: string; prioridad: number; pos: number }[] = [];
  // Día/mes/año (o con mes en letras) y también AAAA-MM-DD; nunca a media cifra ("2025-11-20" no es "25-11-20").
  const patron = /(?<![\d])(?:(\d{1,2})[/.-](\d{1,2}|[a-z]{3})[/.-](\d{4}|\d{2})|(\d{4})-(\d{2})-(\d{2}))(?!\d)/g;
  for (const m of t.matchAll(patron)) {
    if (m[4]) [m[1], m[2], m[3]] = [m[6], m[5], m[4]];
    const antes = t.slice(Math.max(0, m.index - 45), m.index);
    // La etiqueta más cercana a la fecha es la que manda (en una misma línea puede haber varias).
    const trozo = antes.split(/\d/).pop() ?? "";
    const etiqueta = [...trozo.matchAll(/nacimiento|nac\b|f\.? ?nac|toma|muestra|recepcion|registro|ingreso|impresion|emision|liberacion|validacion|reporte|fecha/g)].at(-1)?.[0];
    if (etiqueta && /nacimiento|nac/.test(etiqueta)) continue;
    const prioridad = !etiqueta ? 4 : /toma|muestra/.test(etiqueta) ? 0 : /recepcion|registro|ingreso/.test(etiqueta) ? 1 : etiqueta === "fecha" ? 2 : 3;

    const dia = Number(m[1]);
    const mes = /^\d+$/.test(m[2]) ? Number(m[2]) : MESES[m[2]];
    const anio = m[3].length === 2 ? 2000 + Number(m[3]) : Number(m[3]);
    if (!mes || mes > 12 || dia < 1 || dia > 31) continue;
    const iso = `${anio}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}`;
    const f = new Date(iso + "T00:00:00");
    if (Number.isNaN(f.getTime()) || f.getDate() !== dia || f > hoy || f < limite) continue;
    candidatas.push({ iso, prioridad, pos: m.index });
  }
  candidatas.sort((a, b) => a.prioridad - b.prioridad || a.pos - b.pos);
  return candidatas[0]?.iso;
}

export type ResultadoPdf = { valores: Record<string, number>; fecha?: string; sinTexto: boolean };

export async function leerPdfLaboratorio(archivo: File): Promise<ResultadoPdf> {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
  const pdf = await pdfjs.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()) }).promise;

  const lineas: string[] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const contenido = await (await pdf.getPage(p)).getTextContent();
    const piezas: Pieza[] = [];
    for (const item of contenido.items) {
      if (!("str" in item) || !item.str.trim()) continue;
      piezas.push({ x: item.transform[4], y: item.transform[5], alto: item.height, s: item.str });
    }
    lineas.push(...agruparRenglones(piezas));
  }

  const texto = lineas.join("\n");
  return { valores: extraerDeLineas(lineas), fecha: extraerFecha(texto), sinTexto: texto.replace(/\s/g, "").length < 50 };
}

