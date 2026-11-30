import { dentroDelLimite, pedirJSON, texto, usuarioDeSesion } from "@/lib/ia-servidor";

/**
 * Revisión semanal con IA. Recibe SOLO números y datos anónimos de la semana (cumplimiento, hábitos, metas generales)
 * y devuelve un resumen y hasta 3 sugerencias. Las sugerencias de menú o ejercicio incluyen un "pedido" que la app
 * puede aplicar con un clic usando los planes con IA, que a su vez validan todo contra las reglas de seguridad.
 */

export const maxDuration = 60;

type Entrada = {
  metas: string[];
  tieneMenu: boolean;
  tienePlan: boolean;
  semana: {
    diasRegistrados: number;
    racha: number;
    comidas: { planeadas: number; registradas: number; cumplimiento: number | null; seSalta: string[] };
    ejercicio: { planeadas: number; completas: number; parciales: number; minutos: number };
    agua: number | null;
    sueno: number | null;
    energia: number | null;
  };
  efectos: string[];
};

const num = (x: unknown) => (typeof x === "number" && Number.isFinite(x) ? Math.round(x * 10) / 10 : null);

function limpiar(body: unknown): Entrada | null {
  const b = body as Partial<Entrada>;
  const s = b?.semana;
  if (!s || !s.comidas || !s.ejercicio) return null;
  const lista = (x: unknown, n: number, m: number) => (Array.isArray(x) ? x.slice(0, n).map((y) => texto(y, m)) : []);
  return {
    metas: lista(b.metas, 6, 60),
    tieneMenu: !!b.tieneMenu,
    tienePlan: !!b.tienePlan,
    semana: {
      diasRegistrados: num(s.diasRegistrados) ?? 0,
      racha: num(s.racha) ?? 0,
      comidas: {
        planeadas: num(s.comidas.planeadas) ?? 0,
        registradas: num(s.comidas.registradas) ?? 0,
        cumplimiento: num(s.comidas.cumplimiento),
        seSalta: lista(s.comidas.seSalta, 5, 40),
      },
      ejercicio: {
        planeadas: num(s.ejercicio.planeadas) ?? 0,
        completas: num(s.ejercicio.completas) ?? 0,
        parciales: num(s.ejercicio.parciales) ?? 0,
        minutos: num(s.ejercicio.minutos) ?? 0,
      },
      agua: num(s.agua),
      sueno: num(s.sueno),
      energia: num(s.energia),
    },
    efectos: lista(b.efectos, 8, 40),
  };
}

const INSTRUCCIONES = `Eres un coach de salud mexicano, cálido y profesional, que revisa la semana de una persona en su app.
Recibes solo números de su semana: cuántas comidas de su menú registró y cumplió (y qué tiempos de comida se salta), sesiones de ejercicio planeadas y hechas, minutos de actividad, promedio de agua (vasos), sueño (horas) y energía (1 a 5), su racha de días registrando, sus metas y efectos secundarios que registró.
Reglas:
- "resumen": 2 o 3 frases en español de México, tuteando. Reconoce lo que hizo bien con datos concretos y señala una sola área de mejora. Sin regaños ni culpas.
- "sugerencias": de 1 a 3, concretas y realistas para la próxima semana. Cada una con "area": "menu", "ejercicio" o "habito".
  - Para "menu" o "ejercicio", incluye "pedido": una instrucción corta que se le dará a la IA que arma el plan (p. ej. "desayunos que se preparen en 5 minutos", "mover la sesión del viernes a un día con más tiempo y hacerla más corta"). Solo si la persona tiene ese plan ("tieneMenu" / "tienePlan").
  - Para "habito" deja "pedido" vacío.
- Si registró pocos días, la primera sugerencia es registrar a diario (área "habito").
- Si hay efectos secundarios fuertes o muchos, sugiere comentarlos con su médico. Nunca indiques cambiar dosis de medicamentos o péptidos.
- No des diagnósticos ni prometas resultados médicos. No menciones calorías.`;

const ESQUEMA = {
  type: "OBJECT",
  properties: {
    resumen: { type: "STRING" },
    sugerencias: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: { area: { type: "STRING", enum: ["menu", "ejercicio", "habito"] }, texto: { type: "STRING" }, pedido: { type: "STRING" } },
        required: ["area", "texto", "pedido"],
      },
    },
  },
  required: ["resumen", "sugerencias"],
};

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión para usar la revisión con IA." }, { status: 401 });
  if (!dentroDelLimite(`revision:${uid}`, 8)) return Response.json({ error: "Llegaste al límite de revisiones por ahora. Intenta en un rato." }, { status: 429 });

  const entrada = limpiar(await request.json().catch(() => null));
  if (!entrada) return Response.json({ error: "Solicitud no válida." }, { status: 400 });

  const res = await pedirJSON<{ resumen?: string; sugerencias?: { area?: string; texto?: string; pedido?: string }[] }>({
    instrucciones: INSTRUCCIONES,
    entrada,
    esquema: ESQUEMA,
    etiqueta: "revision-ia",
  });
  if ("error" in res) return Response.json({ error: res.error }, { status: res.status });
  const areas = ["menu", "ejercicio", "habito"];
  return Response.json({
    resumen: texto(res.datos.resumen, 600),
    sugerencias: (res.datos.sugerencias ?? [])
      .filter((s) => areas.includes(s.area ?? "") && s.texto)
      .slice(0, 3)
      .map((s) => ({
        area: s.area,
        texto: texto(s.texto, 240),
        // Solo se puede aplicar a un plan que exista.
        pedido: (s.area === "menu" && entrada.tieneMenu) || (s.area === "ejercicio" && entrada.tienePlan) ? texto(s.pedido, 200) : "",
      })),
  });
}
