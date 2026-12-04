/**
 * Escaneo corporal con dos fotos (frente y perfil), al estilo de las apps de "body scan".
 *
 * 1. En el dispositivo, MediaPipe Pose (Google) detecta 33 puntos del cuerpo y la silueta de la persona.
 * 2. La estatura real da la escala (pixeles por centímetro) en cada foto.
 * 3. Para cada zona (cuello, pecho, cintura, cadera, muslo, brazo) se mide el ancho en la foto de frente y la
 *    profundidad en la de perfil; la circunferencia se aproxima como elipse (fórmula de Ramanujan).
 * 4. Con las circunferencias se estima la composición: grasa por RFM (validada contra DEXA, Woolcott 2018) y por la
 *    ecuación de la Marina de EE. UU. (Hodgdon y Beckett), promediadas; el resto se deriva del peso.
 * Si se mide la cintura con cinta una vez, ese factor calibra los escaneos siguientes.
 */

export type Medidas = { cuello: number | null; pecho: number | null; cintura: number | null; cadera: number | null; muslo: number | null; brazo: number | null };
export type Composicion = {
  grasa_pct: number;
  grasa_rfm: number;
  grasa_navy: number | null;
  masa_grasa: number;
  masa_magra: number;
  musculo: number;
  agua: number;
  tmb: number;
  imc: number;
  cintura_talla: number;
  cintura_cadera: number | null;
};
export type Calidad = { puntaje: number; avisos: string[] };
export type Datos = { tallaCm: number; pesoKg: number; sexo: "F" | "M"; edad: number };
export type Linea = { vista: "frente" | "perfil"; zona: keyof Medidas; x1: number; x2: number; y: number };
export type ResultadoEscaneo = { medidas: Medidas; composicion: Composicion; calidad: Calidad; lineas: Linea[] };

const WASM = "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.1.0/wasm";
const MODELO = "https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task";

type Punto = { x: number; y: number; visibility?: number };
type Vista = { w: number; h: number; mascara: Uint8Array; p: Punto[]; mascaraOriginal: Uint8Array };

let detector: Promise<import("@mediapipe/tasks-vision").PoseLandmarker> | null = null;
/** Carga el modelo una sola vez (≈9 MB, queda en caché del navegador). */
export function cargarModelo() {
  detector ??= (async () => {
    const { FilesetResolver, PoseLandmarker } = await import("@mediapipe/tasks-vision");
    const archivos = await FilesetResolver.forVisionTasks(WASM);
    const crear = (delegate: "GPU" | "CPU") => PoseLandmarker.createFromOptions(archivos, { baseOptions: { modelAssetPath: MODELO, delegate }, runningMode: "IMAGE", numPoses: 1, outputSegmentationMasks: true });
    return crear("GPU").catch(() => crear("CPU"));
  })();
  detector.catch(() => (detector = null));
  return detector;
}

async function analizarVista(imagen: HTMLImageElement | HTMLCanvasElement | ImageBitmap): Promise<Vista | null> {
  const d = await cargarModelo();
  const r = d.detect(imagen);
  const p = r.landmarks[0];
  const m = r.segmentationMasks?.[0];
  if (!p || !m) return null;
  const f = m.getAsFloat32Array();
  const mascara = new Uint8Array(f.length);
  for (let i = 0; i < f.length; i++) mascara[i] = f[i] > 0.5 ? 1 : 0;
  const vista: Vista = { w: m.width, h: m.height, mascara, p: p.map((q) => ({ x: q.x * m.width, y: q.y * m.height, visibility: q.visibility })), mascaraOriginal: mascara.slice() };
  m.close();
  return vista;
}

/**
 * Borra de la silueta los brazos que están separados del tronco (en "A" de frente o hacia adelante de perfil) para
 * que no se sumen al ancho de cintura o cadera. Si el brazo cuelga pegado al cuerpo se deja (se encima con el torso).
 */
function quitarBrazos(v: Vista) {
  const alto = Math.abs(prom(v.p[29].y, v.p[30].y) - v.p[0].y) * 1.1 || v.h * 0.8;
  const radio = alto * 0.036;
  for (const [h, c, m, cad] of [[11, 13, 15, 23], [12, 14, 16, 24]] as const) {
    const separado = Math.max(Math.abs(v.p[m].x - v.p[cad].x), Math.abs(v.p[c].x - v.p[cad].x)) > alto * 0.07;
    if (!separado) continue;
    // Del 25% del húmero hacia la mano (el hombro se conserva), un poco más allá de la muñeca para incluir la mano.
    const tramos: [Punto, Punto][] = [
      [{ x: v.p[h].x + (v.p[c].x - v.p[h].x) * 0.25, y: v.p[h].y + (v.p[c].y - v.p[h].y) * 0.25 }, v.p[c]],
      [v.p[c], { x: v.p[m].x + (v.p[m].x - v.p[c].x) * 0.35, y: v.p[m].y + (v.p[m].y - v.p[c].y) * 0.35 }],
    ];
    for (const [a, b] of tramos) {
      const x0 = Math.max(0, Math.floor(Math.min(a.x, b.x) - radio));
      const x1 = Math.min(v.w - 1, Math.ceil(Math.max(a.x, b.x) + radio));
      const y0 = Math.max(0, Math.floor(Math.min(a.y, b.y) - radio));
      const y1 = Math.min(v.h - 1, Math.ceil(Math.max(a.y, b.y) + radio));
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const l2 = dx * dx + dy * dy || 1;
      for (let y = y0; y <= y1; y++)
        for (let x = x0; x <= x1; x++) {
          const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2));
          if (Math.hypot(x - (a.x + t * dx), y - (a.y + t * dy)) <= radio) v.mascara[y * v.w + x] = 0;
        }
    }
  }
}

const en = (v: Vista, x: number, y: number) => x >= 0 && y >= 0 && x < v.w && y < v.h && v.mascara[Math.round(y) * v.w + Math.round(x)] === 1;

/** Tramo continuo de silueta en el renglón `y` que contiene `x` (o el más cercano). */
function tramo(v: Vista, y: number, x: number): [number, number] | null {
  const fila = Math.round(y);
  if (fila < 0 || fila >= v.h) return null;
  let cx = Math.round(x);
  if (!en(v, cx, fila)) {
    let k = 1;
    while (k < v.w * 0.08 && !en(v, cx + k, fila) && !en(v, cx - k, fila)) k++;
    if (en(v, cx + k, fila)) cx += k;
    else if (en(v, cx - k, fila)) cx -= k;
    else return null;
  }
  let a = cx;
  let b = cx;
  while (en(v, a - 1, fila)) a--;
  while (en(v, b + 1, fila)) b++;
  return [a, b];
}
/** Ancho promedio en 5 renglones alrededor de `y` (reduce el ruido del borde). */
function ancho(v: Vista, y: number, x: number) {
  const anchos: number[] = [];
  let medio: [number, number] | null = null;
  for (let d = -2; d <= 2; d++) {
    const t = tramo(v, y + d, x);
    if (t) {
      anchos.push(t[1] - t[0] + 1);
      if (d === 0) medio = t;
    }
  }
  if (!anchos.length) return null;
  anchos.sort((a, b) => a - b);
  return { px: anchos[Math.floor(anchos.length / 2)], tramo: medio ?? [x, x] };
}

const prom = (...xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;

/** Alto de la persona en pixeles: de la coronilla a la planta (silueta en la columna del cuerpo). */
function altura(v: Vista) {
  const cx = prom(v.p[11].x, v.p[12].x, v.p[23].x, v.p[24].x);
  const margen = v.w * 0.12;
  let arriba = -1;
  for (let y = 0; y < v.h && arriba < 0; y++) for (let x = cx - margen; x <= cx + margen; x += 2) if (en(v, x, y)) { arriba = y; break; }
  let abajo = -1;
  for (let y = v.h - 1; y >= 0 && abajo < 0; y--) for (let x = cx - margen * 2; x <= cx + margen * 2; x += 2) if (en(v, x, y)) { abajo = y; break; }
  // Los talones detectados ayudan cuando la sombra del piso entra en la silueta.
  const talon = Math.max(v.p[29].y, v.p[30].y, v.p[31].y, v.p[32].y);
  if (abajo < 0 || abajo - talon > v.h * 0.03) abajo = talon + v.h * 0.008;
  return { arriba, abajo, px: abajo - arriba, cx };
}

/** Busca en una ventana vertical el renglón de ancho mínimo o máximo. */
function extremo(v: Vista, y1: number, y2: number, x: number, tipo: "min" | "max") {
  let mejor: { y: number; px: number; tramo: [number, number] } | null = null;
  const paso = Math.max(1, Math.round((y2 - y1) / 40));
  for (let y = Math.round(y1); y <= y2; y += paso) {
    const a = ancho(v, y, x);
    if (!a) continue;
    if (!mejor || (tipo === "min" ? a.px < mejor.px : a.px > mejor.px)) mejor = { y, px: a.px, tramo: a.tramo };
  }
  return mejor;
}

const elipse = (ancho: number, prof: number) => {
  const a = ancho / 2;
  const b = prof / 2;
  return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
};

/** Ancho de la extremidad perpendicular al segmento (p1→p2) en su punto `t`. */
function anchoPerpendicular(vista: Vista, p1: Punto, p2: Punto, t: number) {
  const v = { ...vista, mascara: vista.mascaraOriginal };
  const mx = p1.x + (p2.x - p1.x) * t;
  const my = p1.y + (p2.y - p1.y) * t;
  const len = Math.hypot(p2.x - p1.x, p2.y - p1.y) || 1;
  const nx = -(p2.y - p1.y) / len;
  const ny = (p2.x - p1.x) / len;
  if (!en(v, mx, my)) return null;
  // Tope: radio máximo razonable del brazo (≈ 7% del largo hombro-codo × 2). Si un lado lo alcanza es que toca el
  // torso: se usa el otro lado por simetría.
  const tope = len * 0.32;
  let a = 0;
  let b = 0;
  while (a < tope && en(v, mx + nx * (a + 1), my + ny * (a + 1))) a++;
  while (b < tope && en(v, mx - nx * (b + 1), my - ny * (b + 1))) b++;
  if (a >= tope && b >= tope) return null;
  return a >= tope || b >= tope ? 2 * Math.min(a, b) + 1 : a + b + 1;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Composición corporal a partir de las circunferencias y los datos básicos. */
export function composicionDesde(m: Pick<Medidas, "cintura" | "cadera" | "cuello">, d: Datos): Composicion {
  const cintura = m.cintura ?? 0;
  const rfm = 64 - 20 * (d.tallaCm / cintura) + (d.sexo === "F" ? 12 : 0);
  const pulg = (cm: number) => cm / 2.54;
  let navy: number | null = null;
  if (m.cuello && cintura > m.cuello) {
    navy =
      d.sexo === "M"
        ? 86.01 * Math.log10(pulg(cintura - m.cuello)) - 70.041 * Math.log10(pulg(d.tallaCm)) + 36.76
        : m.cadera
          ? 163.205 * Math.log10(pulg(cintura + m.cadera - m.cuello)) - 97.684 * Math.log10(pulg(d.tallaCm)) - 78.387
          : null;
  }
  const grasa = Math.min(60, Math.max(4, navy !== null ? (rfm + navy) / 2 : rfm));
  const masaGrasa = (d.pesoKg * grasa) / 100;
  const magra = d.pesoKg - masaGrasa;
  return {
    grasa_pct: r1(grasa),
    grasa_rfm: r1(rfm),
    grasa_navy: navy === null ? null : r1(navy),
    masa_grasa: r1(masaGrasa),
    masa_magra: r1(magra),
    // Músculo esquelético ≈ 50–56% de la masa libre de grasa en adultos (estimación; baja con la edad).
    musculo: r1(magra * (d.sexo === "M" ? 0.56 : 0.52) * (d.edad > 60 ? 0.95 : 1)),
    agua: r1(magra * 0.73),
    tmb: Math.round(370 + 21.6 * magra),
    imc: r1(d.pesoKg / (d.tallaCm / 100) ** 2),
    cintura_talla: Math.round((cintura / d.tallaCm) * 100) / 100,
    cintura_cadera: m.cadera ? Math.round((cintura / m.cadera) * 100) / 100 : null,
  };
}

/** Analiza las dos fotos. `calibracion`: factor de una medición con cinta previa (1 = sin calibrar). */
export async function analizarEscaneo(frente: HTMLImageElement | HTMLCanvasElement | ImageBitmap, perfil: HTMLImageElement | HTMLCanvasElement | ImageBitmap, d: Datos, calibracion = 1): Promise<ResultadoEscaneo> {
  const [F, P] = await Promise.all([analizarVista(frente), analizarVista(perfil)]);
  // De frente, los brazos en "A" se borran de la silueta; de perfil deben ir pegados al costado (se enciman con el torso).
  if (F) quitarBrazos(F);
  if (!F) throw new Error("No encontramos a una persona en la foto de frente. Asegúrate de que se vea el cuerpo completo, de la cabeza a los pies.");
  if (!P) throw new Error("No encontramos a una persona en la foto de perfil. Asegúrate de que se vea el cuerpo completo, de la cabeza a los pies.");
  const avisos: string[] = [];
  let puntaje = 100;

  const hF = altura(F);
  const hP = altura(P);
  if (hF.arriba <= 2 || hF.abajo >= F.h - 2 || hP.arriba <= 2 || hP.abajo >= P.h - 2) {
    avisos.push("La cabeza o los pies quedan en el borde de la foto: aléjate un poco más.");
    puntaje -= 20;
  }
  const visibles = [0, 11, 12, 23, 24, 25, 26, 27, 28].map((i) => F.p[i].visibility ?? 1);
  if (Math.min(...visibles) < 0.5) {
    avisos.push("Parte del cuerpo no se distingue bien en la foto de frente (luz o ropa holgada).");
    puntaje -= 15;
  }
  const hombrosF = Math.abs(F.p[11].x - F.p[12].x);
  const hombrosP = Math.abs(P.p[11].x - P.p[12].x);
  if (hombrosP > hombrosF * 0.55) {
    avisos.push("La foto de perfil parece de frente o en diagonal: gira 90° para que la cámara vea tu costado.");
    puntaje -= 30;
  }
  const brazoPegado = Math.min(Math.abs(F.p[15].x - F.p[23].x), Math.abs(F.p[16].x - F.p[24].x)) < hombrosF * 0.15;
  const altoP = Math.abs(prom(P.p[29].y, P.p[30].y) - P.p[0].y) || P.h;
  const brazoAdelante = [15, 16].some((i) => Math.abs(P.p[i].x - prom(P.p[23].x, P.p[24].x)) > altoP * 0.09);
  if (brazoAdelante) {
    avisos.push("En la foto de perfil los brazos van hacia adelante: déjalos rectos, pegados al costado, para no sumar al vientre.");
    puntaje -= 30;
  }
  if (brazoPegado) {
    avisos.push("Los brazos están pegados al cuerpo en la foto de frente; sepáralos un poco (como una letra A).");
    puntaje -= 15;
  }

  const escF = hF.px / d.tallaCm; // px por cm
  const escP = hP.px / d.tallaCm;
  const sY = prom(F.p[11].y, F.p[12].y);
  const hY = prom(F.p[23].y, F.p[24].y);
  const kY = prom(F.p[25].y, F.p[26].y);
  const nY = F.p[0].y;
  const T = hY - sY;
  const cx = prom(F.p[11].x, F.p[12].x, F.p[23].x, F.p[24].x);
  const sYp = prom(P.p[11].y, P.p[12].y);
  const hYp = prom(P.p[23].y, P.p[24].y);
  const kYp = prom(P.p[25].y, P.p[26].y);
  const nYp = P.p[0].y;
  const Tp = hYp - sYp;
  const cxp = prom(P.p[11].x, P.p[12].x, P.p[23].x, P.p[24].x);
  // Misma altura relativa en el perfil: se mapea por la fracción entre hombros y cadera.
  const enPerfil = (y: number) => sYp + ((y - sY) / T) * Tp;
  const lineas: Linea[] = [];
  const zona = (z: keyof Medidas, yF: number, yP: number, anchoF: { px: number; tramo: [number, number] } | null, cxP = cxp) => {
    const prof = ancho(P, yP, cxP);
    if (!anchoF || !prof) return null;
    lineas.push({ vista: "frente", zona: z, x1: anchoF.tramo[0] / F.w, x2: anchoF.tramo[1] / F.w, y: yF / F.h }, { vista: "perfil", zona: z, x1: prof.tramo[0] / P.w, x2: prof.tramo[1] / P.w, y: yP / P.h });
    return elipse(anchoF.px / escF, prof.px / escP) * calibracion;
  };

  // Cuello: lo más angosto entre la barbilla y los hombros.
  const cuelloF = extremo(F, nY + (sY - nY) * 0.5, nY + (sY - nY) * 0.82, cx, "min");
  const cuello = cuelloF ? zona("cuello", cuelloF.y, nYp + ((cuelloF.y - nY) / (sY - nY)) * (sYp - nYp), cuelloF) : null;
  // Pecho a la altura de las axilas; si los brazos tocan el torso se limita al ancho de hombros.
  const yPecho = sY + T * 0.22;
  let pechoF = ancho(F, yPecho, cx);
  if (pechoF && pechoF.px > hombrosF * 1.05) pechoF = { px: hombrosF * 1.0, tramo: [cx - hombrosF * 0.5, cx + hombrosF * 0.5] };
  const pecho = zona("pecho", yPecho, enPerfil(yPecho), pechoF);
  // Cintura: lo más angosto del torso entre el 45% y el 80% del tronco (a la altura del ombligo si no hay talle).
  const cinturaF = extremo(F, sY + T * 0.45, sY + T * 0.8, cx, "min");
  const cintura = cinturaF ? zona("cintura", cinturaF.y, enPerfil(cinturaF.y), cinturaF) : null;
  // Cadera: lo más ancho entre la cadera y el inicio del muslo.
  const caderaF = extremo(F, hY - T * 0.1, hY + T * 0.25, cx, "max");
  const caderaP = extremo(P, enPerfil(hY - T * 0.1), enPerfil(hY + T * 0.25), cxp, "max");
  const cadera = caderaF && caderaP ? zona("cadera", caderaF.y, caderaP.y, caderaF) : null;
  // Muslo (una pierna): a un tercio entre cadera y rodilla.
  const yMuslo = hY + (kY - hY) * 0.45;
  const xMuslo = F.p[23].x + (F.p[25].x - F.p[23].x) * 0.45;
  const musloF = ancho(F, yMuslo, xMuslo);
  const yMusloP = hYp + (kYp - hYp) * 0.45;
  const musloAncho = musloF && musloF.px < (hF.px / 5) ? musloF : null; // si las piernas se juntan, no se mide
  const muslo = musloAncho ? zona("muslo", yMuslo, yMusloP, musloAncho, P.p[23].x + (P.p[25].x - P.p[23].x) * 0.45) : null;
  // Brazo: ancho perpendicular a la mitad del húmero en ambas vistas (circular si no se ve de perfil).
  // Brazo: ancho perpendicular a la mitad del húmero en la foto de frente; sección casi circular.
  const brazoF = anchoPerpendicular(F, F.p[11], F.p[13], 0.5) ?? anchoPerpendicular(F, F.p[12], F.p[14], 0.5);
  const brazo = brazoF ? Math.PI * (brazoF / escF) * calibracion : null;

  if (!cintura) throw new Error("No pudimos medir la cintura. Usa ropa ajustada, buena luz y un fondo liso.");
  // Límites de lo plausible en adultos: lo que cae fuera se descarta (ropa, cabello o fondo confundidos con el cuerpo).
  const LIMITES: Record<keyof Medidas, [number, number]> = { cuello: [26, 52], pecho: [65, 160], cintura: [50, 180], cadera: [70, 175], muslo: [35, 90], brazo: [18, 55] };
  const valida = (z: keyof Medidas, v: number | null) => {
    if (v === null) return null;
    if (v < LIMITES[z][0] || v > LIMITES[z][1]) {
      avisos.push(`La medida de ${z} salió fuera de rango (${r1(v)} cm) y se descartó; revisa ropa ajustada y fondo liso.`);
      puntaje -= 10;
      return null;
    }
    return r1(v);
  };
  if (!muslo) avisos.push("Las piernas se tocan: separa un poco los pies para medir el muslo.");
  if (valida("cintura", cintura) === null) throw new Error("La cintura medida no es plausible. Repite las fotos con ropa ajustada, fondo liso y el cuerpo completo.");
  const medidas: Medidas = { cuello: valida("cuello", cuello), pecho: valida("pecho", pecho), cintura: r1(cintura), cadera: valida("cadera", cadera), muslo: valida("muslo", muslo), brazo: valida("brazo", brazo) };
  return { medidas, composicion: composicionDesde(medidas, d), calidad: { puntaje: Math.max(0, puntaje), avisos }, lineas };
}

/** Clasificación de riesgo para mostrar (cintura con puntos de corte para población latinoamericana, IDF). */
export function riesgos(c: Composicion, cinturaCm: number | null, sexo: "F" | "M") {
  const grasaRangos = sexo === "M" ? [8, 20, 25] : [21, 33, 39];
  return {
    // Una captura de báscula puede no traer grasa ni cintura: sin dato no hay clasificación.
    grasa: c.grasa_pct == null ? null : c.grasa_pct < grasaRangos[0] ? "baja" : c.grasa_pct <= grasaRangos[1] ? "saludable" : c.grasa_pct <= grasaRangos[2] ? "elevada" : "obesidad",
    cintura: cinturaCm === null ? null : cinturaCm >= (sexo === "M" ? 90 : 80) ? "riesgo" : "ok",
    cinturaTalla: c.cintura_talla == null ? null : c.cintura_talla >= 0.6 ? "alto" : c.cintura_talla >= 0.5 ? "moderado" : "ok",
    cinturaCadera: c.cintura_cadera === null ? null : c.cintura_cadera >= (sexo === "M" ? 0.9 : 0.85) ? "riesgo" : "ok",
  };
}

/**
 * Limpia el fondo de una foto de seguimiento (baño, recámara…) dejando solo a la persona sobre un color liso.
 * Corre completo en el dispositivo con el mismo modelo de MediaPipe: la foto no sale del teléfono.
 * Devuelve null si no encuentra a una persona en la foto.
 */
export async function limpiarFondo(origen: HTMLCanvasElement, fondo: string): Promise<HTMLCanvasElement | null> {
  const d = await cargarModelo();
  const r = d.detect(origen);
  const m = r.segmentationMasks?.[0];
  if (!r.landmarks[0] || !m) {
    m?.close();
    return null;
  }
  const f = m.getAsFloat32Array();
  const lienzoMascara = document.createElement("canvas");
  lienzoMascara.width = m.width;
  lienzoMascara.height = m.height;
  const ctxM = lienzoMascara.getContext("2d")!;
  const datos = ctxM.createImageData(m.width, m.height);
  // Borde suave: transición entre 30 % y 70 % de confianza para que no se vea recortado.
  for (let i = 0; i < f.length; i++) datos.data[i * 4 + 3] = Math.round(Math.max(0, Math.min(1, (f[i] - 0.3) / 0.4)) * 255);
  m.close();
  ctxM.putImageData(datos, 0, 0);

  const persona = document.createElement("canvas");
  persona.width = origen.width;
  persona.height = origen.height;
  const ctxP = persona.getContext("2d")!;
  ctxP.drawImage(origen, 0, 0);
  ctxP.globalCompositeOperation = "destination-in";
  ctxP.filter = "blur(1px)";
  ctxP.drawImage(lienzoMascara, 0, 0, origen.width, origen.height);

  const final = document.createElement("canvas");
  final.width = origen.width;
  final.height = origen.height;
  const ctxF = final.getContext("2d")!;
  ctxF.fillStyle = fondo;
  ctxF.fillRect(0, 0, final.width, final.height);
  ctxF.drawImage(persona, 0, 0);
  return final;
}
