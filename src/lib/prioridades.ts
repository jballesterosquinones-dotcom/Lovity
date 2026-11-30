import { BIOMARCADOR_POR_CLAVE, CATEGORIAS, type Categoria } from "@/data/biomarcadores";
import { evaluarBiomarcador, puntajesHabitos, type ValorActual } from "@/lib/calculos";
import type { Datos, Estado } from "@/lib/tipos";

export type Prioridad = {
  id: string;
  titulo: string;
  estado: Exclude<Estado, "ok">;
  /** Short chips, e.g. "LDL: Alto". */
  detalles: string[];
  href: string;
};

const PESO: Record<Estado, number> = { risk: 3, warn: 1, ok: 0 };

/** Groups out-of-range results by health area (plus weak habit areas) and ranks them by severity. */
export function calcularPrioridades(datos: Datos, valores: Record<string, ValorActual>): Prioridad[] {
  const perfil = datos.perfil;
  const out: (Prioridad & { peso: number })[] = [];

  if (perfil) {
    const porCategoria = new Map<Categoria, { estado: Estado; texto: string }[]>();
    for (const v of Object.values(valores)) {
      const b = BIOMARCADOR_POR_CLAVE[v.clave];
      if (!b) continue;
      const t = evaluarBiomarcador(b, v.valor, perfil.sexo);
      if (t.estado === "ok") continue;
      const lista = porCategoria.get(b.categoria) ?? [];
      lista.push({ estado: t.estado, texto: `${b.nombre.split(" (")[0]}: ${t.etiqueta.toLowerCase()}` });
      porCategoria.set(b.categoria, lista);
    }
    for (const cat of CATEGORIAS) {
      const lista = porCategoria.get(cat.id);
      if (!lista) continue;
      const estado = lista.some((x) => x.estado === "risk") ? "risk" : "warn";
      out.push({
        id: cat.id,
        titulo: cat.nombre,
        estado,
        detalles: lista.sort((a, b) => PESO[b.estado] - PESO[a.estado]).map((x) => x.texto),
        href: `/resultados#${cat.id}`,
        peso: lista.reduce((s, x) => s + PESO[x.estado], 0) + (estado === "risk" ? 10 : 0),
      });
    }
  }

  if (datos.habitos) {
    for (const s of puntajesHabitos(datos.habitos)) {
      if (s.estado === "ok") continue;
      out.push({
        id: `habitos-${s.id}`,
        titulo: `Hábitos: ${s.nombre.toLowerCase()}`,
        estado: s.estado,
        detalles: [s.etiqueta],
        href: "/plan",
        // Habits rank below blood results of the same severity.
        peso: (s.estado === "risk" ? 9 : 1) + (5 - s.puntaje) / 5,
      });
    }
  }

  return out.sort((a, b) => b.peso - a.peso);
}
