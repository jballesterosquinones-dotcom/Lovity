/**
 * Cómo tomar cada suplemento (se muestra junto al enlace a la tienda EleviaMD). Solo aparece cuando el suplemento te
 * salió "Podría ayudarte" o "Con precaución".
 */

export type Compra = { buscar: string; fijate: string[] };

export const DONDE_COMPRAR: Record<string, Compra> = {
  "vitamina-d": {
    buscar: "vitamina D3 colecalciferol",
    fijate: ["Que diga D3 (colecalciferol), no D2", "Tómala con tu comida principal: se absorbe mejor con grasa"],
  },
  "omega-3": {
    buscar: "omega 3 EPA DHA",
    fijate: ["Revisa los mg de EPA + DHA por porción, no solo “aceite de pescado 1000 mg”", "Si no comes pescado, búscalo de algas"],
  },
  psyllium: { buscar: "psyllium plantago sin azúcar", fijate: ["Sin azúcar añadida", "Tómalo con un vaso grande de agua"] },
  magnesio: { buscar: "magnesio glicinato", fijate: ["Glicinato o citrato se toleran mejor que el óxido de magnesio"] },
  hierro: { buscar: "sulfato ferroso", fijate: ["Tómalo lejos del café, el té y el calcio", "Solo mientras tus análisis lo indiquen"] },
  "vitamina-b12": { buscar: "vitamina B12 cianocobalamina", fijate: ["Cianocobalamina o metilcobalamina funcionan igual de bien"] },
  creatina: {
    buscar: "creatina monohidratada",
    fijate: ["Monohidratada y sola, sin mezclas ni “fórmulas”", "Si compites, busca el sello Informed Sport"],
  },
  berberina: { buscar: "berberina", fijate: ["Puede sumarse a tus medicamentos para el azúcar: confírmalo con tu médico"] },
  melatonina: { buscar: "melatonina", fijate: ["Las dosis bajas (0.5 a 3 mg) funcionan igual que las altas"] },
  proteina: {
    buscar: "proteína en polvo sin azúcar",
    fijate: ["Revisa los gramos de proteína por porción", "Sin azúcar añadida; si no consumes lácteos, búscala vegetal"],
  },
  esteroles: { buscar: "esteroles vegetales", fijate: ["Se toman con la comida para que bajen el colesterol"] },
  "acido-folico": { buscar: "ácido fólico", fijate: ["Revisa los microgramos (mcg) por tableta"] },
  "levadura-roja": { buscar: "levadura roja de arroz", fijate: ["Actúa como una estatina: no la combines con medicamentos para el colesterol"] },
  ashwagandha: {
    buscar: "ashwagandha",
    fijate: ["Evítala en embarazo y si tomas medicamento para la tiroides", "Suspéndela si notas color amarillo en la piel u ojos"],
  },
};

/** Lo que conviene revisar en cualquier suplemento. */
export const CALIDAD = [
  "Registro o aviso ante COFEPRIS, con lote y caducidad visibles",
  "Mejor si tiene certificación independiente (USP, NSF o Informed Choice)",
  "Desconfía de etiquetas que prometan curar o adelgazar",
];

export const LEYENDA = "Este producto no es un medicamento. El consumo de este producto es responsabilidad de quien lo recomienda y de quien lo usa.";
