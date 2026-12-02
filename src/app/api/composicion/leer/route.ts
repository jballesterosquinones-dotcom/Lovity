import { dentroDelLimite, pedirJSON, texto, usuarioDeSesion } from "@/lib/ia-servidor";
import { CLAVES_SEGMENTO, INDICADORES } from "@/lib/inbody";

/**
 * Lee el reporte de una báscula de bioimpedancia (InBody u otra) a partir de una imagen (los PDF se convierten
 * en imagen en el dispositivo). Devuelve los valores y los rangos impresos; no guarda nada: la persona los revisa
 * y los guarda desde la app. La imagen no se almacena.
 */

export const maxDuration = 60;

const MAX_IMAGEN = 4_000_000; // caracteres en base64 (~3 MB)

const CON_RANGO = { type: "OBJECT", properties: { valor: { type: "NUMBER" }, min: { type: "NUMBER" }, max: { type: "NUMBER" } }, required: ["valor"] };

const ESQUEMA = {
  type: "OBJECT",
  properties: {
    es_reporte: { type: "BOOLEAN" },
    equipo: { type: "STRING" },
    fecha: { type: "STRING" },
    sexo: { type: "STRING", enum: ["F", "M", ""] },
    edad: { type: "NUMBER" },
    estatura_cm: { type: "NUMBER" },
    peso_kg: CON_RANGO,
    ...Object.fromEntries(INDICADORES.map((i) => [i.clave, CON_RANGO])),
    ...Object.fromEntries(CLAVES_SEGMENTO.map((k) => [k, { type: "NUMBER" }])),
  },
  required: ["es_reporte"],
};

const LISTA = INDICADORES.map((i) => `- ${i.clave}: ${i.nombre}${i.unidad ? ` (${i.unidad})` : ""}`).join("\n");

const INSTRUCCIONES = `Lees reportes impresos o digitales de básculas de bioimpedancia (InBody 270/370/570/770, Tanita, Seca, Omron y similares), en español o en inglés.
1. Si la imagen no es un reporte de composición corporal, responde es_reporte=false y nada más.
2. Copia los números EXACTAMENTE como aparecen. No calcules, no estimes y no inventes: si un dato no aparece, omítelo.
3. Para cada indicador, "valor" es el resultado de la persona. Si el reporte imprime un rango normal para ese indicador (por ejemplo "Normal Range 34.5~42.1" o una barra con límites), ponlo en "min" y "max".
4. Indicadores (clave: nombre):
- peso_kg: Peso / Weight
${LISTA}
   Equivalencias en inglés: Total Body Water=agua_total, Intracellular Water=agua_intracelular, Extracellular Water=agua_extracelular, Protein=proteina, Minerals=minerales, Bone Mineral Content=mineral_oseo, Body Fat Mass=masa_grasa, Fat Free Mass=masa_libre_grasa, Body Cell Mass=masa_celular, Skeletal Muscle Mass=musculo_esqueletico, Percent Body Fat (PBF)=grasa_pct, BMI=imc, SMI=smi, Obesity Degree=grado_obesidad, FMI=fmi, FFMI=ffmi, Visceral Fat Level=grasa_visceral_nivel, Visceral Fat Area=area_grasa_visceral, Waist-Hip Ratio=relacion_cintura_cadera, Waist Circumference=cintura, Hip Circumference=cadera, Basal Metabolic Rate=tmb, InBody Score=puntuacion, ECW Ratio o ECW/TBW=ecw_tbw, Phase Angle (50kHz, cuerpo completo)=angulo_fase, Target Weight=peso_objetivo, Weight Control=control_peso, Fat Control=control_grasa, Muscle Control=control_musculo, Recommended Calorie Intake=calorias_recomendadas.
5. Análisis segmentario (Segmental Lean Analysis, Segmental Fat Analysis, Segmental ECW Ratio). Claves seg_<segmento>_<dato>:
   segmentos: brazo_der (Right Arm), brazo_izq (Left Arm), tronco (Trunk), pierna_der (Right Leg), pierna_izq (Left Leg).
   datos: magra_kg (kg de masa magra), magra_pct (% de masa magra respecto a lo esperado), grasa_kg (kg de grasa), grasa_pct (% de grasa respecto a lo esperado), ecw_tbw (relación por segmento).
   Ejemplo: seg_brazo_der_magra_kg.
6. control_peso, control_grasa y control_musculo llevan signo: negativo si el reporte dice bajar ("-") y positivo si dice subir ("+").
7. fecha del estudio en formato AAAA-MM-DD si aparece; equipo: el modelo (por ejemplo "InBody 570"). sexo "F" o "M" si aparece; si no, "".
8. Usa punto decimal. El peso en kilogramos y la estatura en centímetros (convierte si el reporte usa libras o pies).`;

type ConRango = { valor?: number; min?: number; max?: number };
type Respuesta = { es_reporte: boolean; equipo?: string; fecha?: string; sexo?: string; edad?: number; estatura_cm?: number; peso_kg?: ConRango } & Record<string, unknown>;

const numero = (x: unknown) => {
  const n = Number(x);
  return Number.isFinite(n) ? Math.round(n * 1000) / 1000 : null;
};

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión para leer tu reporte." }, { status: 401 });
  if (!dentroDelLimite(`composicion:${uid}`, 10)) return Response.json({ error: "Llegaste al límite de lecturas por ahora. Intenta más tarde." }, { status: 429 });

  const body = (await request.json().catch(() => null)) as { imagen?: unknown } | null;
  const imagen = typeof body?.imagen === "string" && body.imagen.length <= MAX_IMAGEN && /^[A-Za-z0-9+/]+=*$/.test(body.imagen) ? body.imagen : null;
  if (!imagen) return Response.json({ error: "La imagen no es válida o es demasiado grande." }, { status: 400 });

  const res = await pedirJSON<Respuesta>({ instrucciones: INSTRUCCIONES, entrada: { tarea: "Lee este reporte de composición corporal." }, esquema: ESQUEMA, etiqueta: "composicion", imagen: { datos: imagen, mime: "image/jpeg" }, temperatura: 0, larga: true });
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  const r = res.datos;
  if (!r.es_reporte) return Response.json({ error: "No encontramos un reporte de composición corporal en el archivo. Intenta con una foto más nítida y completa." }, { status: 422 });

  const valores: Record<string, number> = {};
  const rangos: Record<string, [number, number]> = {};
  for (const i of INDICADORES) {
    const c = r[i.clave] as ConRango | undefined;
    const v = numero(c?.valor);
    if (v === null) continue;
    valores[i.clave] = v;
    const min = numero(c?.min);
    const max = numero(c?.max);
    if (min !== null && max !== null && max > min) rangos[i.clave] = [min, max];
  }
  for (const k of CLAVES_SEGMENTO) {
    const v = numero(r[k]);
    if (v !== null) valores[k] = v;
  }
  const peso = numero(r.peso_kg?.valor);
  const fecha = typeof r.fecha === "string" && /^\d{4}-\d{2}-\d{2}$/.test(r.fecha) && !Number.isNaN(Date.parse(r.fecha)) ? r.fecha : null;

  return Response.json({
    equipo: texto(r.equipo, 60) || null,
    fecha,
    sexo: r.sexo === "F" || r.sexo === "M" ? r.sexo : null,
    estatura: numero(r.estatura_cm),
    peso,
    valores,
    rangos,
  });
}
