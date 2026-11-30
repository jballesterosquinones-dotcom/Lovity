import { cliente, tokenDeSesion } from "@/lib/nube";
import type { Hallazgo } from "@/lib/marketing-reglas";
import type { Audiencia, Campana, EstadoCampana, Linea, NuevaCampana, PlanCampana, Red, Resultado, TipoPieza } from "@/lib/marketing-datos";

// Módulo de marketing: lecturas y escrituras desde el navegador. Tipos y catálogos en marketing-datos.
export * from "@/lib/marketing-datos";

export async function campanas() {
  const { data } = await cliente().from("marketing_campanas").select("*").order("actualizado", { ascending: false });
  return ((data ?? []) as Campana[]).map((c) => ({ ...c, presupuesto_diario: Number(c.presupuesto_diario) }));
}

export async function resultados() {
  const { data } = await cliente().rpc("marketing_resultados");
  return Object.fromEntries(((data ?? []) as Resultado[]).map((r) => [r.campana_id, { ...r, visitantes: Number(r.visitantes), vistas: Number(r.vistas), cuentas: Number(r.cuentas) }]));
}

export async function crearCampana(c: NuevaCampana) {
  const { error } = await cliente().from("marketing_campanas").insert(c);
  if (error) throw new Error(error.code === "23505" ? "Ya existe una campaña con esa clave de seguimiento." : "No se pudo guardar la campaña.");
}

export async function cambiarEstado(id: string, estado: EstadoCampana) {
  await cliente().from("marketing_campanas").update({ estado }).eq("id", id);
}

export async function guardarAudiencia(id: string, audiencia: Audiencia, segmento: string) {
  const { error } = await cliente().from("marketing_campanas").update({ audiencia, segmento: segmento.slice(0, 400) }).eq("id", id);
  if (error) throw new Error("No se pudo guardar el público.");
}

// ---------------------------------------------------------------- Resultados (fase 1)

export type FilaCampana = { id: string; nombre: string; estado: EstadoCampana; linea: Linea; gasto: number; clics: number; visitantes: number; solicitudes: number; cuentas: number; suscripciones: number; ingresos: number };
export type Tablero = {
  desde: string;
  hasta: string;
  gasto: number;
  impresiones: number;
  clics: number;
  solicitudes: number;
  solicitudes_pauta: number;
  cuentas: number;
  cuentas_pauta: number;
  suscripciones: number;
  suscripciones_pauta: number;
  ingresos: number;
  ingresos_nuevos: number;
  ingresos_pauta: number;
  por_campana: FilaCampana[];
  por_red: { red: Red; gasto: number; solicitudes: number; suscripciones: number; ingresos: number }[];
  por_plan: { plan: string; nombre: string; precio: number; nuevas: number; pauta: number; ingresos: number }[];
  como_nos_conociste: { respuesta: string; n: number }[];
  serie: { fecha: string; gasto: number; solicitudes: number; suscripciones: number }[];
};
export const RESPUESTAS: Record<string, string> = { meta: "Instagram o Facebook", google: "Google o YouTube", tiktok: "TikTok", recomendacion: "Recomendación", medico: "Su médico", whatsapp: "WhatsApp", otro: "Otro", sin_respuesta: "Sin respuesta" };

export async function tablero(dias: number) {
  const { data, error } = await cliente().rpc("marketing_tablero", { p_dias: dias });
  if (error || !data) return null;
  return data as Tablero;
}

export type Gasto = { fecha: string; campana_id: string; red: Red; gasto: number; impresiones: number; clics: number; fuente: "manual" | "api" };
export async function registrarGasto(g: Omit<Gasto, "fuente">) {
  const { error } = await cliente().from("marketing_gasto").upsert({ ...g, fuente: "manual", actualizado: new Date().toISOString() });
  if (error) throw new Error("No se pudo guardar el gasto.");
}

// ---------------------------------------------------------------- Datos legales de la publicidad

export type DatosLegales = {
  razon_social: string;
  medico_responsable: string;
  cedula: string;
  institucion: string;
  permiso_publicidad: string;
  aviso_publicidad: string;
  leyenda: string;
  condiciones_suscripcion: string;
  actualizado: string;
};
export async function datosLegales() {
  const { data } = await cliente().from("marketing_legal").select("*").maybeSingle();
  return data as DatosLegales | null;
}
export async function guardarDatosLegales(d: Omit<DatosLegales, "actualizado">) {
  const { error } = await cliente().from("marketing_legal").update({ ...d, actualizado: new Date().toISOString() }).eq("id", true);
  if (error) throw new Error("No se pudieron guardar los datos legales.");
}
/** Pie legal que acompaña a cada anuncio; vacío en lo que aún falte capturar. */
export const pieLegal = (d: DatosLegales) =>
  [
    d.medico_responsable && `Responsable sanitario: ${d.medico_responsable}${d.cedula ? `, céd. prof. ${d.cedula}` : ""}${d.institucion ? `, ${d.institucion}` : ""}.`,
    d.permiso_publicidad && `Permiso de publicidad COFEPRIS ${d.permiso_publicidad}.`,
    d.leyenda,
  ]
    .filter(Boolean)
    .join(" ");

// ---------------------------------------------------------------- Estudio creativo (fase 2)

export type Formato = "1:1" | "4:5" | "9:16" | "16:9";
export type Pieza = {
  id: string;
  campana_id: string | null;
  red: Red;
  formato: Formato;
  angulo: string;
  titular: string;
  texto: string;
  llamado: string;
  imagen: string | null;
  escena: string;
  estado: "borrador" | "aprobada" | "rechazada";
  verificacion: Hallazgo[];
  modelo: string;
  modelo_imagen: string;
  aprobada_en: string | null;
  creado: string;
  tipo: TipoPieza;
  origen: "ia" | "subida";
  archivos: Archivo[];
  contenido: { diapositivas?: Diapositiva[]; guion?: Toma[] };
};
export type Archivo = { ruta: string; mime: string; nombre: string; peso: number };
export type Diapositiva = { titular: string; texto: string };
export type Toma = { segundos: string; escena: string; en_pantalla: string; voz: string };
export const FORMATOS: Record<Formato, { nombre: string; ancho: number; alto: number }> = {
  "1:1": { nombre: "Cuadrado (feed)", ancho: 1080, alto: 1080 },
  "4:5": { nombre: "Vertical (feed)", ancho: 1080, alto: 1350 },
  "9:16": { nombre: "Historias y Reels", ancho: 1080, alto: 1920 },
  "16:9": { nombre: "Horizontal (YouTube y Display)", ancho: 1920, alto: 1080 },
};

async function llamarApi<T>(ruta: string, cuerpo: object): Promise<T> {
  const token = await tokenDeSesion();
  if (!token) throw new Error("Tu sesión expiró. Vuelve a entrar.");
  const r = await fetch(ruta, { method: "POST", headers: { "content-type": "application/json", authorization: `Bearer ${token}` }, body: JSON.stringify(cuerpo) }).catch(() => null);
  if (!r) throw new Error("Sin conexión. Revisa tu internet e intenta de nuevo.");
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error ?? "Algo salió mal. Intenta de nuevo.");
  return j;
}

export const proponerTextos = (p: { campana_id: string; red: Red; formato: Formato; tipo: TipoPieza; cantidad: number; indicacion: string }) => llamarApi<{ piezas: Pieza[] }>("/api/marketing/textos", p).then((r) => r.piezas);
export const crearImagen = (pieza_id: string) => llamarApi<{ imagen: string }>("/api/marketing/imagen", { pieza_id }).then((r) => r.imagen);

export async function piezas(campana_id?: string) {
  let consulta = cliente().from("marketing_piezas").select("*").order("creado", { ascending: false }).limit(60);
  if (campana_id) consulta = consulta.eq("campana_id", campana_id);
  const { data } = await consulta;
  const lista = (data ?? []) as Pieza[];
  const rutas = lista.flatMap((p) => [p.imagen, ...(p.archivos ?? []).map((a) => a.ruta)]).filter((r): r is string => !!r);
  const urls: Record<string, string> = {};
  if (rutas.length) {
    const { data: firmadas } = await cliente().storage.from("marketing").createSignedUrls(rutas, 3600);
    for (const f of firmadas ?? []) if (f.path && f.signedUrl) urls[f.path] = f.signedUrl;
  }
  return { lista, urls };
}

// ---------------------------------------------------------------- Diseños propios (foto, carrusel, video o reel)

export const MAX_ARCHIVO = 50 * 1024 * 1024;
export const ACEPTA: Record<TipoPieza, string> = { imagen: "image/jpeg,image/png,image/webp,image/gif", carrusel: "image/jpeg,image/png,image/webp", video: "video/mp4,video/quicktime,video/webm" };

/**
 * Sube un diseño hecho por la agencia o el equipo: crea la pieza en borrador con sus textos ya verificados, guarda
 * los archivos en el almacén privado y devuelve la pieza para pasarla por la revisión visual con IA.
 */
export async function subirDiseno(p: Pick<Pieza, "campana_id" | "red" | "formato" | "tipo" | "titular" | "texto" | "llamado" | "verificacion">, archivos: File[]) {
  const db = cliente();
  const { data, error } = await db.from("marketing_piezas").insert({ ...p, origen: "subida", angulo: "Diseño propio" }).select("*").single<Pieza>();
  if (error || !data) throw new Error("No se pudo crear la pieza.");
  const subidos: Archivo[] = [];
  for (const [i, f] of archivos.entries()) {
    const nombre = f.name.normalize("NFD").replace(/[^\w.-]+/g, "-").slice(-80);
    const ruta = `subidas/${data.id}/${i + 1}-${nombre}`;
    const { error: e } = await db.storage.from("marketing").upload(ruta, f, { contentType: f.type });
    if (e) {
      await db.from("marketing_piezas").delete().eq("id", data.id);
      throw new Error(`No se pudo subir «${f.name}». Revisa que pese menos de 50 MB y sea JPG, PNG, WEBP, GIF, MP4, MOV o WEBM.`);
    }
    subidos.push({ ruta, mime: f.type, nombre: f.name, peso: f.size });
  }
  await db.from("marketing_piezas").update({ archivos: subidos }).eq("id", data.id);
  return { ...data, archivos: subidos };
}

/**
 * Hoja de revisión: hasta 6 fotos o cuadros del video en una sola imagen JPEG (máx. 1600 px) para que la IA revise
 * el diseño completo de una vez sin subir archivos pesados.
 */
export async function hojaDeRevision(archivos: File[]): Promise<string> {
  const cuadros: (HTMLImageElement | HTMLCanvasElement)[] = [];
  for (const f of archivos.slice(0, 6)) {
    const url = URL.createObjectURL(f);
    try {
      if (f.type.startsWith("video/")) {
        const v = document.createElement("video");
        v.muted = true;
        v.preload = "auto";
        v.src = url;
        await new Promise((ok, mal) => ((v.onloadeddata = ok), (v.onerror = mal)));
        // Seis cuadros repartidos a lo largo del video.
        for (const parte of [0.05, 0.25, 0.45, 0.65, 0.85, 0.98]) {
          v.currentTime = v.duration * parte;
          await new Promise((ok) => (v.onseeked = ok));
          const c = document.createElement("canvas");
          c.width = v.videoWidth;
          c.height = v.videoHeight;
          c.getContext("2d")!.drawImage(v, 0, 0);
          cuadros.push(c);
        }
      } else {
        const img = new Image();
        img.src = url;
        await img.decode();
        cuadros.push(img);
      }
    } finally {
      URL.revokeObjectURL(url);
    }
  }
  if (!cuadros.length) throw new Error("No se pudo leer el archivo.");
  const cols = Math.min(3, cuadros.length);
  const filas = Math.ceil(cuadros.length / cols);
  const celda = Math.floor(1600 / cols);
  const lienzo = document.createElement("canvas");
  lienzo.width = celda * cols;
  lienzo.height = celda * filas;
  const ctx = lienzo.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, lienzo.width, lienzo.height);
  cuadros.forEach((c, i) => {
    const { width: w, height: h } = c;
    const e = Math.min(celda / w, celda / h);
    ctx.drawImage(c, (i % cols) * celda + (celda - w * e) / 2, Math.floor(i / cols) * celda + (celda - h * e) / 2, w * e, h * e);
  });
  return lienzo.toDataURL("image/jpeg", 0.85).split(",")[1];
}

/** La IA revisa la imagen (o cuadros del video) contra las reglas de publicidad y el resultado se suma al verificador. */
export const revisarDiseno = (pieza_id: string, imagen: string) => llamarApi<{ verificacion: Hallazgo[] }>("/api/marketing/revisar", { pieza_id, imagen }).then((r) => r.verificacion);

export async function actualizarPieza(id: string, cambios: Partial<Pick<Pieza, "titular" | "texto" | "llamado" | "escena" | "estado" | "verificacion">>) {
  const { error } = await cliente().from("marketing_piezas").update(cambios).eq("id", id);
  if (error) throw new Error(error.message.includes("pieza_bloqueada") ? "El verificador encontró problemas graves: corrige el texto antes de aprobar." : "No se pudo guardar la pieza.");
}

/**
 * Compone la pieza final en un lienzo: fondo de la IA, velo burdeos, logotipo, titular en Instrument Serif, texto,
 * botón y pie legal. Devuelve un PNG listo para subir a la red.
 */
export async function componerPieza(p: Pieza, fondo: string | null, pie: string): Promise<Blob> {
  const { ancho: W, alto: H } = FORMATOS[p.formato];
  const lienzo = document.createElement("canvas");
  lienzo.width = W;
  lienzo.height = H;
  const ctx = lienzo.getContext("2d")!;
  const cargar = (src: string) =>
    new Promise<HTMLImageElement>((ok, mal) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => ok(img);
      img.onerror = mal;
      img.src = src;
    });
  ctx.fillStyle = "#4b0d1a";
  ctx.fillRect(0, 0, W, H);
  if (fondo) {
    const img = await cargar(fondo);
    const escala = Math.max(W / img.width, H / img.height);
    ctx.drawImage(img, (W - img.width * escala) / 2, (H - img.height * escala) / 2, img.width * escala, img.height * escala);
  }
  const velo = ctx.createLinearGradient(0, H * 0.35, 0, H);
  velo.addColorStop(0, "rgba(43,6,15,0)");
  velo.addColorStop(0.45, "rgba(43,6,15,0.78)");
  velo.addColorStop(1, "rgba(30,4,10,0.94)");
  ctx.fillStyle = velo;
  ctx.fillRect(0, 0, W, H);

  const css = getComputedStyle(document.documentElement);
  const serif = css.getPropertyValue("--font-instrument-serif") || "serif";
  const sans = css.getPropertyValue("--font-archivo") || "sans-serif";
  const m = Math.round(W * 0.07);
  const base = Math.min(W, H);
  // Las tipografías de la marca deben estar cargadas antes de dibujar, o el lienzo usa la del sistema.
  await Promise.all([document.fonts.load(`400 40px ${serif}`, p.titular), document.fonts.load(`400 40px ${sans}`), document.fonts.load(`600 40px ${sans}`)]).catch(() => {});
  const logo = await cargar("/logo-light.png");
  const altoLogo = base * 0.045;
  ctx.drawImage(logo, m, m, (logo.width / logo.height) * altoLogo, altoLogo);

  const lineas = (texto: string, fuente: string, max: number) => {
    ctx.font = fuente;
    const salida: string[] = [];
    let actual = "";
    for (const palabra of texto.split(/\s+/)) {
      const prueba = actual ? `${actual} ${palabra}` : palabra;
      if (ctx.measureText(prueba).width > max && actual) {
        salida.push(actual);
        actual = palabra;
      } else actual = prueba;
    }
    if (actual) salida.push(actual);
    return salida;
  };
  // De abajo hacia arriba: pie legal, botón, texto y titular.
  const anchoUtil = W - m * 2;
  let y = H - m;
  const fPie = `400 ${Math.round(base * 0.017)}px ${sans}`;
  const lPie = lineas(pie, fPie, anchoUtil);
  ctx.fillStyle = "rgba(242,241,236,0.72)";
  for (const l of lPie.reverse()) {
    ctx.fillText(l, m, y);
    y -= base * 0.024;
  }
  y -= base * 0.035;
  if (p.llamado) {
    const fBoton = `600 ${Math.round(base * 0.026)}px ${sans}`;
    ctx.font = fBoton;
    const altoBoton = base * 0.07;
    const anchoBoton = ctx.measureText(p.llamado.toUpperCase()).width + base * 0.08;
    ctx.fillStyle = "#f2f1ec";
    ctx.fillRect(m, y - altoBoton, anchoBoton, altoBoton);
    ctx.fillStyle = "#4b0d1a";
    ctx.fillText(p.llamado.toUpperCase(), m + base * 0.04, y - altoBoton / 2 + base * 0.009);
    y -= altoBoton + base * 0.045;
  }
  const fTexto = `400 ${Math.round(base * 0.03)}px ${sans}`;
  ctx.fillStyle = "rgba(242,241,236,0.9)";
  for (const l of lineas(p.texto, fTexto, anchoUtil).slice(0, 4).reverse()) {
    ctx.fillText(l, m, y);
    y -= base * 0.042;
  }
  y -= base * 0.025;
  const fTitulo = `400 ${Math.round(base * 0.072)}px ${serif}`;
  ctx.fillStyle = "#e4c98f";
  for (const l of lineas(p.titular, fTitulo, anchoUtil).slice(0, 3).reverse()) {
    ctx.font = fTitulo;
    ctx.fillText(l, m, y);
    y -= base * 0.08;
  }
  return new Promise((ok, mal) => lienzo.toBlob((b) => (b ? ok(b) : mal(new Error("No se pudo crear la imagen."))), "image/png"));
}

// ---------------------------------------------------------------- Campaña desde un prompt (fase 3)

export const planDesdePrompt = (prompt: string, audiencia: Audiencia | null) => llamarApi<{ plan: PlanCampana }>("/api/marketing/plan", { prompt, audiencia }).then((r) => r.plan);
