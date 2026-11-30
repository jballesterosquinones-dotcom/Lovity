import { puntajesHabitos, phenoAge, valoresActuales } from "@/lib/calculos";
import type { Datos, Sexo } from "@/lib/tipos";
import { crearContexto, type Contexto } from "@/lib/motor";

/**
 * Life-expectancy and healthspan estimate. It is an orientative model, not a prediction:
 *  1. Baseline: remaining life expectancy for age and sex from a Gompertz-Makeham mortality curve
 *     calibrated to Mexico (remaining life expectancy ≈ 54.5 / 59.5 years at 20 and 21 / 23.5 at 60,
 *     men / women; INEGI and WHO life tables).
 *  2. Each factor adds or subtracts years using effect sizes from published cohorts and meta-analyses
 *     (referenced at age ~45 and scaled by the remaining years at the person's age).
 *  3. Healthspan subtracts the expected years lived in poor health (WHO healthy-life-expectancy gap for Mexico).
 * Pending review by a health professional.
 */
export const VERSION_LONGEVIDAD = "2026.09.1";

const B = 0.09;
const PARAMS: Record<Sexo, { a: number; c: number; aniosMalaSalud: number }> = {
  M: { a: 4.4394e-5, c: 0.00229, aniosMalaSalud: 9 },
  F: { a: 3.4939e-5, c: 0.0008, aniosMalaSalud: 11.5 },
};

/** Remaining life expectancy (years) at age x under the calibrated Gompertz-Makeham curve. */
export function vidaRestanteBase(x: number, sexo: Sexo): number {
  const { a, c } = PARAMS[sexo];
  const S = (t: number) => Math.exp(-c * t - (a / B) * (Math.exp(B * t) - 1));
  const sx = S(x);
  let suma = 0;
  for (let t = x; t < 125; t += 0.1) suma += S(t) * 0.1;
  return suma / sx;
}

export type AreaPlan = "nutricion" | "ejercicio" | "descanso";

export type Factor = {
  id: string;
  nombre: string;
  /** What the person has, in plain words ("Menos de 75 min de actividad a la semana"). */
  detalle: string;
  /** Years added (+) or subtracted (−), already scaled to the person's age. */
  anios: number;
  fuente: string;
  /** Best achievable contribution if the person changes this habit (scaled); undefined if not modifiable. */
  mejor?: number;
  area?: AreaPlan;
};

export type Longevidad = {
  edad: number;
  base: number;
  vida: number;
  vidaSaludable: number;
  maximo: number;
  maximoSaludable: number;
  factores: Factor[];
  /** Factors that could not be evaluated for lack of data. */
  faltantes: string[];
  gananciaPorArea: Record<AreaPlan, number>;
};

const interpolar = (x: number, puntos: [number, number][]) => {
  for (let i = 1; i < puntos.length; i++) {
    const [x0, y0] = puntos[i - 1];
    const [x1, y1] = puntos[i];
    if (x <= x1) return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
  }
  return puntos[puntos.length - 1][1];
};

export function calcularLongevidad(datos: Datos): Longevidad | null {
  const ctx = crearContexto(datos);
  if (!ctx) return null;
  const { edad, sexo } = ctx;
  const restante = vidaRestanteBase(edad, sexo);
  // Effect sizes are referenced at age ~45; they shrink as fewer years remain.
  const k = Math.min(Math.max(restante / vidaRestanteBase(45, sexo), 0.25), 1.3);
  const esc = (n: number) => Math.round(n * k * 10) / 10;

  const factores: Factor[] = [];
  const faltantes: string[] = [];
  const agregar = (f: Omit<Factor, "anios" | "mejor"> & { anios: number; mejor?: number }) =>
    factores.push({ ...f, anios: esc(f.anios), mejor: f.mejor === undefined ? undefined : esc(f.mejor) });

  habitos(ctx, datos, agregar, faltantes);
  cuerpoYSalud(ctx, agregar);
  sangre(ctx, datos, agregar, faltantes);

  const suma = factores.reduce((s, f) => s + f.anios, 0);
  const vida = Math.min(Math.max(edad + restante + suma, edad + 1), 105);
  const gananciaPorArea: Record<AreaPlan, number> = { nutricion: 0, ejercicio: 0, descanso: 0 };
  let ganancia = 0;
  for (const f of factores) {
    if (f.mejor === undefined || f.mejor <= f.anios) continue;
    const g = f.mejor - f.anios;
    ganancia += g;
    if (f.area) gananciaPorArea[f.area] += g;
  }
  const maximo = Math.min(vida + ganancia, 105);

  // Years expected in poor health; never more than 40% of the remaining years.
  const malaSalud = (v: number) => Math.min(PARAMS[sexo].aniosMalaSalud, (v - edad) * 0.4);
  return {
    edad,
    base: edad + restante,
    vida,
    vidaSaludable: vida - malaSalud(vida),
    maximo,
    maximoSaludable: maximo - malaSalud(maximo),
    factores: factores.sort((a, b) => Math.abs(b.anios) - Math.abs(a.anios)),
    faltantes,
    gananciaPorArea: Object.fromEntries(Object.entries(gananciaPorArea).map(([k2, v]) => [k2, Math.round(v * 10) / 10])) as Record<AreaPlan, number>,
  };
}

type Agregar = (f: Omit<Factor, "anios" | "mejor"> & { anios: number; mejor?: number }) => void;

function habitos(c: Contexto, datos: Datos, agregar: Agregar, faltantes: string[]) {
  const tabaco = c.h("tabaco");
  if (tabaco) {
    const t = { nunca: [0, "No fumas"], ex: [-1, "Dejaste de fumar"], ocasional: [-4, "Fumas de vez en cuando"], diario: [-9, "Fumas diario"] }[tabaco] as [number, string];
    agregar({
      id: "tabaco",
      nombre: "Tabaco",
      detalle: t[1],
      anios: t[0],
      mejor: tabaco === "diario" || tabaco === "ocasional" ? -1 : undefined,
      area: "descanso",
      fuente: "Jha et al., NEJM 2013: fumar resta al menos 10 años de vida; dejarlo antes de los 40 recupera cerca de 9.",
    });
  } else faltantes.push("Tabaco");

  const min = c.h("minutos_semana");
  if (min) {
    const t = { "0": [-2, "Casi nada de actividad"], "<75": [-1, "Menos de 75 min de actividad a la semana"], "75-149": [0.5, "75 a 149 min de actividad a la semana"], "150-299": [1.5, "150 a 299 min de actividad a la semana"], "300+": [2, "300 min o más de actividad a la semana"] }[min] as [number, string];
    agregar({
      id: "actividad",
      nombre: "Actividad física",
      detalle: t[1],
      anios: t[0],
      mejor: 2,
      area: "ejercicio",
      fuente: "Moore et al., PLoS Medicine 2012: 150 a 299 min de actividad a la semana se asocian con 3.4 años más de vida frente a la inactividad.",
    });
  } else faltantes.push("Actividad física");

  const fuerza = c.h("fuerza_dias");
  if (fuerza) {
    agregar({
      id: "fuerza",
      nombre: "Ejercicio de fuerza",
      detalle: { "0": "No haces fuerza", "1": "Fuerza 1 día por semana", "2+": "Fuerza 2 o más días por semana" }[fuerza] ?? fuerza,
      anios: { "0": 0, "1": 0.25, "2+": 0.5 }[fuerza] ?? 0,
      mejor: 0.5,
      area: "ejercicio",
      fuente: "Momma et al., meta-análisis, Br J Sports Med 2022: el entrenamiento de fuerza se asocia con 10 a 17% menos mortalidad.",
    });
  }

  if (datos.habitos?.frutas_verduras) {
    const dieta = puntajesHabitos(datos.habitos).find((s) => s.id === "alimentacion")!;
    const anios = interpolar(dieta.puntaje, [
      [1, -3],
      [2, -1.5],
      [3, 0],
      [4, 2],
      [5, 4],
    ]);
    agregar({
      id: "alimentacion",
      nombre: "Alimentación",
      detalle: `Calidad de tu alimentación: ${dieta.puntaje.toFixed(1)} de 5`,
      anios,
      mejor: 4,
      area: "nutricion",
      fuente: "Fadnes et al., PLoS Medicine 2022: pasar de una dieta típica a una óptima a los 40 años se asocia con hasta 10 años más de vida.",
    });
  } else faltantes.push("Alimentación");

  const alcohol = c.h("alcohol");
  if (alcohol) {
    const anios = { "15+": -2.5, "8-14": -1, "1-7": 0, "0": 0 }[alcohol] ?? 0;
    agregar({
      id: "alcohol",
      nombre: "Alcohol",
      detalle: { "15+": "15 o más bebidas por semana", "8-14": "8 a 14 bebidas por semana", "1-7": "1 a 7 bebidas por semana", "0": "No tomas alcohol" }[alcohol] ?? alcohol,
      anios,
      mejor: 0,
      area: "nutricion",
      fuente: "Wood et al., Lancet 2018: más de 100 g de alcohol a la semana (unas 7 bebidas) se asocia con menor esperanza de vida.",
    });
  }

  const sueno = c.h("horas_sueno");
  if (sueno) {
    agregar({
      id: "sueno",
      nombre: "Sueño",
      detalle: { "<5": "Duermes menos de 5 horas", "5-6": "Duermes 5 a 6 horas", "7-8": "Duermes 7 a 8 horas", "9+": "Duermes 9 horas o más" }[sueno] ?? sueno,
      anios: { "<5": -1.5, "5-6": -0.5, "7-8": 0, "9+": -0.5 }[sueno] ?? 0,
      mejor: 0,
      area: "descanso",
      fuente: "Cappuccio et al., meta-análisis, Sleep 2010: dormir poco o demasiado se asocia con mayor mortalidad.",
    });
  }

  if (c.h("animo") === "bajo") {
    agregar({
      id: "animo",
      nombre: "Estado de ánimo",
      detalle: "Ánimo bajo en las últimas semanas",
      anios: -2,
      mejor: 0,
      area: "descanso",
      fuente: "Walker et al., JAMA Psychiatry 2015: los trastornos mentales se asocian con una reducción importante de la esperanza de vida; con tratamiento el riesgo baja.",
    });
  }
}

function cuerpoYSalud(c: Contexto, agregar: Agregar) {
  const imc = c.imc;
  const [anios, detalle] =
    imc < 18.5 ? [-2, "Bajo peso"] : imc < 25 ? [0, "Peso saludable"] : imc < 30 ? [-0.5, "Sobrepeso"] : imc < 35 ? [-2.5, "Obesidad grado 1"] : imc < 40 ? [-5, "Obesidad grado 2"] : [-8, "Obesidad grado 3"];
  agregar({
    id: "imc",
    nombre: "Peso (IMC)",
    detalle: `${detalle} · IMC ${imc.toFixed(1)}`,
    anios,
    mejor: imc >= 25 || imc < 18.5 ? 0 : undefined,
    area: "nutricion",
    fuente: "Global BMI Mortality Collaboration, Lancet 2016; Prospective Studies Collaboration, Lancet 2009.",
  });

  if (c.tiene("diabetes"))
    agregar({
      id: "diabetes",
      nombre: "Diabetes",
      detalle: "Tienes diabetes",
      anios: -6,
      fuente: "Emerging Risk Factors Collaboration, NEJM 2011: la diabetes a los 50 años se asocia con unos 6 años menos de vida. Un buen control reduce el riesgo.",
    });
  if (c.tiene("cardiovascular"))
    agregar({
      id: "cardiovascular",
      nombre: "Enfermedad del corazón",
      detalle: "Antecedente de infarto, derrame o enfermedad del corazón",
      anios: -6,
      fuente: "Emerging Risk Factors Collaboration, JAMA 2015.",
    });
}

function sangre(c: Contexto, datos: Datos, agregar: Agregar, faltantes: string[]) {
  const valores = valoresActuales(datos.mediciones, c.perfil);
  const pa = phenoAge(valores, c.perfil);
  if (pa.ok) {
    const d = pa.diferencia;
    agregar({
      id: "edad-biologica",
      nombre: "La edad de tu cuerpo",
      detalle: (() => {
        const n = Math.round(pa.edadBiologica) - pa.edadCronologica;
        return n === 0 ? "Va a la par de tu edad" : n < 0 ? `${-n} ${n === -1 ? "año" : "años"} más joven que tu edad` : `${n} ${n === 1 ? "año" : "años"} mayor que tu edad`;
      })(),
      // Aging faster by X years ≈ the mortality of someone X years older: remaining years drop by ~0.8 per year.
      anios: Math.max(Math.min(-0.8 * d, 8), -8),
      fuente: "Levine et al., Aging 2018 (PhenoAge): cada año de edad biológica por encima de la real se asocia con cerca de 9% más riesgo de mortalidad.",
    });
  } else faltantes.push("La edad de tu cuerpo (análisis de sangre)");

  const ldl = c.v("ldl");
  const apob = c.v("apob");
  if (ldl !== undefined || apob !== undefined) {
    const alto = (ldl ?? 0) >= 160 || (apob ?? 0) >= 130;
    const limite = (ldl ?? 0) >= 130 || (apob ?? 0) >= 90;
    agregar({
      id: "colesterol",
      nombre: "Colesterol LDL / ApoB",
      detalle: alto ? "Colesterol LDL o ApoB altos" : limite ? "Colesterol LDL o ApoB por arriba de lo óptimo" : "Colesterol en rango óptimo",
      anios: alto ? -1 : limite ? -0.5 : 0,
      mejor: alto || limite ? 0 : undefined,
      area: "nutricion",
      fuente: "Cholesterol Treatment Trialists' Collaboration, Lancet 2010: cada 39 mg/dL menos de LDL reduce 22% los eventos cardiovasculares graves.",
    });
  } else faltantes.push("Colesterol LDL o ApoB");
}
