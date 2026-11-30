import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { SECCIONES } from "@/data/cuestionario";
import { valoresActuales } from "@/lib/calculos";
import { PANEL_BASICO } from "@/lib/seguimiento";
import type { Datos } from "@/lib/tipos";

export type Pendiente = { texto: string; detalle: string; href: string; puntos: number };

export type Completitud = { porcentaje: number; pendientes: Pendiente[] };

/**
 * How complete the person's data is (0-100) and what to add next, ordered by impact.
 * Pesos: perfil 12, metas 5, alimentación 3, hábitos 20, análisis clave 50, un estudio de los últimos 12 meses 10.
 */
export function calcularCompletitud(datos: Datos, hoy = new Date()): Completitud {
  let puntos = 0;
  const pendientes: Pendiente[] = [];

  if (datos.perfil) puntos += 12;
  else pendientes.push({ texto: "Completa tu perfil", detalle: "Edad, sexo, peso, estatura, enfermedades y medicamentos.", href: "/perfil/cuestionario", puntos: 12 });

  if (datos.perfil?.alimentacion) puntos += 3;
  else if (datos.perfil)
    pendientes.push({ texto: "Cuéntanos cómo comes", detalle: "Tipo de alimentación, alergias e intolerancias.", href: "/perfil/cuestionario", puntos: 3 });

  if (datos.perfil?.metas?.length) puntos += 5;
  else if (datos.perfil)
    pendientes.push({ texto: "Elige tus metas", detalle: "Así ordenamos tu plan según lo que quieres lograr.", href: "/perfil/cuestionario", puntos: 5 });

  const preguntas = SECCIONES.flatMap((s) => s.preguntas);
  const contestadas = preguntas.filter((p) => datos.habitos?.[p.id]).length;
  puntos += (contestadas / preguntas.length) * 20;
  if (contestadas < preguntas.length)
    pendientes.push({
      texto: "Contesta el cuestionario de hábitos",
      detalle: `Llevas ${contestadas} de ${preguntas.length} preguntas.`,
      href: "/perfil/cuestionario",
      puntos: Math.round(((preguntas.length - contestadas) / preguntas.length) * 20),
    });

  const valores = datos.perfil ? valoresActuales(datos.mediciones, datos.perfil) : {};
  const faltan = PANEL_BASICO.filter((c) => !valores[c]);
  puntos += ((PANEL_BASICO.length - faltan.length) / PANEL_BASICO.length) * 50;
  if (faltan.length)
    pendientes.push({
      texto: faltan.length === PANEL_BASICO.length ? "Captura tu estudio de sangre" : `Agrega ${faltan.length} análisis clave`,
      detalle:
        faltan.length === PANEL_BASICO.length
          ? "Es lo que más precisión le da a tus recomendaciones."
          : `Te faltan: ${faltan.map((c) => BIOMARCADOR_POR_CLAVE[c].nombre.split(" (")[0]).join(", ")}.`,
      href: "/resultados/capturar",
      puntos: Math.round((faltan.length / PANEL_BASICO.length) * 50),
    });

  const ultima = datos.mediciones.map((m) => m.fecha).sort().at(-1);
  const haceUnAnio = new Date(hoy);
  haceUnAnio.setFullYear(haceUnAnio.getFullYear() - 1);
  if (ultima && new Date(ultima + "T00:00:00") >= haceUnAnio) puntos += 10;
  else if (ultima)
    pendientes.push({ texto: "Actualiza tus análisis", detalle: "Tu último estudio tiene más de un año.", href: "/resultados/capturar", puntos: 10 });

  return { porcentaje: Math.round(puntos), pendientes: pendientes.sort((a, b) => b.puntos - a.puntos) };
}
