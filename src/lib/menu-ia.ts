"use client";

import { PATRONES } from "@/data/alimentacion";
import { INGREDIENTES } from "@/data/recetas/ingredientes";
import { armarMenu, lunesDe, NOMBRE_ETIQUETA, recetasAptas, restricciones, validarMenu, type Dia, type MenuGuardado } from "@/lib/menu";
import type { Contexto } from "@/lib/motor";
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
export async function crearMenuConIA(c: Contexto): Promise<ResultadoIA> {
  const r = restricciones(c);
  if (r.bloqueo) return { error: r.bloqueo };
  const res = await llamar({ modo: "semana", ...datosAnonimos(c) });
  if ("error" in res) {
    const motor = armarMenu(c);
    if ("error" in motor) return motor;
    return { menu: motor.menu, aviso: `${res.error} Esta vez tu menú lo armó el motor de la app, con las mismas reglas de seguridad.` };
  }
  const { dias } = validarMenu(res.dias, c);
  return { menu: { semana: lunesDe(), creado: new Date().toISOString(), semilla: 0, dias, fuente: "ia", resumen: res.resumen } };
}

/** Aplica un pedido en lenguaje natural ("sin picante", "más pollo") sobre el menú actual. */
export async function pedirCambioIA(c: Contexto, menu: MenuGuardado, pedido: string): Promise<ResultadoIA> {
  const res = await llamar({ modo: "cambio", ...datosAnonimos(c), pedido: pedido.slice(0, 200), actual: menu.dias });
  if ("error" in res) return { error: res.error };
  const { dias } = validarMenu(res.dias, c);
  return { menu: { ...menu, dias, fuente: "ia", resumen: res.resumen } };
}
