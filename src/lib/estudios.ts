import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { CLAVES_PHENOAGE, evaluarBiomarcador, valoresActuales } from "@/lib/calculos";
import type { Contexto } from "@/lib/motor";
import { PANEL_BASICO } from "@/lib/seguimiento";
import type { Datos } from "@/lib/tipos";

/**
 * Qué pedir en el laboratorio, con los nombres con los que se piden en México (un "paquete" agrupa varios análisis),
 * y dónde hacérselos. Los laboratorios se enlazan a su sitio oficial y a Google Maps: no copiamos sus datos.
 */

export type Paquete = { id: string; nombre: string; claves: string[]; nota?: string };

export const PAQUETES: Paquete[] = [
  { id: "biometria", nombre: "Biometría hemática completa", claves: ["hemoglobina", "leucocitos", "linfocitos_pct", "vcm", "rdw", "plaquetas"] },
  {
    id: "quimica",
    nombre: "Química sanguínea de 24 elementos",
    claves: ["glucosa", "creatinina", "bun", "acido_urico", "albumina", "fosfatasa_alcalina", "alt", "ast", "ggt", "bilirrubina_total", "calcio"],
    nota: "Pide que incluya pruebas de hígado (TGO, TGP, GGT y fosfatasa alcalina) y albúmina.",
  },
  { id: "lipidos", nombre: "Perfil de lípidos", claves: ["colesterol_total", "ldl", "hdl", "trigliceridos"] },
  { id: "hba1c", nombre: "Hemoglobina glucosilada (HbA1c)", claves: ["hba1c"] },
  { id: "pcr", nombre: "Proteína C reactiva ultrasensible", claves: ["pcr"], nota: "Que diga “ultrasensible” o “de alta sensibilidad”." },
  { id: "hierro", nombre: "Perfil de hierro con ferritina", claves: ["hierro", "ferritina", "saturacion_transferrina"] },
  { id: "vitamina_d", nombre: "Vitamina D (25-hidroxi)", claves: ["vitamina_d"] },
  { id: "insulina", nombre: "Insulina en ayunas", claves: ["insulina"] },
  { id: "apob", nombre: "Apolipoproteína B (ApoB)", claves: ["apob"] },
  { id: "tsh", nombre: "Perfil tiroideo (TSH)", claves: ["tsh"] },
  { id: "b12", nombre: "Vitamina B12", claves: ["vitamina_b12"] },
  { id: "magnesio", nombre: "Magnesio en sangre", claves: ["magnesio"] },
  { id: "testosterona", nombre: "Testosterona total", claves: ["testosterona"] },
];

export type EstadoEstudio = "falta" | "fuera" | "meta" | "actualizar";
export type EstudioPedir = { paquete: Paquete; estado: EstadoEstudio; motivo: string };

const ORDEN: Record<EstadoEstudio, number> = { falta: 0, fuera: 1, meta: 2, actualizar: 3 };

/** Análisis que vale la pena agregar según el perfil, con el porqué. */
function extras(c: Contexto): Record<string, string> {
  const out: Record<string, string> = {};
  const azucar = c.tiene("diabetes") || c.tiene("prediabetes") || c.quiere("azucar") || (c.v("glucosa") ?? 0) >= 100 || (c.v("hba1c") ?? 0) >= 5.7;
  if (azucar || c.quiere("peso") || c.imc >= 30) out.insulina = "Por tu azúcar o tu peso: muestra si hay resistencia a la insulina.";
  if (c.tiene("colesterol") || c.quiere("corazon") || (c.v("ldl") ?? 0) >= 130)
    out.apob = "Por tu colesterol: es el mejor indicador del riesgo del corazón.";
  if (c.tiene("tiroides") || c.toma("tiroideos") || c.quiere("energia")) out.tsh = "Por tu energía o tu tiroides.";
  if (c.vegetariano || c.toma("antidiabeticos"))
    out.vitamina_b12 = c.vegetariano ? "Por tu alimentación sin carne." : "La metformina puede bajar la B12.";
  if (c.sexo === "M" && (c.quiere("musculo") || c.quiere("energia")) && c.edad >= 30) out.testosterona = "Por tu meta de fuerza o energía.";
  return out;
}

export function estudiosParaTi(datos: Datos, c: Contexto): EstudioPedir[] {
  const valores = valoresActuales(datos.mediciones, c.perfil);
  const porMeta = extras(c);
  const objetivo = new Set([...PANEL_BASICO, ...Object.keys(porMeta)]);
  const fuera = new Set(
    Object.values(valores)
      .filter((v) => BIOMARCADOR_POR_CLAVE[v.clave] && evaluarBiomarcador(BIOMARCADOR_POR_CLAVE[v.clave], v.valor, c.sexo).estado !== "ok")
      .map((v) => v.clave),
  );
  const nombre = (k: string) => BIOMARCADOR_POR_CLAVE[k]?.nombre.split(" (")[0] ?? k;

  const out: EstudioPedir[] = [];
  for (const p of PAQUETES) {
    const pide = p.claves.filter((k) => objetivo.has(k));
    const fueraAqui = p.claves.filter((k) => fuera.has(k));
    if (!pide.length && !fueraAqui.length) continue;
    const faltan = pide.filter((k) => !valores[k]);
    const meta = Object.keys(porMeta).find((k) => p.claves.includes(k));
    if (faltan.length) {
      const paraEdad = faltan.some((k) => (CLAVES_PHENOAGE as readonly string[]).includes(k));
      out.push({
        paquete: p,
        estado: meta && !paraEdad ? "meta" : "falta",
        motivo:
          meta && !paraEdad
            ? porMeta[meta]
            : paraEdad
              ? "Lo necesitamos para calcular la edad de tu cuerpo."
              : `Aún no tienes ${faltan.map(nombre).join(", ")}.`,
      });
    } else if (fueraAqui.length) {
      out.push({ paquete: p, estado: "fuera", motivo: `${fueraAqui.map(nombre).join(", ")} salió fuera de rango: repítelo para ver si mejoró.` });
    } else {
      out.push({ paquete: p, estado: "actualizar", motivo: "Para mantener tus valores al día." });
    }
  }
  return out.sort((a, b) => ORDEN[a.estado] - ORDEN[b.estado]);
}

/** Texto para copiar o mandar por WhatsApp al laboratorio. */
export function textoParaLaboratorio(lista: EstudioPedir[]): string {
  return [
    "Hola, quiero cotizar estos estudios:",
    ...lista.map((e) => `• ${e.paquete.nombre}`),
    "",
    "¿Cuál es el precio, necesito ayuno y tienen toma a domicilio?",
  ].join("\n");
}

export type Laboratorio = { id: string; nombre: string; descripcion: string; sitio: string; maps: string };

const maps = (q: string) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;

export const LABORATORIOS: Laboratorio[] = [
  {
    id: "salud-digna",
    nombre: "Salud Digna",
    descripcion: "Cadena con varias sucursales en Guadalajara; suele tener los precios más accesibles.",
    sitio: "https://www.salud-digna.org/",
    maps: maps("Salud Digna laboratorio Guadalajara"),
  },
  {
    id: "chopo",
    nombre: "Laboratorio Médico del Chopo",
    descripcion: "Sucursales en Guadalajara y Zapopan, y servicio de toma de muestra a domicilio (con costo adicional).",
    sitio: "https://www.chopo.com.mx/",
    maps: maps("Laboratorio Chopo Guadalajara"),
  },
];

export const BUSCAR_CERCA = maps("laboratorio de análisis clínicos");
export const BUSCAR_DOMICILIO = maps("laboratorio clínico toma de muestra a domicilio Guadalajara");
