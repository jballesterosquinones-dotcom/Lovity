import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { comeGrupo, type GrupoAlimento } from "@/data/alimentacion";
import { METAS } from "@/data/cuestionario";
import { edadEnAnios, formatoNumero, imc, valoresActuales } from "@/lib/calculos";
import type { Datos, Evidencia, Modulo, Perfil, Recomendacion, Sexo, Veredicto } from "@/lib/tipos";

/**
 * Recommendation engine. Rules are deterministic and reviewable: the same data always gives the same
 * result, and every recommendation carries the data that triggered it and its evidence.
 * Content pending review by a health professional.
 */
export const VERSION_REGLAS = "2026.09.3";

export type Contexto = {
  perfil: Perfil;
  edad: number;
  sexo: Sexo;
  imc: number;
  v: (clave: string) => number | undefined;
  h: (pregunta: string) => string | undefined;
  tiene: (condicion: string) => boolean;
  toma: (medicamento: string) => boolean;
  metas: string[];
  quiere: (meta: string) => boolean;
  /** "LDL 165 mg/dL" for the person's current value. */
  dato: (clave: string) => string;
  /** Si come ese grupo de alimentos (según su tipo de alimentación y alergias). */
  come: (grupo: GrupoAlimento) => boolean;
  sinLactosa: boolean;
  vegano: boolean;
  vegetariano: boolean;
};

export function crearContexto(datos: Datos): Contexto | null {
  const perfil = datos.perfil;
  if (!perfil) return null;
  const valores = valoresActuales(datos.mediciones, perfil);
  const v = (c: string) => valores[c]?.valor;
  return {
    perfil,
    edad: edadEnAnios(perfil.fechaNacimiento),
    sexo: perfil.sexo,
    imc: imc(perfil),
    v,
    h: (p) => datos.habitos?.[p],
    tiene: (c) => perfil.condiciones.includes(c),
    toma: (m) => perfil.medicamentos.includes(m),
    metas: perfil.metas ?? [],
    quiere: (m) => (perfil.metas ?? []).includes(m),
    come: (g) => comeGrupo(perfil.alimentacion, g),
    sinLactosa: perfil.alimentacion?.intolerancias.includes("lactosa") ?? false,
    vegano: perfil.alimentacion?.patron === "vegano",
    vegetariano: perfil.alimentacion?.patron === "vegetariano" || perfil.alimentacion?.patron === "vegano",
    dato: (c) => {
      const b = BIOMARCADOR_POR_CLAVE[c];
      const x = v(c);
      return x === undefined ? `${b.nombre}: sin dato` : `${b.nombre.split(" (")[0]}: ${formatoNumero(x)} ${b.unidad}`;
    },
  };
}

type Regla = (c: Contexto) => Omit<Recomendacion, "modulo"> | null;

const mayor = (x: number | undefined, lim: number) => x !== undefined && x >= lim;

// ---------------------------------------------------------------- Alimentos según cómo come la persona

/** Une una lista en español: "a, b y c" (o "a, b o c"). Ignora los vacíos. */
function unir(lista: (string | false)[], conjuncion = "y"): string {
  const xs = lista.filter((x): x is string => !!x);
  return xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} ${conjuncion} ${xs.at(-1)}`;
}

const lacteos = (c: Contexto) => c.come("lacteos") && (c.sinLactosa ? "lácteos deslactosados" : "lácteos");

const fuentesProteina = (c: Contexto) =>
  unir([c.come("huevo") && "huevo", c.come("carne") && "pollo", c.come("pescado") && "pescado", lacteos(c), "leguminosas", !c.come("carne") && c.come("soya") && "tofu"]);

/** Omega-3: pescado si lo come; si no, fuentes vegetales. */
const accionOmega3 = (c: Contexto) =>
  c.come("pescado")
    ? "Agrega 2 raciones de pescado a la semana."
    : `Agrega omega-3 de plantas todos los días: ${unir(["linaza molida", "chía", c.come("nueces") && "nueces"])}.`;
const menor = (x: number | undefined, lim: number) => x !== undefined && x < lim;

// ---------------------------------------------------------------- Nutrición

const EV_LIPIDOS: Evidencia = {
  nivel: "A",
  resumen: "Cambiar grasas saturadas por insaturadas y aumentar la fibra soluble baja el LDL de forma comprobada en ensayos clínicos.",
  fuentes: ["Guía ACC/AHA 2018 de manejo del colesterol", "Jenkins et al. Portfolio diet, JAMA 2003"],
};

const NUTRICION: Regla[] = [
  (c) => {
    if (!c.quiere("peso") || c.imc >= 18.5) return null;
    return {
      id: "nut-bajo-peso",
      metas: ["peso"],
      titulo: "Tu peso está por debajo de lo saludable: bajar más no te conviene",
      veredicto: "no_recomendado",
      motivo:
        "Marcaste bajar de peso como meta, pero tu IMC está por debajo de 18.5. Con bajo peso aumentan el riesgo de anemia, pérdida de masa muscular y ósea y alteraciones hormonales. Vale la pena que un médico o nutriólogo te valore antes de cualquier cambio.",
      datos: [`IMC: ${formatoNumero(c.imc)}`],
      acciones: ["Prioriza comer suficiente proteína y energía; el objetivo es ganar masa muscular, no perder peso.", "Consulta a un profesional si has perdido peso sin buscarlo o si te cuesta comer."],
      evidencia: {
        nivel: "A",
        resumen: "Un IMC menor de 18.5 se asocia con mayor mortalidad y con deficiencias nutricionales.",
        fuentes: ["OMS: clasificación del IMC", "Global BMI Mortality Collaboration, Lancet 2016"],
      },
      prioridad: 90,
    };
  },
  (c) => {
    if (!c.quiere("peso") || c.imc < 18.5 || c.imc >= 22) return null;
    return {
      id: "nut-peso-saludable",
      metas: ["peso"],
      titulo: "Tu peso ya está en rango saludable",
      veredicto: "precaucion",
      motivo: "Marcaste bajar de peso como meta, pero tu IMC ya es saludable. Bajar más no aporta beneficios de salud; enfócate en fuerza y calidad de tu alimentación.",
      datos: [`IMC: ${formatoNumero(c.imc)}`],
      evidencia: {
        nivel: "A",
        resumen: "Un IMC entre 18.5 y 24.9 se asocia con el menor riesgo; por debajo de 18.5 aumentan otros riesgos.",
        fuentes: ["OMS: clasificación del IMC", "Global BMI Mortality Collaboration, Lancet 2016"],
      },
      prioridad: 60,
    };
  },
  (c) => {
    if (!(c.quiere("musculo") || c.edad >= 65)) return null;
    if (menor(c.v("tfge"), 60) || c.tiene("renal")) return null;
    return {
      id: "nut-proteina",
      metas: ["musculo", "longevidad"],
      titulo: "Come suficiente proteína en cada comida",
      veredicto: "recomendado",
      motivo: c.quiere("musculo")
        ? "Para ganar músculo, la proteína es tan importante como el entrenamiento de fuerza."
        : "Después de los 65 el cuerpo aprovecha peor la proteína; comer suficiente protege tu músculo.",
      datos: [c.quiere("musculo") ? "Tu meta: ganar músculo" : `Edad: ${c.edad} años`],
      acciones: [
        `Meta diaria: alrededor de ${Math.round(c.perfil.pesoKg * 1.2)} a ${Math.round(c.perfil.pesoKg * 1.6)} g de proteína (1.2 a 1.6 g por kg de tu peso).`,
        `Reparte: 25 a 40 g en cada comida (${fuentesProteina(c)}).`,
        "Incluye proteína en la comida posterior a entrenar.",
      ],
      evidencia: {
        nivel: "A",
        resumen: "Junto con entrenamiento de fuerza, consumir unos 1.6 g/kg al día maximiza la ganancia de masa muscular.",
        fuentes: ["Morton et al., meta-análisis, Br J Sports Med 2018"],
      },
      prioridad: 50,
    };
  },
  (c) => {
    const alto = mayor(c.v("ldl"), 130) || mayor(c.v("apob"), 90) || mayor(c.v("colesterol_total"), 200);
    if (!alto) return null;
    const grave = mayor(c.v("ldl"), 160) || mayor(c.v("apob"), 130);
    return {
      id: "nut-colesterol",
      metas: ["corazon", "longevidad"],
      titulo: "Baja tu colesterol LDL con lo que comes",
      veredicto: "recomendado",
      motivo: "Tus grasas en sangre están por arriba de lo óptimo. La alimentación puede bajar el LDL entre 10 y 30%.",
      datos: ["ldl", "apob", "colesterol_total"].filter((k) => c.v(k) !== undefined).map(c.dato),
      acciones: [
        "Reduce grasas saturadas: embutidos, carnes grasas, mantequilla, manteca, crema y frituras.",
        `Usa ${unir(["aceite de oliva", "aguacate", c.come("nueces") && "nueces", "semillas"])} en su lugar.`,
        "Come fibra soluble diario: avena, frijoles, lentejas, garbanzos, manzana (meta: 10 a 25 g).",
        accionOmega3(c),
      ],
      evidencia: EV_LIPIDOS,
      prioridad: grave ? 90 : 70,
    };
  },
  (c) => {
    if (!mayor(c.v("trigliceridos"), 150)) return null;
    return {
      id: "nut-trigliceridos",
      metas: ["corazon"],
      titulo: "Baja tus triglicéridos: menos azúcar, harinas y alcohol",
      veredicto: "recomendado",
      motivo: "Los triglicéridos suben sobre todo con azúcares, harinas refinadas y alcohol, y bajan rápido al reducirlos.",
      datos: [c.dato("trigliceridos")],
      acciones: [
        "Elimina refrescos y jugos; cambia por agua natural o de sabor sin azúcar.",
        "Reduce pan blanco, pan dulce, tortillas de harina y arroz blanco; prefiere integrales.",
        "Reduce el alcohol: es de lo que más sube los triglicéridos.",
        ...(c.come("pescado") ? ["Come pescado graso (salmón, sardina, atún) 2 veces por semana."] : []),
      ],
      evidencia: {
        nivel: "A",
        resumen: "Reducir azúcares añadidos, carbohidratos refinados y alcohol, y bajar de peso, disminuye los triglicéridos entre 20 y 50%.",
        fuentes: ["AHA Scientific Statement: Triglycerides and Cardiovascular Disease, 2011"],
      },
      prioridad: mayor(c.v("trigliceridos"), 200) ? 85 : 65,
    };
  },
  (c) => {
    const diabetes = mayor(c.v("glucosa"), 126) || mayor(c.v("hba1c"), 6.5) || c.tiene("diabetes");
    const alto = diabetes || mayor(c.v("glucosa"), 100) || mayor(c.v("hba1c"), 5.7) || c.tiene("prediabetes");
    if (!alto) return null;
    return {
      id: "nut-glucosa",
      metas: ["azucar", "peso"],
      titulo: "Cuida tu azúcar: cambia el tipo de carbohidratos",
      veredicto: "recomendado",
      motivo: diabetes
        ? "Tu azúcar está en rango de diabetes (o ya tienes el diagnóstico). La alimentación es parte central del tratamiento: mejora el control y reduce la dosis de medicamentos que necesitas, siempre junto con tu médico."
        : mayor(c.v("glucosa"), 100) || mayor(c.v("hba1c"), 5.7)
          ? "Tu azúcar está en rango de prediabetes. Es reversible: cambios en alimentación y peso reducen a la mitad el riesgo de llegar a diabetes."
          : "Tienes diagnóstico de prediabetes y tus valores recientes ya están en rango. Mantener estos cambios evita que vuelva a subir.",
      datos: ["glucosa", "hba1c", "insulina"].filter((k) => c.v(k) !== undefined).map(c.dato),
      acciones: [
        "En cada comida, come primero verduras y proteína, y al final los carbohidratos.",
        "Cambia harinas refinadas por integrales, leguminosas y verduras.",
        "Evita bebidas azucaradas, incluidos jugos naturales.",
        c.imc >= 25 ? "Bajar entre 5 y 7% de tu peso tiene un efecto enorme en el azúcar." : "Mantén tu peso actual.",
      ],
      evidencia: {
        nivel: "A",
        resumen: "En el Diabetes Prevention Program, dieta y ejercicio redujeron 58% el riesgo de pasar de prediabetes a diabetes.",
        fuentes: ["Diabetes Prevention Program, NEJM 2002", "ADA Standards of Care in Diabetes"],
      },
      prioridad: mayor(c.v("glucosa"), 126) || mayor(c.v("hba1c"), 6.5) ? 95 : 80,
    };
  },
  (c) => {
    if (c.imc < 25) return null;
    return {
      id: "nut-peso",
      metas: ["peso"],
      titulo: "Baja de peso de forma gradual",
      veredicto: "recomendado",
      motivo: `Tu índice de masa corporal es ${formatoNumero(c.imc)}. Perder entre 5 y 10% de tu peso mejora azúcar, colesterol, presión e hígado.`,
      datos: [`IMC: ${formatoNumero(c.imc)} (${c.perfil.pesoKg} kg, ${c.perfil.estaturaCm} cm)`],
      acciones: [
        "Busca un déficit moderado: unas 500 kcal menos al día (medio kilo por semana).",
        "Llena medio plato de verduras en comida y cena.",
        "Incluye proteína en cada comida para cuidar tu músculo mientras bajas.",
      ],
      evidencia: {
        nivel: "A",
        resumen: "Una pérdida de 5 a 10% del peso mejora de forma comprobada los factores de riesgo cardiometabólico.",
        fuentes: ["Guía AHA/ACC/TOS 2013 de manejo del sobrepeso y la obesidad"],
      },
      prioridad: c.imc >= 30 ? 75 : 55,
    };
  },
  (c) => {
    const lim = c.sexo === "F" ? 6 : 7;
    if (!mayor(c.v("acido_urico"), lim + 0.01)) return null;
    return {
      id: "nut-acido-urico",
      metas: ["piel"],
      titulo: "Baja tu ácido úrico",
      veredicto: "recomendado",
      motivo: "Tu ácido úrico está alto; puede formar cristales en articulaciones (gota) y riñones.",
      datos: [c.dato("acido_urico")],
      acciones: [
        "Reduce el alcohol, sobre todo la cerveza.",
        "Evita refrescos y bebidas con fructosa.",
        "Limita vísceras, mariscos y carnes rojas.",
        "Toma suficiente agua.",
      ],
      evidencia: {
        nivel: "B",
        resumen: "Alcohol, fructosa y alimentos ricos en purinas elevan el ácido úrico y el riesgo de gota.",
        fuentes: ["Guía ACR 2020 para el manejo de la gota"],
      },
      prioridad: 50,
    };
  },
  (c) => {
    const exceso = mayor(c.v("saturacion_transferrina"), 45.01) || mayor(c.v("ferritina"), c.sexo === "F" ? 200.01 : 300.01);
    if (!exceso) return null;
    return {
      id: "nut-hierro-alto",
      titulo: "Evita sumar más hierro",
      veredicto: "recomendado",
      motivo: "Tus indicadores de hierro están altos. Conviene no sumar hierro extra y platicar con tu médico para descartar acumulación (hemocromatosis).",
      datos: ["hierro", "ferritina", "saturacion_transferrina"].filter((k) => c.v(k) !== undefined).map(c.dato),
      acciones: [
        "No tomes suplementos ni multivitamínicos con hierro.",
        "No tomes vitamina C en suplemento junto con las comidas (aumenta la absorción de hierro).",
        "Modera el alcohol, que daña más al hígado cuando hay hierro alto.",
        "Pide a tu médico una valoración de hierro.",
      ],
      evidencia: {
        nivel: "B",
        resumen: "Una saturación de transferrina mayor a 45% es el umbral recomendado para investigar sobrecarga de hierro.",
        fuentes: ["Guía ACG 2019 de hemocromatosis hereditaria"],
      },
      prioridad: 60,
    };
  },
  (c) => {
    const bajo = menor(c.v("ferritina"), 30) || (menor(c.v("hierro"), 60) && menor(c.v("saturacion_transferrina"), 20));
    if (!bajo) return null;
    return {
      id: "nut-hierro-bajo",
      metas: ["energia"],
      titulo: "Sube tus reservas de hierro",
      veredicto: "recomendado",
      motivo: "Tus reservas de hierro están bajas. Además de la alimentación, conviene que tu médico busque la causa.",
      datos: ["ferritina", "hierro", "hemoglobina"].filter((k) => c.v(k) !== undefined).map(c.dato),
      acciones: [
        c.come("carne")
          ? "Come fuentes de hierro: carne roja magra, hígado, frijoles, lentejas, espinaca."
          : "Come fuentes de hierro vegetal todos los días: frijoles, lentejas, garbanzos, espinaca, semillas de calabaza.",
        "Acompáñalas con vitamina C (limón, naranja, guayaba) para absorberlo mejor.",
        "Evita café o té justo con las comidas.",
      ],
      evidencia: {
        nivel: "A",
        resumen: "Una ferritina menor a 30 ng/mL indica deficiencia de hierro en adultos.",
        fuentes: ["OMS 2020: uso de la ferritina para evaluar el estado de hierro"],
      },
      prioridad: menor(c.v("ferritina"), 15) ? 75 : 55,
    };
  },
  (c) => {
    if (!menor(c.v("tfge"), 60) && !c.tiene("renal")) return null;
    return {
      id: "nut-rinon",
      metas: ["longevidad"],
      titulo: "Cuida tus riñones con la alimentación",
      veredicto: "recomendado",
      motivo: "Tus riñones filtran menos de lo normal. Algunos cambios les quitan carga; ajústalos con tu médico o nutriólogo.",
      datos: [c.dato("tfge")],
      acciones: [
        "Reduce la sal: comida procesada, embutidos, sopas instantáneas.",
        "No excedas la proteína (evita dietas hiperproteicas y proteína en polvo sin supervisión).",
        "Evita antiinflamatorios como ibuprofeno o naproxeno sin indicación médica.",
      ],
      evidencia: {
        nivel: "A",
        resumen: "En enfermedad renal crónica se recomienda limitar sodio y evitar exceso de proteína.",
        fuentes: ["KDIGO 2024 Clinical Practice Guideline for CKD"],
      },
      prioridad: 85,
    };
  },
  (c) => {
    const fv = c.h("frutas_verduras");
    if (!fv || fv === "5+") return null;
    return {
      id: "nut-frutas-verduras",
      metas: ["longevidad", "corazon"],
      titulo: "Llega a 5 porciones de frutas y verduras al día",
      veredicto: "recomendado",
      motivo: "Comer más frutas y verduras es de los cambios con más respaldo para vivir más y mejor.",
      datos: ["Hoy comes: " + ({ "0-1": "0 a 1", "2-3": "2 a 3", "4": "4" }[fv] ?? fv) + " porciones al día"],
      acciones: ["Agrega una fruta en el desayuno.", "Medio plato de verduras en comida y cena.", "Ten fruta o verdura picada como colación."],
      evidencia: {
        nivel: "A",
        resumen: "Consumir unas 5 porciones diarias se asocia con menor mortalidad y enfermedad cardiovascular.",
        fuentes: ["Aune et al., meta-análisis, Int J Epidemiol 2017", "OMS: alimentación sana"],
      },
      prioridad: fv === "0-1" ? 50 : 35,
    };
  },
  (c) => {
    const u = c.h("ultraprocesados");
    const b = c.h("bebidas_azucaradas");
    if (!(u === "diario" || u === "varias" || b === "1" || b === "2+")) return null;
    return {
      id: "nut-ultraprocesados",
      metas: ["peso", "azucar"],
      titulo: "Reduce ultraprocesados y bebidas azucaradas",
      veredicto: "recomendado",
      motivo: "Aportan azúcar, harinas y grasas de mala calidad que suben peso, glucosa y triglicéridos.",
      datos: [
        u ? `Ultraprocesados: ${{ diario: "todos los días", varias: "varias veces por semana", "1-2": "1 o 2 veces por semana", casi_nunca: "casi nunca" }[u]}` : "",
        b ? `Bebidas azucaradas: ${{ "2+": "2 o más al día", "1": "1 al día", ocasional: "de vez en cuando", "0": "ninguna" }[b]}` : "",
      ].filter(Boolean),
      acciones: ["Cambia refresco por agua natural o mineral.", `Ten a la mano colaciones simples: ${unir(["fruta", c.come("nueces") && "nueces", c.come("lacteos") && (c.sinLactosa ? "yogur natural deslactosado" : "yogur natural"), !c.come("lacteos") && "jícama o pepino con limón"])}.`],
      evidencia: {
        nivel: "B",
        resumen: "Un mayor consumo de ultraprocesados se asocia con más obesidad, diabetes tipo 2 y mortalidad.",
        fuentes: ["Lane et al., umbrella review, BMJ 2024"],
      },
      prioridad: 40,
    };
  },
  (c) => {
    const a = c.h("alcohol");
    const excesivo = a === "15+" || (a === "8-14" && (c.sexo === "F" || mayor(c.v("trigliceridos"), 150) || mayor(c.v("ggt"), 60)));
    if (!excesivo) return null;
    return {
      id: "nut-alcohol",
      metas: ["peso", "corazon", "sueno"],
      titulo: "Reduce el alcohol",
      veredicto: "recomendado",
      motivo: "Tu consumo de alcohol está por arriba de lo recomendado y puede estar afectando tus resultados.",
      datos: [`Alcohol: ${a === "15+" ? "15 o más" : "8 a 14"} bebidas por semana`, ...["trigliceridos", "ggt"].filter((k) => c.v(k) !== undefined).map(c.dato)],
      acciones: ["Ten al menos 3 días sin alcohol a la semana.", "Alterna cada bebida con un vaso de agua.", "Meta: menos de 7 bebidas por semana."],
      evidencia: {
        nivel: "A",
        resumen: "No hay un nivel de alcohol sin riesgo; reducirlo baja triglicéridos, presión y enzimas del hígado.",
        fuentes: ["OMS 2023: no hay nivel seguro de consumo de alcohol", "Guías Dietéticas para Estadounidenses 2020-2025"],
      },
      prioridad: a === "15+" ? 70 : 50,
    };
  },
];

// ---------------------------------------------------------------- Ejercicio

const EV_OMS: Evidencia = {
  nivel: "A",
  resumen: "Hacer 150 a 300 minutos de actividad moderada y 2 días de fuerza a la semana reduce la mortalidad y las enfermedades crónicas.",
  fuentes: ["Directrices de la OMS sobre actividad física, 2020"],
};

const EJERCICIO: Regla[] = [
  (c) => {
    if (!c.tiene("cardiovascular") && !mayor(c.v("glucosa"), 126) && !mayor(c.v("hba1c"), 6.5)) return null;
    return {
      id: "ej-valoracion",
      titulo: "Antes de subir la intensidad, consulta a tu médico",
      veredicto: "precaucion",
      motivo: "Por tus antecedentes o resultados, es recomendable una valoración médica antes de hacer ejercicio intenso. Caminar sí es seguro para empezar.",
      datos: [c.tiene("cardiovascular") ? "Antecedente de enfermedad del corazón" : "", mayor(c.v("glucosa"), 126) ? c.dato("glucosa") : "", mayor(c.v("hba1c"), 6.5) ? c.dato("hba1c") : ""].filter(Boolean),
      evidencia: {
        nivel: "B",
        resumen: "Se recomienda valoración médica antes del ejercicio vigoroso en personas con enfermedad cardiovascular, metabólica o renal.",
        fuentes: ["ACSM: recomendaciones de valoración previa al ejercicio, 2015"],
      },
      prioridad: 100,
    };
  },
  (c) => {
    const m = c.h("minutos_semana");
    if (!m || m === "150-299" || m === "300+") return null;
    return {
      id: "ej-aerobico",
      metas: ["corazon", "peso", "energia", "longevidad"],
      titulo: "Llega a 150 minutos de actividad a la semana",
      veredicto: "recomendado",
      motivo: "Estás por debajo del mínimo recomendado. Es el cambio con más impacto en tu salud del corazón y tu azúcar.",
      datos: [`Hoy haces: ${{ "0": "casi nada", "<75": "menos de 75 min", "75-149": "75 a 149 min" }[m]} por semana`],
      acciones: [
        "Semana 1 y 2: camina rápido 20 minutos, 5 días.",
        "Semana 3 y 4: sube a 30 minutos, 5 días.",
        "Después: mantén 150 minutos o más; puedes cambiar a bici, natación o trote.",
      ],
      evidencia: EV_OMS,
      prioridad: m === "0" || m === "<75" ? 80 : 60,
    };
  },
  (c) => {
    const f = c.h("fuerza_dias");
    if (!f || f === "2+") return null;
    return {
      id: "ej-fuerza",
      metas: ["musculo", "longevidad", "azucar"],
      titulo: "Haz ejercicios de fuerza 2 días por semana",
      veredicto: "recomendado",
      motivo:
        c.edad >= 40
          ? "Después de los 40 se pierde músculo cada año. La fuerza lo protege, mejora el azúcar y cuida tus huesos."
          : "La fuerza mejora el control del azúcar, protege articulaciones y huesos, y previene la pérdida de músculo.",
      datos: [`Hoy haces fuerza: ${f === "0" ? "ningún día" : "1 día"} por semana`],
      acciones: [
        "2 días no consecutivos, 20 a 30 minutos.",
        "Trabaja piernas, espalda, pecho y abdomen.",
        "2 a 3 series de 8 a 12 repeticiones por ejercicio.",
      ],
      evidencia: EV_OMS,
      prioridad: 65,
    };
  },
  (c) => {
    if (!(mayor(c.v("glucosa"), 100) || mayor(c.v("hba1c"), 5.7))) return null;
    return {
      id: "ej-caminar-comidas",
      metas: ["azucar"],
      titulo: "Camina 10 a 15 minutos después de comer",
      veredicto: "recomendado",
      motivo: "Moverte después de comer ayuda a que tus músculos usen el azúcar y baja los picos de glucosa.",
      datos: ["glucosa", "hba1c"].filter((k) => c.v(k) !== undefined).map(c.dato),
      evidencia: {
        nivel: "B",
        resumen: "Caminar poco tiempo después de comer reduce la glucosa posterior a las comidas frente a estar sentado.",
        fuentes: ["Buffey et al., meta-análisis, Sports Medicine 2022"],
      },
      prioridad: 55,
    };
  },
  (c) => {
    const s = c.h("horas_sentado");
    if (s !== "8-10" && s !== "10+") return null;
    return {
      id: "ej-sedentarismo",
      metas: ["energia", "azucar"],
      titulo: "Interrumpe el tiempo sentado",
      veredicto: "recomendado",
      motivo: "Pasar muchas horas sentado tiene efectos negativos incluso si haces ejercicio.",
      datos: [`Horas sentado al día: ${s === "10+" ? "10 o más" : "8 a 10"}`],
      acciones: ["Levántate 2 a 3 minutos cada 30 a 60 minutos.", "Haz llamadas de pie o caminando."],
      evidencia: {
        nivel: "B",
        resumen: "Interrumpir el tiempo sentado con pausas activas mejora la glucosa y la presión.",
        fuentes: ["Directrices de la OMS sobre actividad física y hábitos sedentarios, 2020"],
      },
      prioridad: 35,
    };
  },
];

// ---------------------------------------------------------------- Descanso (sueño, estrés y ánimo)

const DESCANSO: Regla[] = [
  (c) => {
    if (c.h("animo") !== "bajo") return null;
    return {
      id: "desc-animo",
      metas: ["estres"],
      titulo: "Habla con un profesional sobre tu estado de ánimo",
      veredicto: "precaucion",
      motivo:
        "Nos dijiste que te has sentido triste o sin ganas la mayor parte del tiempo. Si dura dos semanas o más, vale mucho la pena hablarlo con un médico o psicólogo: tiene tratamiento y funciona.",
      datos: ["Ánimo bajo en las últimas 2 semanas"],
      acciones: [
        "Agenda una consulta con tu médico o un psicólogo.",
        "Si tienes pensamientos de hacerte daño, llama hoy a la Línea de la Vida: 800 911 2000 (gratis, 24 horas).",
      ],
      evidencia: {
        nivel: "A",
        resumen: "Detectar y tratar la depresión en adultos mejora los resultados de salud; la psicoterapia y el tratamiento médico son efectivos.",
        fuentes: ["USPSTF 2023: detección de depresión en adultos"],
      },
      prioridad: 100,
    };
  },
  (c) => {
    const horas = c.h("horas_sueno");
    const calidad = c.h("calidad_sueno");
    const problema = horas === "<5" || horas === "5-6" || calidad === "mala" || calidad === "regular";
    if (!problema && !c.quiere("sueno")) return null;
    return {
      id: "desc-sueno",
      metas: ["sueno", "energia"],
      titulo: problema ? "Mejora tu sueño con hábitos que sí funcionan" : "Mantén tu buen sueño",
      veredicto: "recomendado",
      motivo: problema
        ? "Dormir poco o mal afecta tu azúcar, tu apetito, tu ánimo y tu energía. Los cambios de hábitos son el primer tratamiento, antes que cualquier pastilla."
        : "Ya duermes bien. Estos hábitos te ayudan a mantenerlo.",
      datos: [
        horas ? `Horas de sueño: ${{ "<5": "menos de 5", "5-6": "5 a 6", "7-8": "7 a 8", "9+": "9 o más" }[horas]}` : "",
        calidad ? `Calidad: ${calidad}` : "",
      ].filter(Boolean),
      acciones: [
        "Acuéstate y levántate a la misma hora, también el fin de semana.",
        "Recibe luz natural en la mañana, 10 a 20 minutos.",
        "Nada de pantallas 1 hora antes de dormir; cuarto oscuro, fresco y en silencio.",
        "Nada de café después de las 2 de la tarde; el alcohol empeora la calidad del sueño.",
        "Si el insomnio dura más de 3 meses, pide terapia cognitivo-conductual para el insomnio: es el tratamiento de primera elección.",
      ],
      evidencia: {
        nivel: "A",
        resumen: "Las guías recomiendan la terapia cognitivo-conductual y los hábitos de sueño como primer tratamiento del insomnio, antes que los medicamentos.",
        fuentes: ["American College of Physicians, Ann Intern Med 2016", "AASM: tratamientos conductuales del insomnio, J Clin Sleep Med 2021"],
      },
      prioridad: horas === "<5" || calidad === "mala" ? 70 : 45,
    };
  },
  (c) => {
    const e = c.h("estres");
    const alto = e === "mucho" || e === "bastante";
    if (!alto && !c.quiere("estres")) return null;
    return {
      id: "desc-estres",
      metas: ["estres", "sueno", "energia"],
      titulo: "Baja tu nivel de estrés",
      veredicto: "recomendado",
      motivo: alto
        ? "El estrés sostenido sube la presión, empeora el sueño y hace más difícil comer bien. Hay técnicas simples con buena evidencia."
        : "Estas técnicas te ayudan a manejar mejor el estrés del día a día.",
      datos: e ? [`Estrés en el último mes: ${e}`] : [],
      acciones: [
        "Haz actividad física: es de lo más efectivo contra el estrés.",
        "Respira lento 5 minutos al día (inhala 4 segundos, exhala 6).",
        "Prueba meditación de atención plena (mindfulness) 10 minutos al día; hay apps gratuitas.",
        "Mantén contacto con personas cercanas; la conexión social protege tu salud.",
      ],
      evidencia: {
        nivel: "B",
        resumen: "Los programas de meditación de atención plena reducen de forma moderada la ansiedad, la depresión y el estrés percibido.",
        fuentes: ["Goyal et al., meta-análisis, JAMA Intern Med 2014"],
      },
      prioridad: alto ? 55 : 35,
    };
  },
];

// ---------------------------------------------------------------- Suplementos

export type Suplemento = { id: string; nombre: string; paraQue: string; metas?: string[]; evaluar: (c: Contexto) => Omit<Recomendacion, "modulo" | "id" | "titulo"> };

const sinDato = (c: Contexto, clave: string, prioridad = 5): Omit<Recomendacion, "modulo" | "id" | "titulo"> => ({
  veredicto: "faltan_datos",
  motivo: `Para saber si te conviene necesitamos tu ${BIOMARCADOR_POR_CLAVE[clave].nombre.toLowerCase()}. Agrégala en Resultados.`,
  datos: [],
  evidencia: { nivel: "A", resumen: "Suplementar sin conocer tu nivel puede ser innecesario o dañino.", fuentes: [] },
  prioridad,
});

export const SUPLEMENTOS: Suplemento[] = [
  {
    id: "vitamina-d",
    metas: ["longevidad", "energia"],
    nombre: "Vitamina D3",
    paraQue: "Huesos, músculos y sistema inmune.",
    evaluar: (c) => {
      const x = c.v("vitamina_d");
      if (x === undefined) return sinDato(c, "vitamina_d", 20);
      const ev: Evidencia = {
        nivel: "A",
        resumen: "Suplementar corrige la deficiencia de vitamina D; en personas con niveles adecuados no ha mostrado beneficios extra.",
        fuentes: ["Endocrine Society 2011 y 2024", "Ensayo VITAL, NEJM 2019"],
      };
      if (x < 30)
        return {
          veredicto: "recomendado",
          motivo: `Tu vitamina D está ${x < 20 ? "en deficiencia" : "insuficiente"}. Suplementar la lleva a rango adecuado. Tu médico te indicará la dosis; vuelve a medirla en 3 meses.`,
          datos: [c.dato("vitamina_d")],
          evidencia: ev,
          prioridad: x < 20 ? 80 : 60,
        };
      if (x > 100)
        return { veredicto: "no_recomendado", motivo: "Tu vitamina D ya está alta; tomar más puede elevar el calcio en sangre.", datos: [c.dato("vitamina_d")], evidencia: ev, prioridad: 70 };
      return { veredicto: "no_necesario", motivo: "Tu vitamina D ya está en rango adecuado.", datos: [c.dato("vitamina_d")], evidencia: ev, prioridad: 10 };
    },
  },
  {
    id: "omega-3",
    metas: ["corazon"],
    nombre: "Omega-3 (EPA/DHA)",
    paraQue: "Triglicéridos y salud del corazón.",
    evaluar: (c) => {
      const tg = c.v("trigliceridos");
      if (tg === undefined) return sinDato(c, "trigliceridos");
      const ev: Evidencia = {
        nivel: "A",
        resumen: "Dosis de 2 a 4 g al día de EPA/DHA bajan los triglicéridos entre 20 y 30%. En dosis altas puede aumentar el riesgo de fibrilación auricular.",
        fuentes: ["AHA Science Advisory: omega-3 y triglicéridos, 2019", "REDUCE-IT, NEJM 2019"],
      };
      if (tg < 150) {
        const come = c.h("pescado") === "2+";
        return {
          veredicto: "no_necesario",
          motivo: !c.come("pescado")
            ? "Tus triglicéridos están bien. Como no comes pescado, incluye linaza molida o chía; si tu médico te indica omega-3, existe en versión de algas."
            : come
              ? "Tus triglicéridos están bien y ya comes pescado seguido."
              : "Tus triglicéridos están bien. Mejor come pescado graso 2 veces por semana.",
          datos: [c.dato("trigliceridos")],
          evidencia: ev,
          prioridad: 10,
        };
      }
      if (c.toma("anticoagulantes"))
        return {
          veredicto: "precaucion",
          motivo: "Podría ayudar con tus triglicéridos, pero tomas anticoagulantes: el omega-3 en dosis altas puede aumentar el riesgo de sangrado. Consúltalo con tu médico.",
          datos: [c.dato("trigliceridos"), "Tomas anticoagulantes"],
          evidencia: ev,
          prioridad: 60,
        };
      return {
        veredicto: "recomendado",
        motivo: `Tus triglicéridos están altos. Junto con cambios en la alimentación, el omega-3 ayuda a bajarlos.${c.come("pescado") ? "" : " Como no comes pescado, elige omega-3 de algas."}`,
        datos: [c.dato("trigliceridos")],
        evidencia: ev,
        prioridad: tg >= 200 ? 70 : 55,
      };
    },
  },
  {
    id: "psyllium",
    metas: ["corazon", "azucar"],
    nombre: "Fibra soluble (psyllium)",
    paraQue: "Colesterol LDL, azúcar y digestión.",
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "A",
        resumen: "Unos 10 g al día de psyllium bajan el LDL alrededor de 7% y mejoran la glucosa en ayunas.",
        fuentes: ["Jovanovski et al., meta-análisis, Am J Clin Nutr 2018", "FDA: declaración de salud de fibra soluble y riesgo cardiovascular"],
      };
      const ldl = c.v("ldl");
      const glu = c.v("glucosa");
      if (ldl === undefined && glu === undefined) return sinDato(c, "ldl");
      if (mayor(ldl, 130) || mayor(glu, 100))
        return {
          veredicto: "recomendado",
          motivo: "Te ayuda a bajar el LDL y a controlar el azúcar. Empieza con dosis bajas y mucha agua para evitar inflamación.",
          datos: ["ldl", "glucosa"].filter((k) => c.v(k) !== undefined).map(c.dato),
          evidencia: ev,
          prioridad: 55,
        };
      return { veredicto: "no_necesario", motivo: "Tu colesterol y azúcar están bien; obtén fibra de la comida (leguminosas, avena, verduras).", datos: [], evidencia: ev, prioridad: 10 };
    },
  },
  {
    id: "magnesio",
    metas: ["energia"],
    nombre: "Magnesio",
    paraQue: "Músculos, sueño y control del azúcar.",
    evaluar: (c) => {
      const mg = c.v("magnesio");
      const ev: Evidencia = {
        nivel: "B",
        resumen: "Suplementar corrige la deficiencia. En riñones que filtran poco se acumula y puede ser peligroso.",
        fuentes: ["NIH Office of Dietary Supplements: Magnesium"],
      };
      if (menor(c.v("tfge"), 30) || c.tiene("renal"))
        return { veredicto: "no_recomendado", motivo: "Tus riñones filtran poco y el magnesio podría acumularse. No lo tomes sin indicación médica.", datos: [c.dato("tfge")], evidencia: ev, prioridad: 75 };
      if (mg === undefined) return sinDato(c, "magnesio");
      if (mg < 1.7) return { veredicto: "recomendado", motivo: "Tu magnesio está bajo; suplementarlo puede quitar calambres y cansancio.", datos: [c.dato("magnesio")], evidencia: ev, prioridad: 55 };
      if (mg > 2.6) return { veredicto: "no_recomendado", motivo: "Tu magnesio ya está alto.", datos: [c.dato("magnesio")], evidencia: ev, prioridad: 60 };
      return { veredicto: "no_necesario", motivo: "Tu magnesio está en rango normal.", datos: [c.dato("magnesio")], evidencia: ev, prioridad: 10 };
    },
  },
  {
    id: "hierro",
    metas: ["energia"],
    nombre: "Hierro",
    paraQue: "Anemia y reservas de hierro bajas.",
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "A",
        resumen: "El hierro corrige la deficiencia, pero en exceso se acumula en hígado, corazón y páncreas.",
        fuentes: ["OMS 2020 (ferritina)", "Guía ACG 2019 (hemocromatosis)"],
      };
      const fer = c.v("ferritina");
      const sat = c.v("saturacion_transferrina");
      const fe = c.v("hierro");
      if (fer === undefined && sat === undefined && fe === undefined) return sinDato(c, "ferritina");
      if (mayor(sat, 45.01) || mayor(fer, c.sexo === "F" ? 200.01 : 300.01) || mayor(fe, 170.01))
        return {
          veredicto: "no_recomendado",
          motivo: "Tu hierro ya está alto. Tomar más podría acumularlo en tus órganos. Revisa también que tu multivitamínico no tenga hierro.",
          datos: ["hierro", "ferritina", "saturacion_transferrina"].filter((k) => c.v(k) !== undefined).map(c.dato),
          evidencia: ev,
          prioridad: 85,
        };
      // Mismo criterio que la recomendación de nutrición ("nut-hierro-bajo"), para no contradecirla.
      if (menor(fer, 30) || (menor(fe, 60) && menor(sat, 20)))
        return {
          veredicto: "recomendado",
          motivo: "Tus reservas de hierro están bajas. Suplementar ayuda, pero tu médico debe buscar la causa (sangrados, alimentación, absorción).",
          datos: ["ferritina", "hierro", "saturacion_transferrina", "hemoglobina"].filter((k) => c.v(k) !== undefined).map(c.dato),
          evidencia: ev,
          prioridad: 70,
        };
      return {
        veredicto: "no_necesario",
        motivo: "Tus niveles de hierro son normales. Suplementar sin necesidad no da beneficios y puede causar daño.",
        datos: ["hierro", "ferritina"].filter((k) => c.v(k) !== undefined).map(c.dato),
        evidencia: ev,
        prioridad: 15,
      };
    },
  },
  {
    id: "vitamina-b12",
    metas: ["energia"],
    nombre: "Vitamina B12",
    paraQue: "Energía, nervios y formación de glóbulos rojos.",
    evaluar: (c) => {
      const b12 = c.v("vitamina_b12");
      const ev: Evidencia = {
        nivel: "A",
        resumen: "Suplementar corrige la deficiencia. La metformina reduce la absorción de B12 con el tiempo.",
        fuentes: ["NIH Office of Dietary Supplements: Vitamin B12", "ADA Standards of Care (metformina y B12)"],
      };
      if (c.vegano)
        return {
          veredicto: "recomendado",
          motivo:
            b12 !== undefined && b12 >= 300
              ? "Tu B12 está bien, pero al no comer nada de origen animal necesitas tomarla siempre: si ya la tomas, sigue."
              : "Al no comer nada de origen animal necesitas B12 en suplemento: es la única vitamina que no se obtiene de las plantas.",
          datos: ["Alimentación vegana", ...(b12 !== undefined ? [c.dato("vitamina_b12")] : [])],
          evidencia: ev,
          prioridad: 75,
        };
      if (b12 === undefined) {
        if (c.vegetariano)
          return { veredicto: "faltan_datos", motivo: "Siendo vegetariano conviene medir tu B12 una vez al año: comes pocas fuentes de ella.", datos: ["Alimentación vegetariana"], evidencia: ev, prioridad: 40 };
        if (c.toma("antidiabeticos"))
          return { veredicto: "faltan_datos", motivo: "Si tomas metformina, conviene medir tu B12 una vez al año.", datos: ["Tomas medicamentos para el azúcar"], evidencia: ev, prioridad: 40 };
        return sinDato(c, "vitamina_b12");
      }
      if (b12 < 300)
        return { veredicto: "recomendado", motivo: `Tu B12 está ${b12 < 200 ? "en deficiencia" : "en límite bajo"}; suplementar la corrige.`, datos: [c.dato("vitamina_b12")], evidencia: ev, prioridad: b12 < 200 ? 70 : 45 };
      return { veredicto: "no_necesario", motivo: "Tu vitamina B12 está en rango normal.", datos: [c.dato("vitamina_b12")], evidencia: ev, prioridad: 10 };
    },
  },
  {
    id: "creatina",
    metas: ["musculo", "longevidad"],
    nombre: "Creatina monohidratada",
    paraQue: "Fuerza y masa muscular, sobre todo con entrenamiento.",
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "A",
        resumen: "Junto con ejercicio de fuerza aumenta masa y fuerza muscular, también en adultos mayores. Eleva un poco la creatinina en los análisis sin dañar al riñón sano.",
        fuentes: ["Posición de la International Society of Sports Nutrition, 2017", "Chilibeck et al., meta-análisis en adultos mayores, Open Access J Sports Med 2017"],
      };
      if (menor(c.v("tfge"), 60) || c.tiene("renal"))
        return { veredicto: "no_recomendado", motivo: "Tus riñones filtran menos de lo normal; no se recomienda sin supervisión médica.", datos: [c.dato("tfge")], evidencia: ev, prioridad: 60 };
      if (c.tiene("embarazo")) return { veredicto: "no_recomendado", motivo: "No hay estudios suficientes en embarazo o lactancia.", datos: [], evidencia: ev, prioridad: 50 };
      if (c.h("fuerza_dias") === "2+" || c.edad >= 50 || c.quiere("musculo"))
        return {
          veredicto: "recomendado",
          motivo: c.quiere("musculo") && c.h("fuerza_dias") !== "2+"
            ? "Ayuda a ganar músculo, pero solo funciona si la combinas con ejercicio de fuerza al menos 2 días por semana."
            : c.edad >= 50
              ? "A tu edad ayuda a conservar músculo, sobre todo si haces ejercicio de fuerza."
              : "Haces fuerza con regularidad; la creatina potencia tus resultados.",
          datos: [c.h("fuerza_dias") === "2+" ? "Haces fuerza 2 o más días por semana" : c.quiere("musculo") ? "Tu meta: ganar músculo" : `Edad: ${c.edad} años`],
          evidencia: ev,
          prioridad: 30,
        };
      return { veredicto: "no_necesario", motivo: "Su beneficio aparece cuando se combina con ejercicio de fuerza. Empieza por el ejercicio.", datos: [], evidencia: ev, prioridad: 10 };
    },
  },
  {
    id: "berberina",
    metas: ["azucar", "peso"],
    nombre: "Berberina",
    paraQue: "Azúcar y colesterol.",
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "B",
        resumen: "Estudios clínicos, en su mayoría pequeños, muestran que baja glucosa y lípidos. Interactúa con muchos medicamentos.",
        fuentes: ["Liang et al., meta-análisis, Endocrine Journal 2019"],
      };
      if (c.tiene("embarazo")) return { veredicto: "no_recomendado", motivo: "No es segura en embarazo ni lactancia.", datos: [], evidencia: ev, prioridad: 60 };
      const alto = mayor(c.v("glucosa"), 100) || mayor(c.v("hba1c"), 5.7) || mayor(c.v("ldl"), 130);
      if (!alto) return { veredicto: "no_necesario", motivo: "Tu azúcar y colesterol están en rango; no hay motivo para tomarla.", datos: [], evidencia: ev, prioridad: 5 };
      return {
        veredicto: "precaucion",
        motivo: c.toma("antidiabeticos") || c.toma("anticoagulantes") || c.toma("antidepresivos")
          ? "Podría ayudar con tu azúcar o colesterol, pero interactúa con medicamentos que tomas. Solo con supervisión médica."
          : "Podría ayudar con tu azúcar o colesterol, pero la evidencia es moderada e interactúa con varios medicamentos. Consúltalo antes.",
        datos: ["glucosa", "hba1c", "ldl"].filter((k) => c.v(k) !== undefined).map(c.dato),
        evidencia: ev,
        prioridad: 35,
      };
    },
  },
  {
    id: "melatonina",
    metas: ["sueno"],
    nombre: "Melatonina",
    paraQue: "Conciliar el sueño.",
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "B",
        resumen: "Reduce un poco el tiempo para quedarse dormido y ayuda con el jet lag. Funciona mejor en dosis bajas (0.5 a 3 mg).",
        fuentes: ["Ferracioli-Oda et al., meta-análisis, PLoS One 2013"],
      };
      const mala = c.h("calidad_sueno") === "mala" || c.h("horas_sueno") === "<5";
      if (!mala) return { veredicto: "no_necesario", motivo: "No reportas problemas importantes de sueño.", datos: [], evidencia: ev, prioridad: 5 };
      if (c.toma("anticoagulantes") || c.toma("antidepresivos"))
        return { veredicto: "precaucion", motivo: "Podría ayudarte a dormir, pero interactúa con medicamentos que tomas. Consúltalo con tu médico.", datos: ["Sueño de mala calidad"], evidencia: ev, prioridad: 30 };
      return {
        veredicto: "recomendado",
        motivo: "Reportas mal sueño. En dosis baja y por temporadas puede ayudarte; primero cuida horarios, luz y pantallas en la noche.",
        datos: ["Sueño de mala calidad o menos de 5 horas"],
        evidencia: ev,
        prioridad: 30,
      };
    },
  },
  {
    id: "proteina",
    nombre: "Proteína en polvo (suero de leche o vegetal)",
    paraQue: "Llegar a tu meta diaria de proteína para ganar o conservar músculo.",
    metas: ["musculo", "longevidad"],
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "A",
        resumen: "Junto con ejercicio de fuerza, completar la proteína diaria aumenta la masa y fuerza muscular. No hace falta si la comida ya cubre tu meta.",
        fuentes: ["Morton et al., meta-análisis, Br J Sports Med 2018"],
      };
      if (menor(c.v("tfge"), 60) || c.tiene("renal"))
        return { veredicto: "no_recomendado", motivo: "Tus riñones filtran menos de lo normal; no aumentes la proteína sin supervisión médica.", datos: [c.dato("tfge")], evidencia: ev, prioridad: 60 };
      if (c.quiere("musculo") || c.h("fuerza_dias") === "2+" || c.edad >= 65)
        return {
          veredicto: "recomendado",
          motivo: `Es una forma práctica de completar tu proteína del día si no la alcanzas con la comida. No sustituye comidas reales.${
            c.come("lacteos") ? "" : ` Elige una proteína vegetal (${unir(["chícharo", "arroz", c.come("soya") && "soya"], "o")}), no de suero de leche.`
          }`,
          datos: [c.quiere("musculo") ? "Tu meta: ganar músculo" : c.h("fuerza_dias") === "2+" ? "Haces fuerza 2 o más días por semana" : `Edad: ${c.edad} años`],
          evidencia: ev,
          prioridad: 30,
        };
      return { veredicto: "no_necesario", motivo: "Con una alimentación normal cubres tu proteína; el polvo no te aporta algo extra.", datos: [], evidencia: ev, prioridad: 5 };
    },
  },
  {
    id: "esteroles",
    nombre: "Esteroles vegetales",
    paraQue: "Bajar el colesterol LDL.",
    metas: ["corazon"],
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "A",
        resumen: "Consumir 2 g al día de esteroles o estanoles vegetales con las comidas baja el LDL entre 8 y 10%.",
        fuentes: ["Gylling et al., consenso de la European Atherosclerosis Society, Atherosclerosis 2014"],
      };
      if (c.v("ldl") === undefined && c.v("apob") === undefined) return sinDato(c, "ldl");
      if (mayor(c.v("ldl"), 130) || mayor(c.v("apob"), 90))
        return {
          veredicto: "recomendado",
          motivo: "Te ayudan a bajar el LDL junto con los cambios en tu alimentación. Tómalos con la comida principal (2 g al día).",
          datos: ["ldl", "apob"].filter((k) => c.v(k) !== undefined).map(c.dato),
          evidencia: ev,
          prioridad: 45,
        };
      return { veredicto: "no_necesario", motivo: "Tu LDL ya está en buen rango.", datos: [c.dato("ldl")], evidencia: ev, prioridad: 5 };
    },
  },
  {
    id: "acido-folico",
    nombre: "Ácido fólico",
    paraQue: "Prevenir defectos del tubo neural en el bebé.",
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "A",
        resumen: "Tomar 400 a 800 µg al día desde al menos un mes antes del embarazo previene defectos del tubo neural.",
        fuentes: ["USPSTF 2023: ácido fólico para prevenir defectos del tubo neural"],
      };
      if (c.tiene("embarazo"))
        return {
          veredicto: "recomendado",
          motivo: "Si estás embarazada o buscas embarazo, es de los suplementos con más evidencia: 400 a 800 µg al día.",
          datos: ["Embarazo, lactancia o buscando embarazo"],
          evidencia: ev,
          prioridad: 90,
        };
      return {
        veredicto: "no_necesario",
        motivo: c.sexo === "F" && c.edad < 50 ? "Solo si buscas embarazo: empieza al menos un mes antes." : "No hay beneficio comprobado fuera del embarazo.",
        datos: [],
        evidencia: ev,
        prioridad: 5,
      };
    },
  },
  {
    id: "levadura-roja",
    nombre: "Levadura roja de arroz",
    paraQue: "Bajar el colesterol.",
    metas: ["corazon"],
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "B",
        resumen:
          "Contiene monacolina K, la misma molécula que el medicamento lovastatina: baja el LDL pero tiene los mismos riesgos que una estatina, y la cantidad varía mucho entre marcas.",
        fuentes: ["Li et al., meta-análisis, PLoS One 2014", "EFSA 2018: opinión de seguridad sobre las monacolinas"],
      };
      if (c.toma("estatinas"))
        return {
          veredicto: "no_recomendado",
          motivo: "Ya tomas un medicamento para el colesterol: la levadura roja contiene una estatina natural y duplicaría el efecto y los riesgos.",
          datos: ["Tomas estatinas"],
          evidencia: ev,
          prioridad: 85,
        };
      if (c.tiene("embarazo") || c.tiene("hepatica") || c.tiene("renal"))
        return { veredicto: "no_recomendado", motivo: "No es segura en embarazo ni con enfermedad del hígado o del riñón.", datos: [], evidencia: ev, prioridad: 70 };
      if (mayor(c.v("ldl"), 130))
        return {
          veredicto: "precaucion",
          motivo: "Puede bajar tu LDL, pero en la práctica es una estatina sin control de dosis. Mejor platica con tu médico si necesitas un medicamento.",
          datos: [c.dato("ldl")],
          evidencia: ev,
          prioridad: 35,
        };
      return { veredicto: "no_necesario", motivo: "Tu colesterol no requiere este tipo de tratamiento.", datos: [], evidencia: ev, prioridad: 5 };
    },
  },
  {
    id: "ashwagandha",
    nombre: "Ashwagandha",
    paraQue: "Estrés y sueño.",
    metas: ["estres", "sueno"],
    evaluar: (c) => {
      const ev: Evidencia = {
        nivel: "B",
        resumen:
          "Ensayos pequeños muestran que reduce el estrés percibido y mejora un poco el sueño. Hay reportes de daño al hígado y puede alterar la tiroides.",
        fuentes: ["Lopresti et al., ensayo clínico, Medicine 2019", "NIH LiverTox: Ashwagandha"],
      };
      if (c.tiene("embarazo") || c.tiene("hepatica"))
        return { veredicto: "no_recomendado", motivo: "No es segura en embarazo ni con enfermedad del hígado.", datos: [], evidencia: ev, prioridad: 70 };
      const estres = c.h("estres") === "mucho" || c.h("estres") === "bastante";
      if (!estres && !c.quiere("estres") && !c.quiere("sueno"))
        return { veredicto: "no_necesario", motivo: "No reportas estrés alto.", datos: [], evidencia: ev, prioridad: 5 };
      return {
        veredicto: "precaucion",
        motivo:
          c.tiene("tiroides") || c.toma("tiroideos") || c.toma("antidepresivos")
            ? "Podría ayudarte con el estrés, pero interactúa con tu tiroides o tus medicamentos. Solo con supervisión médica."
            : "Podría ayudarte con el estrés, pero la evidencia es de estudios pequeños y hay reportes de daño al hígado. Si la usas, que sea por periodos cortos y avisa a tu médico.",
        datos: estres ? [`Estrés: ${c.h("estres")}`] : [],
        evidencia: ev,
        prioridad: 30,
      };
    },
  },
];

// ---------------------------------------------------------------- Evaluación

const ORDEN_VEREDICTO: Record<Veredicto, number> = { recomendado: 0, precaucion: 1, no_recomendado: 2, faltan_datos: 3, no_necesario: 4 };

/** Goal the person marked that this item serves, if any (only for items worth acting on). */
export function metaCoincidente(metas: string[] | undefined, veredicto: Veredicto, c: Contexto): string | undefined {
  if (veredicto !== "recomendado" && veredicto !== "precaucion") return undefined;
  const id = metas?.find((m) => c.quiere(m));
  return id ? METAS.find((m) => m.id === id)?.texto : undefined;
}

/** Matching the person's goals moves an item up. */
function conMetas(r: Recomendacion, c: Contexto): Recomendacion {
  const meta = metaCoincidente(r.metas, r.veredicto, c);
  return meta ? { ...r, metaUsuario: meta, prioridad: r.prioridad + 15 } : r;
}

function aplicar(modulo: Modulo, reglas: Regla[], c: Contexto): Recomendacion[] {
  return reglas
    .map((r) => r(c))
    .filter((r): r is Omit<Recomendacion, "modulo"> => r !== null)
    .map((r) => conMetas({ ...r, modulo }, c))
    .sort((a, b) => b.prioridad - a.prioridad);
}

export function recomendacionesNutricion(c: Contexto) {
  return aplicar("nutricion", NUTRICION, c);
}

export function recomendacionesEjercicio(c: Contexto) {
  return aplicar("ejercicio", EJERCICIO, c);
}

export function recomendacionesDescanso(c: Contexto) {
  return aplicar("descanso", DESCANSO, c);
}

export function recomendacionesSuplementos(c: Contexto): Recomendacion[] {
  return SUPLEMENTOS.map((s) => conMetas({ ...s.evaluar(c), id: s.id, titulo: s.nombre, modulo: "suplementos", metas: s.metas }, c)).sort(
    (a, b) => ORDEN_VEREDICTO[a.veredicto] - ORDEN_VEREDICTO[b.veredicto] || b.prioridad - a.prioridad,
  );
}
