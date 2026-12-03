"use client";

import { PATRONES } from "@/data/alimentacion";
import { INGREDIENTES } from "@/data/recetas/ingredientes";
import { armarMenu, lunesDe, NOMBRE_ETIQUETA, recetasAptas, restricciones, validarMenu, type Dia, type MenuGuardado } from "@/lib/menu";
import type { Contexto } from "@/lib/motor";
import { GRUPOS_SMAE, TIEMPOS_COMIDA, type Dieta } from "@/data/nutricion-clinica";
import { tokenDeSesion } from "@/lib/nube";

/**
 * Pide el menú a la IA a través del servidor (/api/menu). Solo viajan datos anónimos: tipo de alimentación,
 * prioridades y las recetas que el motor ya consideró seguras. La respuesta se valida con el motor; si la IA
 * falla, el motor arma el menú solo, así la persona nunca se queda sin plan.
 */

export type ResultadoIA = { menu: MenuGuardado; aviso?: string } | { error: string };

function datosAnonimos(c: Contexto) {
  const r = restricciones(c);
  const alimentacion = PATRONES.find((p) => p.id === c.perfil.alimentacion?.patron)?.texto ?? "Come de todo";
  const prioridades = Object.entries(r.preferir)
    .filter(([, peso]) => (peso ?? 0) > 1)
    .sort((a, b) => (b[1] ?? 0) - (a[1] ?? 0))
    .map(([e]) => `${NOMBRE_ETIQUETA[e as keyof typeof NOMBRE_ETIQUETA] ?? e}${r.motivos[e as keyof typeof r.motivos] ? ` (${r.motivos[e as keyof typeof r.motivos]})` : ""}`);
  const candidatas = recetasAptas(c, r).map((x) => ({
    id: x.id,
    nombre: x.nombre,
    momento: x.momento,
    etiquetas: x.etiquetas,
    minutos: x.minutos,
    ingredientes: x.ingredientes.filter(([, cant]) => cant > 0).map(([id]) => INGREDIENTES[id]?.nombre ?? id),
  }));
  return { alimentacion, prioridades, candidatas };
}

/** Plan de alimentación del profesional en forma legible para la IA (sin datos personales). */
function planProfesional(d: Dieta | null | undefined) {
  if (!d) return undefined;
  const porciones = Object.fromEntries(
    TIEMPOS_COMIDA.map((t) => [
      t.nombre,
      GRUPOS_SMAE.filter((g) => Number(d.equivalentes[t.id]?.[g.id] ?? 0) > 0).map((g) => `${d.equivalentes[t.id]?.[g.id]} ${g.nombre}`).join(", "),
    ]).filter(([, v]) => v),
  );
  return {
    objetivo: d.objetivo,
    kcal_dia: d.kcal,
    proteina_g: d.proteina_g,
    carbohidratos_g: d.carbohidratos_g,
    grasa_g: d.grasa_g,
    comidas_al_dia: d.comidas,
    estilo: d.patron,
    evitar: d.evitar,
    priorizar: d.priorizar,
    porciones_por_comida: porciones,
    indicaciones: d.indicaciones.slice(0, 800),
  };
}

async function llamar(cuerpo: object): Promise<{ resumen: string; dias: Dia[] } | { error: string }> {
  const token = await tokenDeSesion();
  if (!token) return { error: "Inicia sesión para usar el plan con IA." };
  try {
    const r = await fetch("/api/menu", {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${token}` },
      body: JSON.stringify(cuerpo),
    });
    const datos = await r.json().catch(() => ({}));
    if (!r.ok) return { error: datos.error ?? "La IA no respondió." };
    return datos;
  } catch {
    return { error: "Sin conexión con la IA." };
  }
}

/** Crea la semana con IA; si no se puede, la arma el motor y lo avisa. */
export async function crearMenuConIA(c: Contexto, dieta?: Dieta | null): Promise<ResultadoIA> {
  const r = restricciones(c);
  // Con un plan de su nutrióloga, el menú se arma sobre ese plan.
  if (r.bloqueo && !dieta) return { error: r.bloqueo };
  const res = await llamar({ modo: "semana", ...datosAnonimos(c), plan_profesional: planProfesional(dieta) });
  if ("error" in res) {
    const motor = armarMenu(c);
    if ("error" in motor) return motor;
    return { menu: motor.menu, aviso: `${res.error} Esta vez tu menú lo armó el motor de la app, con las mismas reglas de seguridad.` };
  }
  const { dias } = validarMenu(res.dias, c);
  return { menu: { semana: lunesDe(), creado: new Date().toISOString(), semilla: 0, dias, fuente: "ia", resumen: res.resumen } };
}

/** Aplica un pedido en lenguaje natural ("sin picante", "más pollo") sobre el menú actual. */
export async function pedirCambioIA(c: Contexto, menu: MenuGuardado, pedido: string, dieta?: Dieta | null): Promise<ResultadoIA> {
  const res = await llamar({ modo: "cambio", ...datosAnonimos(c), pedido: pedido.slice(0, 200), actual: menu.dias, plan_profesional: planProfesional(dieta) });
  if ("error" in res) return { error: res.error };
  const { dias } = validarMenu(res.dias, c);
  return { menu: { ...menu, dias, fuente: "ia", resumen: res.resumen } };
}
