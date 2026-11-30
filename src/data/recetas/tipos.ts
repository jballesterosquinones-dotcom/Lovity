/**
 * Tipos del recetario. Las cantidades de cada receta son para UNA porción, en la unidad del catálogo de ingredientes.
 * Los alérgenos y si es vegetariana o vegana NO se escriben a mano: se calculan de los ingredientes.
 */

export type Momento = "desayuno" | "comida" | "cena" | "colacion";

/**
 * Para qué sirve la receta (la escribe quien la redacta, con estos criterios aproximados por porción):
 * - fibra: 6 g o más.
 * - proteina: 20 g o más en comida o cena, 15 g o más en desayuno, 8 g o más en colación.
 * - bajo_ig: no sube mucho el azúcar (sin azúcar añadida; carbohidratos integrales y en cantidad moderada).
 * - grasa_saludable: su grasa viene de aceite de oliva o aguacate, aguacate, nueces o semillas; poca grasa saturada.
 * - omega3: pescado graso (salmón, sardina, atún), chía o linaza.
 * - hierro: buena fuente de hierro (leguminosas, carne roja magra, espinaca, semillas de calabaza).
 * - ligera: 400 kcal o menos en comida o cena, 300 o menos en desayuno, 200 o menos en colación.
 * - bajo_sodio: sin embutidos, enlatados salados ni quesos salados; poca sal.
 * - alta_purinas: mariscos, sardina, vísceras o mucha carne roja (se evita si el ácido úrico está alto).
 */
export type Etiqueta = "fibra" | "proteina" | "bajo_ig" | "grasa_saludable" | "omega3" | "hierro" | "ligera" | "bajo_sodio" | "alta_purinas";

/** [id del ingrediente, cantidad por porción]. Cantidad 0 = "al gusto". */
export type IngredienteReceta = [string, number];

export type Receta = {
  id: string;
  nombre: string;
  momento: Momento;
  /** Minutos totales de preparación. */
  minutos: number;
  /** 1 económico, 2 medio, 3 más caro. */
  costo: 1 | 2 | 3;
  /** Aproximados por porción. */
  kcal: number;
  proteina: number;
  etiquetas: Etiqueta[];
  ingredientes: IngredienteReceta[];
  pasos: string[];
};
