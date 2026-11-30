import { CENAS } from "./cenas";
import { COLACIONES } from "./colaciones";
import { COMIDAS } from "./comidas";
import { DESAYUNOS } from "./desayunos";
import type { Receta } from "./tipos";

export const RECETAS: Receta[] = [...DESAYUNOS, ...COLACIONES, ...COMIDAS, ...CENAS];

export const RECETA_POR_ID: Record<string, Receta> = Object.fromEntries(RECETAS.map((r) => [r.id, r]));
