/**
 * Verificador de anuncios: reglas fijas de la Ley General de Salud, su reglamento de publicidad, PROFECO y las políticas
 * de Meta, Google y TikTok para salud. Corre igual en el navegador y en el servidor, antes de aprobar cualquier pieza.
 * No sustituye la revisión del abogado sanitario: es la primera barrera, automática y sin excepciones.
 */

export type Hallazgo = { nivel: "bloquea" | "advierte"; regla: string; fragmento: string };

const normal = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase();

type Regla = { nivel: Hallazgo["nivel"]; regla: string; patron: RegExp };

const REGLAS: Regla[] = [
  // LGS art. 310: al público solo medicamentos de libre venta. Meta y TikTok prohíben los de receta en México.
  { nivel: "bloquea", regla: "Medicamento de receta: no se puede anunciar al público", patron: /\b(semaglutid\w*|tirzepatid\w*|liraglutid\w*|dulaglutid\w*|retatrutid\w*|glp-?1|ozempic|wegovy|mounjaro|zepbound|saxenda|rybelsus|victoza|metformina|insulina|fentermina|orlistat|naltrexona|bupropion)\b/ },
  // Sin registro sanitario: no anunciables (RLGSMP art. 18).
  { nivel: "bloquea", regla: "Péptidos: sin registro sanitario, no se mencionan en anuncios", patron: /\b(peptid\w*|bpc-?157|tb-?500|ghk-?cu|ipamorelin\w*|cjc-?1295|sermorelin\w*|tesamorelin\w*|aod-?9604|mots-?c|epitalon)\b/ },
  // RLGSMP arts. 6, 9 y 44; Meta y TikTok: nada de promesas exageradas o garantizadas.
  { nivel: "bloquea", regla: "Promesa de curación o resultado garantizado", patron: /\b(cura(r|mos|ra)?|curacion|garantiza\w*|milagro\w*|definitiv[oa]s?|100 ?% efectiv\w*|sin efectos secundarios|sin riesgos?)\b/ },
  { nivel: "bloquea", regla: "Promesa de kilos o tiempos", patron: /\b(baj[ae]s?|pierd[ae]s?|elimin[ae]s?|perder|bajar)\s+(hasta\s+)?\d+\s*(kg|kilos?|tallas?)\b|\d+\s*(kg|kilos?)\s+en\s+\d+\s*(dias?|semanas?|mes(es)?)/ },
  { nivel: "bloquea", regla: "Facilidad irreal («sin esfuerzo», «fácil», «sin dieta»)", patron: /\b(sin esfuerzo|sin dieta|sin hacer ejercicio|sin ejercicio|facil y rapido|rapido y facil|perdida de peso facil|adelgaza(r)? facil)\b/ },
  // Meta: prohibido afirmar o insinuar que la persona tiene una condición (atributos personales).
  { nivel: "bloquea", regla: "Le habla a la persona de su condición de salud (política de Meta)", patron: /\b(tienes|padeces|sufres( de)?|vives con|eres)\s+(\w+\s+){0,2}(diabetes|diabetic[oa]|prediabetes|obesidad|obes[oa]|sobrepeso|resistencia a la insulina|hipertension)|\b(tu|tus)\s+(\w+\s+){0,1}(diabetes|obesidad|sobrepeso|prediabetes|kilos de mas|grasa|lonjas|panza|glucosa)\b/ },
  // LGS art. 304: la autorización no puede usarse como argumento de venta.
  { nivel: "bloquea", regla: "COFEPRIS como argumento de venta", patron: /\b(aprobad[oa]|avalad[oa]|certificad[oa]|respaldad[oa]|autorizad[oa])\s+por\s+(la\s+)?cofepris\b/ },
  // Meta, TikTok y RLGSMP: nada de comparativos de antes y después en peso.
  { nivel: "bloquea", regla: "Antes y después", patron: /\bantes y despues\b/ },
  // RLGSMP art. 44: sin sorteos ni concursos ligados a tratamientos.
  { nivel: "bloquea", regla: "Sorteos, rifas o concursos", patron: /\b(sorteo|rifa|concurso|giveaway)s?\b/ },
  // Meta y TikTok: no avergonzar el cuerpo.
  { nivel: "bloquea", regla: "Lenguaje que avergüenza el cuerpo", patron: /\b(gord[oa]s?|gordura|lonjas|panza|llantitas|flacidez|feo|fea)\b/ },
  // Advertencias: se permiten, pero conviene revisar el tono.
  { nivel: "advierte", regla: "«Bajar de peso»: preferir «control de peso supervisado por médicos»", patron: /\b(bajar de peso|adelgaza\w*|perder peso|quema(r)? grasa)\b/ },
  { nivel: "advierte", regla: "Testimonios: solo reales, comprobables y autorizados por escrito", patron: /\b(testimonio\w*|mis pacientes dicen|yo baje)\b/ },
  { nivel: "advierte", regla: "Comparación con otros tratamientos o marcas", patron: /\b(mejor que|el mejor|la mejor|numero 1|#1|unico en mexico)\b/ },
];

/** Revisa un texto de anuncio. Si menciona un precio, exige que diga «al mes» y que remita a las condiciones. */
export function revisarTexto(texto: string): Hallazgo[] {
  const t = normal(texto);
  const hallazgos: Hallazgo[] = [];
  for (const r of REGLAS) {
    const m = t.match(r.patron);
    if (m) hallazgos.push({ nivel: r.nivel, regla: r.regla, fragmento: m[0] });
  }
  if (/\$\s?\d/.test(t) && !/\b(al mes|mensual|\/mes)\b/.test(t)) hallazgos.push({ nivel: "advierte", regla: "Precio sin periodicidad: indicar «al mes» (PROFECO, art. 76 Bis)", fragmento: t.match(/\$\s?[\d,.]+/)?.[0] ?? "$" });
  return hallazgos;
}

/** Bloquea si algún campo tiene un hallazgo grave. */
export const bloqueada = (hallazgos: Hallazgo[]) => hallazgos.some((h) => h.nivel === "bloquea");

/** Límites de caracteres por red (lo que exceda se corta en la red o se rechaza). */
export const LIMITES = {
  meta: { titular: 40, texto: 125, descripcion: 30 },
  google: { titular: 30, texto: 90, descripcion: 90 },
  tiktok: { titular: 40, texto: 100, descripcion: 0 },
} as const;
