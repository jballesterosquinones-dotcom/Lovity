"use client";

import { METAS } from "@/data/cuestionario";
import { EJERCICIO_POR_ID } from "@/data/ejercicios";
import { armarPlan, DIAS_SEMANA, ejerciciosAptos, restriccionesEntreno, validarPlan, type PlanEntreno } from "@/lib/entrenamiento";
import type { Contexto } from "@/lib/motor";
import { tokenDeSesion } from "@/lib/nube";
import type { PreferenciasEntreno } from "@/lib/tipos";

/**
 * Pide a la IA (vía /api/ejercicio) que elija los ejercicios de la semana. Solo viajan datos anónimos: nivel, metas
 * generales, la estructura que armó el motor y los ejercicios aptos. La respuesta se valida con el motor; si la IA
 * falla, se usa el plan del motor.
 */

export type ResultadoEntrenoIA = { plan: PlanEntreno; aviso?: string } | { error: string };

function datosAnonimos(c: Contexto, prefs: PreferenciasEntreno, base: PlanEntreno) {
  const r = restriccionesEntreno(c, prefs);
  return {
    nivel: { 1: "principiante", 2: "intermedio", 3: "avanzado" }[r.nivel],
    metas: (c.perfil.metas ?? []).map((id) => METAS.find((m) => m.id === id)?.texto ?? id),
    estructura: base.dias.map((s, i) => ({
      dia: DIAS_SEMANA[i],
      tipo: s.plantilla === "movilidad" ? "descanso" : s.tipo,
      titulo: s.titulo,
      patrones: s.ejercicios.map((id) => EJERCICIO_POR_ID[id]?.patron ?? ""),
      minutos: s.minutos,
    })),
    candidatos: ejerciciosAptos(r)
      .filter((e) => e.tipo !== "movilidad")
      .map((e) => ({ id: e.id, nombre: e.nombre, patron: e.patron, tipo: e.tipo, nivel: e.nivel, equipo: e.equipo })),
  };
}

async function llamar(cuerpo: object): Promise<{ resumen: string; dias: { ejercicios: string[]; nota?: string }[] } | { error: string }> {
  const token = await tokenDeSesion();
  if (!token) return { error: "Inicia sesión para usar el plan con IA." };
  try {
    const r = await fetch("/api/ejercicio", {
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

/** Crea la semana: el motor arma la estructura y la IA elige los ejercicios; si falla la IA, queda el plan del motor. */
export async function crearPlanConIA(c: Contexto, prefs: PreferenciasEntreno): Promise<ResultadoEntrenoIA> {
  const base = armarPlan(c, prefs);
  if ("error" in base) return base;
  const res = await llamar({ modo: "semana", ...datosAnonimos(c, prefs, base.plan) });
  if ("error" in res) return { plan: base.plan, aviso: `${res.error} Esta vez tu plan lo armó el motor de la app, con las mismas reglas de seguridad.` };
  const { dias } = validarPlan(base.plan, res.dias, c, prefs);
  return { plan: { ...base.plan, dias, fuente: "ia", resumen: res.resumen } };
}

/** Aplica un pedido en lenguaje natural ("más piernas", "hoy no tengo pesas") sobre el plan actual. */
export async function pedirCambioEntrenoIA(c: Contexto, prefs: PreferenciasEntreno, plan: PlanEntreno, pedido: string): Promise<ResultadoEntrenoIA> {
  const res = await llamar({
    modo: "cambio",
    ...datosAnonimos(c, prefs, plan),
    pedido: pedido.slice(0, 200),
    actual: plan.dias.map((s) => s.ejercicios),
  });
  if ("error" in res) return { error: res.error };
  const { dias } = validarPlan(plan, res.dias, c, prefs);
  return { plan: { ...plan, dias, fuente: "ia", resumen: res.resumen } };
}
