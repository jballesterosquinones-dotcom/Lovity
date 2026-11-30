import { createClient } from "@supabase/supabase-js";
import { dentroDelLimite, pedirJSON, texto, usuarioDeSesion } from "@/lib/ia-servidor";
import type { AnalisisComida, Nutrientes } from "@/lib/comida";

/**
 * Análisis de comida por foto (socios con plan de pago). A la IA llegan la foto y datos anónimos del perfil
 * (condiciones, metas, sexo y edad) para personalizar el consejo; nunca el nombre ni el correo. El resultado se guarda
 * en el historial privado del paciente con una miniatura de la foto.
 */

export const maxDuration = 60;

const LIMITE_DIA = 40;
const MAX_FOTO = 2_000_000; // caracteres en base64 (~1.5 MB)
const MAX_MINIATURA = 400_000;

const NUTRIENTES = {
  type: "OBJECT",
  properties: {
    calorias: { type: "NUMBER" },
    proteina_g: { type: "NUMBER" },
    carbohidratos_g: { type: "NUMBER" },
    grasa_g: { type: "NUMBER" },
    fibra_g: { type: "NUMBER" },
    azucar_g: { type: "NUMBER" },
  },
  required: ["calorias", "proteina_g", "carbohidratos_g", "grasa_g", "fibra_g", "azucar_g"],
};

const ESQUEMA = {
  type: "OBJECT",
  properties: {
    es_comida: { type: "BOOLEAN" },
    platillo: { type: "STRING" },
    confianza: { type: "STRING", enum: ["alta", "media", "baja"] },
    alimentos: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { nombre: { type: "STRING" }, porcion: { type: "STRING" }, gramos: { type: "NUMBER" }, ...NUTRIENTES.properties },
        required: ["nombre", "porcion", "gramos", ...NUTRIENTES.required],
      },
    },
    sodio_mg: { type: "NUMBER" },
    grasa_saturada_g: { type: "NUMBER" },
    indice_glucemico: { type: "STRING", enum: ["bajo", "medio", "alto"] },
    semaforo: { type: "STRING", enum: ["verde", "amarillo", "rojo"] },
    comentario: { type: "STRING" },
    sugerencias: { type: "ARRAY", items: { type: "STRING" } },
  },
  required: ["es_comida", "platillo", "confianza", "alimentos", "sodio_mg", "grasa_saturada_g", "indice_glucemico", "semaforo", "comentario", "sugerencias"],
};

const INSTRUCCIONES = `Eres nutriólogo clínico de EleviaMD (México). Recibes la foto de una comida o bebida y datos anónimos de la persona.
1. Si la foto no muestra comida ni bebida, responde es_comida=false, alimentos vacío y valores en 0.
2. Identifica cada alimento y bebida visible (considera platillos mexicanos comunes). Estima la porción en gramos o mililitros
   usando referencias de la foto (plato, cubiertos, manos, envases). Si la persona escribió una nota, úsala para corregir lo que no se ve
   (ingredientes ocultos, tamaño, marca, si es light o sin azúcar).
3. Calcula calorías, proteína, carbohidratos, grasa, fibra y azúcar por alimento con valores de tablas nutricionales (SMAE/USDA).
   No redondees todo a números cerrados; sé realista. Incluye aceites y salsas probables cuando se vean.
4. confianza: "alta" si se distingue bien todo, "media" si hay porciones o ingredientes dudosos, "baja" si la foto es poco clara.
5. semaforo según SUS condiciones y metas: verde (adecuado), amarillo (con moderación), rojo (poco recomendable para su objetivo).
   Con diabetes o prediabetes pon atención a carbohidratos, azúcar e índice glucémico; con hipertensión, al sodio; con meta de peso, a calorías y proteína.
6. comentario: 1 o 2 frases en español de México, cálidas y concretas, sin culpas. sugerencias: hasta 3 cambios prácticos para mejorar ese plato.
7. No diagnostiques ni cambies medicamentos.`;

type Respuesta = {
  es_comida: boolean;
  platillo: string;
  confianza: "alta" | "media" | "baja";
  alimentos: (Nutrientes & { nombre: string; porcion: string; gramos: number })[];
  sodio_mg: number;
  grasa_saturada_g: number;
  indice_glucemico: "bajo" | "medio" | "alto";
  semaforo: "verde" | "amarillo" | "rojo";
  comentario: string;
  sugerencias: string[];
};

const num = (x: unknown, max = 10_000) => {
  const n = Number(x);
  return Number.isFinite(n) ? Math.min(max, Math.max(0, Math.round(n * 10) / 10)) : 0;
};
const base64 = (x: unknown, max: number) => (typeof x === "string" && x.length <= max && /^[A-Za-z0-9+/]+=*$/.test(x) ? x : null);
const CLAVES_NUTRIENTES = ["calorias", "proteina_g", "carbohidratos_g", "grasa_g", "fibra_g", "azucar_g"] as const;

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión para analizar tu comida." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !servicio) return Response.json({ error: "El servicio no está configurado." }, { status: 503 });
  const db = createClient(url, servicio, { auth: { persistSession: false } });

  const { data: socio } = await db.rpc("tiene_plan_activo", { p_usuario: uid });
  if (!socio) return Response.json({ error: "El análisis de comida por foto es parte de los planes de membresía.", plan: false }, { status: 403 });

  const body = (await request.json().catch(() => null)) as { foto?: unknown; miniatura?: unknown; nota?: unknown } | null;
  const foto = base64(body?.foto, MAX_FOTO);
  const miniatura = base64(body?.miniatura, MAX_MINIATURA);
  if (!foto) return Response.json({ error: "La foto no es válida o es demasiado grande." }, { status: 400 });
  const nota = texto(body?.nota, 200).trim();

  const desde = new Date(Date.now() - 86_400_000).toISOString();
  const { count } = await db.from("analisis_comida").select("id", { count: "exact", head: true }).eq("user_id", uid).gte("creado", desde);
  if ((count ?? 0) >= LIMITE_DIA || !dentroDelLimite(`comida:${uid}`, 20))
    return Response.json({ error: "Llegaste al límite de análisis por ahora. Intenta más tarde." }, { status: 429 });

  // Contexto anónimo para personalizar el consejo.
  const { data: exp } = await db.from("expedientes").select("perfil").eq("user_id", uid).maybeSingle<{ perfil: { sexo?: string; fechaNacimiento?: string; condiciones?: string[]; metas?: string[] } | null }>();
  const perfil = exp?.perfil;
  const edad = perfil?.fechaNacimiento ? Math.floor((Date.now() - Date.parse(perfil.fechaNacimiento)) / (365.25 * 86_400_000)) : null;
  const entrada = { nota_de_la_persona: nota || null, sexo: perfil?.sexo ?? null, edad, condiciones: perfil?.condiciones ?? [], metas: perfil?.metas ?? [] };

  const res = await pedirJSON<Respuesta>({ instrucciones: INSTRUCCIONES, entrada, esquema: ESQUEMA, etiqueta: "comida", imagen: { datos: foto, mime: "image/jpeg" }, temperatura: 0.2 });
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  const r = res.datos;
  if (!r.es_comida || !Array.isArray(r.alimentos) || r.alimentos.length === 0)
    return Response.json({ error: "No encontramos comida ni bebida en la foto. Intenta con otra toma, más de cerca y con buena luz." }, { status: 422 });

  // Se limpian los números y los totales se recalculan con la suma de los alimentos (siempre cuadran).
  const alimentos = r.alimentos.slice(0, 15).map((a) => ({
    nombre: texto(a.nombre, 80),
    porcion: texto(a.porcion, 60),
    gramos: num(a.gramos, 3000),
    ...Object.fromEntries(CLAVES_NUTRIENTES.map((k) => [k, num(a[k], k === "calorias" ? 5000 : 500)])),
  })) as AnalisisComida["alimentos"];
  const totales = Object.fromEntries(CLAVES_NUTRIENTES.map((k) => [k, Math.round(alimentos.reduce((s, a) => s + a[k], 0) * 10) / 10])) as unknown as Nutrientes;
  const analisis: AnalisisComida = {
    platillo: texto(r.platillo, 100) || "Tu comida",
    confianza: ["alta", "media", "baja"].includes(r.confianza) ? r.confianza : "media",
    alimentos,
    totales,
    sodio_mg: num(r.sodio_mg, 20_000),
    grasa_saturada_g: num(r.grasa_saturada_g, 500),
    indice_glucemico: ["bajo", "medio", "alto"].includes(r.indice_glucemico) ? r.indice_glucemico : "medio",
    semaforo: ["verde", "amarillo", "rojo"].includes(r.semaforo) ? r.semaforo : "amarillo",
    comentario: texto(r.comentario, 400),
    sugerencias: (Array.isArray(r.sugerencias) ? r.sugerencias : []).slice(0, 3).map((x) => texto(x, 200)).filter(Boolean),
  };

  // Miniatura en el bucket privado del paciente (si falla, el análisis se guarda sin foto).
  const id = crypto.randomUUID();
  let ruta: string | null = null;
  if (miniatura) {
    const { error } = await db.storage.from("comidas").upload(`${uid}/${id}.jpg`, Buffer.from(miniatura, "base64"), { contentType: "image/jpeg" });
    if (!error) ruta = `${uid}/${id}.jpg`;
  }
  const { error } = await db.from("analisis_comida").insert({ id, user_id: uid, foto: ruta, nota, resultado: analisis, modelo: res.modelo });
  if (error) {
    // Sin la fila, el análisis no aparece en el historial: se avisa en lugar de decir que quedó guardado.
    console.error("[comida] no se guardó el análisis:", error.message);
    if (ruta) await db.storage.from("comidas").remove([ruta]);
    return Response.json({ error: "Analizamos tu foto pero no se pudo guardar. Intenta de nuevo en un momento." }, { status: 500 });
  }
  return Response.json({ id, analisis, foto: ruta });
}
