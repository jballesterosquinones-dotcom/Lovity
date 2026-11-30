import { REGISTRO_VACIO, type Registro, type RegistroDia } from "@/lib/registro";
import type { Datos, Medicion } from "@/lib/tipos";

/**
 * Fusiona los datos de este dispositivo con los de la nube cuando los dos cambiaron por separado (por ejemplo,
 * registró el lunes en el celular sin red y el martes en la computadora). Regla general: nada se pierde; las
 * colecciones se unen por su llave y, cuando el mismo elemento existe en ambos lados, gana el de este dispositivo,
 * que es el cambio más reciente que la persona hizo a sabiendas.
 */
export function fusionarDatos(local: Datos, nube: Datos): Datos {
  const rl: Registro = { ...REGISTRO_VACIO, ...(local.registro ?? {}) };
  const rn: Registro = { ...REGISTRO_VACIO, ...(nube.registro ?? {}) };

  const dias: Record<string, RegistroDia> = { ...rn.dias };
  for (const [fecha, dia] of Object.entries(rl.dias)) dias[fecha] = { ...(dias[fecha] ?? {}), ...dia };

  const medidas = unir(rn.medidas, rl.medidas, (m) => m.fecha).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const tratamientos = unir(rn.tratamientos, rl.tratamientos, (t) => t.id);
  const revisiones = { ...(rn.revisiones ?? {}), ...(rl.revisiones ?? {}) };
  // La conexión con el anillo cambia sus llaves en cada lectura: vale la que leyó más recientemente.
  const ol = rl.dispositivos?.oura;
  const on = rn.dispositivos?.oura;
  const oura = ol && on ? ((ol.ultima ?? "") >= (on.ultima ?? "") ? ol : on) : (ol ?? on);

  const mediciones: Medicion[] = unir(nube.mediciones, local.mediciones, (m) => `${m.fecha}|${m.clave}`);

  return {
    perfil: local.perfil ?? nube.perfil,
    habitos: local.habitos ?? nube.habitos,
    mediciones,
    menu: masNuevo(local.menu, nube.menu),
    entrenamiento: masNuevo(local.entrenamiento, nube.entrenamiento),
    registro: { ...rn, ...rl, dias, medidas, tratamientos, revisiones, dispositivos: oura ? { oura } : undefined },
  };
}

/** Une dos listas por llave; si la llave está en ambas, se queda la de `preferida`. */
function unir<T>(base: T[] | undefined, preferida: T[] | undefined, llave: (x: T) => string): T[] {
  const porLlave = new Map<string, T>();
  for (const x of base ?? []) porLlave.set(llave(x), x);
  for (const x of preferida ?? []) porLlave.set(llave(x), x);
  return [...porLlave.values()];
}

/** Entre dos planes (menú o entrenamiento), el creado más recientemente. */
function masNuevo<T extends { creado: string }>(a: T | null | undefined, b: T | null | undefined): T | null {
  if (!a) return b ?? null;
  if (!b) return a;
  return a.creado >= b.creado ? a : b;
}
