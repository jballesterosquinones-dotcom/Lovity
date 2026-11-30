// Módulo de marketing: tipos y catálogos compartidos por el navegador y el servidor (sin dependencias de cliente).
import type { Hallazgo } from "@/lib/marketing-reglas";

export type Red = "meta" | "google" | "tiktok";
export type Objetivo = "prospectos" | "suscripciones" | "reconocimiento" | "reactivacion";
export type Linea = "peso" | "diabetes" | "bienestar" | "integral" | "marca";
export type EstadoCampana = "borrador" | "revision" | "aprobada" | "activa" | "pausada" | "terminada";

export type Campana = {
  id: string;
  nombre: string;
  clave: string;
  objetivo: Objetivo;
  linea: Linea;
  redes: Red[];
  segmento: string;
  geografia: string[];
  presupuesto_diario: number;
  inicio: string | null;
  fin: string | null;
  estado: EstadoCampana;
  brief: string;
  notas: string;
  aprobada_por: string | null;
  aprobada_en: string | null;
  creado: string;
  actualizado: string;
  plan: PlanCampana | null;
  prompt: string;
  audiencia: Audiencia | null;
};

/** Plan completo propuesto por la IA desde un prompt, ya ajustado por las reglas del código. */
export type PlanCampana = {
  nombre: string;
  linea: Linea;
  objetivo: Objetivo;
  redes: Red[];
  geografia: string[];
  segmento: string;
  resumen: string;
  presupuesto_mensual: number;
  costo_objetivo: number;
  evento_optimizacion: string;
  destino: string;
  reparto: { red: Red; porcentaje: number; mensual: number }[];
  estructura: {
    red: Red;
    tipo: string;
    nombre: string;
    presupuesto_diario: number;
    conjuntos: { nombre: string; audiencia: string; presupuesto_diario: number }[];
    conceptos: { angulo: string; titular: string; verificacion: Hallazgo[] }[];
  }[];
  palabras_clave: string[];
  negativas: string[];
  calendario: { etapa: string; acciones: string }[];
  supuestos: string[];
  avisos: string[];
  modelo: string;
};
export type NuevaCampana = Pick<Campana, "nombre" | "clave" | "objetivo" | "linea" | "redes" | "segmento" | "geografia" | "presupuesto_diario" | "inicio" | "fin" | "brief"> & Partial<Pick<Campana, "plan" | "prompt" | "estado" | "audiencia">>;
export type Resultado = { campana_id: string; visitantes: number; vistas: number; cuentas: number; ultima_visita: string | null };

export const REDES: Record<Red, string> = { meta: "Meta (Facebook e Instagram)", google: "Google y YouTube", tiktok: "TikTok" };
export const OBJETIVOS: Record<Objetivo, string> = { prospectos: "Conseguir solicitudes de evaluación", suscripciones: "Vender membresías", reconocimiento: "Dar a conocer la marca", reactivacion: "Recuperar pacientes" };
export const LINEAS: Record<Linea, string> = { peso: "Control de peso", diabetes: "Diabetes y prediabetes", bienestar: "Bienestar y belleza", integral: "Salud integral", marca: "Marca EleviaMD" };
export const ESTADOS: Record<EstadoCampana, { etiqueta: string; tono: "neutral" | "primary" | "ok" | "warn" | "risk" }> = {
  borrador: { etiqueta: "Borrador", tono: "neutral" },
  revision: { etiqueta: "En revisión", tono: "warn" },
  aprobada: { etiqueta: "Aprobada", tono: "primary" },
  activa: { etiqueta: "Activa", tono: "ok" },
  pausada: { etiqueta: "Pausada", tono: "warn" },
  terminada: { etiqueta: "Terminada", tono: "neutral" },
};
export const CIUDADES = ["Ciudad de México", "Guadalajara", "Zapopan", "Monterrey", "San Pedro Garza García", "Querétaro", "Puebla", "León", "Mérida", "Puerto Vallarta", "Cancún", "Todo México"];

/**
 * Clave de seguimiento (utm_campaign) neutra, p. ej. "ev-2611-k3f9": año y mes más 4 caracteres al azar.
 * No lleva el nombre de la campaña para que ninguna condición de salud viaje en la URL que leen Meta, Google y TikTok.
 */
export const claveNueva = (ahora = new Date()) => `ev-${String(ahora.getFullYear()).slice(2)}${String(ahora.getMonth() + 1).padStart(2, "0")}-${Math.random().toString(36).slice(2, 6).padEnd(4, "0")}`;

/** Enlace a la landing que identifica la campaña y la red en los indicadores. */
export const enlaceDe = (origen: string, clave: string, red: Red) => `${origen}/?utm_source=${red}&utm_medium=pauta&utm_campaign=${clave}`;

// ---------------------------------------------------------------- Público de la campaña (cuestionario)

export type TipoPieza = "imagen" | "carrusel" | "video";
export const TIPOS_PIEZA: Record<TipoPieza, string> = { imagen: "Imagen", carrusel: "Carrusel", video: "Video o reel" };

/**
 * Respuestas del cuestionario del público. Orientan a la IA en el mensaje, el tono y la imagen.
 * Las de salud (motivación y etapa) nunca se usan para segmentar en las redes: Meta, Google y TikTok lo prohíben
 * y son datos sensibles para la ley de protección de datos.
 */
export type Audiencia = {
  edad: [number, number];
  genero: "todos" | "mujeres" | "hombres";
  nse: string[];
  estilo: string[];
  intereses: string[];
  motivacion: string[];
  etapa: string;
  barreras: string[];
  zonas: string;
  tono: string;
  formatos: TipoPieza[];
  notas: string;
};

export const OPCIONES_AUDIENCIA = {
  // Niveles socioeconómicos de la AMAI.
  nse: ["A/B (alto)", "C+ (medio alto)", "C (medio)", "C- (medio bajo)"],
  estilo: ["Ejecutivos y profesionistas", "Emprendedores y dueños de negocio", "Mamás y papás con hijos", "Deportistas y vida activa", "Viajeros frecuentes", "Adultos mayores activos", "Estudiantes de posgrado y jóvenes profesionistas"],
  intereses: ["Bienestar y spa", "Fitness y gimnasio", "Nutrición y cocina saludable", "Moda y belleza", "Viajes de lujo", "Tecnología y relojes inteligentes", "Longevidad y medicina preventiva", "Golf, pádel y tenis"],
  motivacion: ["Controlar su peso", "Vivir con diabetes o prediabetes", "Prevención y chequeos", "Energía y rendimiento", "Piel, cabello y belleza", "Longevidad", "Sueño y estrés", "Salud hormonal"],
  etapa: ["Aún no ha buscado ayuda", "Ya intentó dietas o programas sin éxito", "Tiene diagnóstico y busca acompañamiento", "Está sano y quiere mantenerse así"],
  barreras: ["Falta de tiempo", "Precio", "Desconfianza en la telemedicina", "Malas experiencias previas", "Pena o estigma", "Miedo a los medicamentos"],
  tono: ["Elegante y sereno", "Cercano y cálido", "Científico y experto", "Energético y motivador"],
} as const;

export const audienciaVacia = (): Audiencia => ({ edad: [30, 55], genero: "todos", nse: [], estilo: [], intereses: [], motivacion: [], etapa: "", barreras: [], zonas: "", tono: "Elegante y sereno", formatos: ["imagen"], notas: "" });

/** Normaliza lo que llega del navegador o de la base: solo opciones conocidas, edad de 18 a 80 y textos acotados. */
export function limpiarAudiencia(x: unknown): Audiencia | null {
  if (!x || typeof x !== "object") return null;
  const a = x as Record<string, unknown>;
  const lista = (v: unknown, ok: readonly string[]) => (Array.isArray(v) ? v.filter((y): y is string => typeof y === "string" && ok.includes(y)) : []);
  const edad = Array.isArray(a.edad) ? a.edad.map((n) => Math.round(Number(n))) : [];
  const min = Math.min(80, Math.max(18, edad[0] || 18));
  const max = Math.min(80, Math.max(min, edad[1] || 65));
  return {
    edad: [min, max],
    genero: a.genero === "mujeres" || a.genero === "hombres" ? a.genero : "todos",
    nse: lista(a.nse, OPCIONES_AUDIENCIA.nse),
    estilo: lista(a.estilo, OPCIONES_AUDIENCIA.estilo),
    intereses: lista(a.intereses, OPCIONES_AUDIENCIA.intereses),
    motivacion: lista(a.motivacion, OPCIONES_AUDIENCIA.motivacion),
    etapa: (OPCIONES_AUDIENCIA.etapa as readonly string[]).includes(a.etapa as string) ? (a.etapa as string) : "",
    barreras: lista(a.barreras, OPCIONES_AUDIENCIA.barreras),
    zonas: typeof a.zonas === "string" ? a.zonas.slice(0, 200) : "",
    tono: (OPCIONES_AUDIENCIA.tono as readonly string[]).includes(a.tono as string) ? (a.tono as string) : "Elegante y sereno",
    formatos: lista(a.formatos, Object.keys(TIPOS_PIEZA)) as TipoPieza[],
    notas: typeof a.notas === "string" ? a.notas.slice(0, 500) : "",
  };
}

/** Público en una frase, para la tarjeta de la campaña y el campo «segmento». */
export const resumenAudiencia = (a: Audiencia) =>
  [
    `${a.genero === "todos" ? "Mujeres y hombres" : a.genero === "mujeres" ? "Mujeres" : "Hombres"} de ${a.edad[0]} a ${a.edad[1]} años`,
    a.nse.length > 0 && `NSE ${a.nse.map((n) => n.split(" ")[0]).join(", ")}`,
    a.estilo.length > 0 && a.estilo.join(", ").toLowerCase(),
    a.zonas && `zonas: ${a.zonas}`,
  ]
    .filter(Boolean)
    .join(" · ");

/** Lo que recibe la IA: el público completo, con las variables de salud marcadas como «solo para el mensaje». */
export const audienciaParaIA = (a: Audiencia) => ({
  edad: `${a.edad[0]} a ${a.edad[1]} años`,
  genero: a.genero,
  nivel_socioeconomico: a.nse,
  estilo_de_vida: a.estilo,
  intereses: a.intereses,
  zonas_dentro_de_las_ciudades: a.zonas || undefined,
  tono_deseado: a.tono,
  solo_para_elegir_el_mensaje_nunca_para_segmentar: { motivaciones_de_salud: a.motivacion, etapa: a.etapa || undefined, barreras_y_objeciones: a.barreras },
  notas: a.notas || undefined,
});
