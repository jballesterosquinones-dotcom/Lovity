"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, Check, ChevronLeft, ChevronRight, ClipboardCopy, Download, ImagePlus, Pencil, ScanEye, ShieldAlert, ShieldCheck, Sparkles, Upload, Users, X } from "lucide-react";
import { Badge, Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import {
  ACEPTA,
  actualizarPieza,
  campanas as leerCampanas,
  componerPieza,
  crearImagen,
  datosLegales,
  FORMATOS,
  hojaDeRevision,
  MAX_ARCHIVO,
  piezas as leerPiezas,
  pieLegal,
  proponerTextos,
  REDES,
  resumenAudiencia,
  revisarDiseno,
  subirDiseno,
  TIPOS_PIEZA,
  type Campana,
  type DatosLegales,
  type Formato,
  type Pieza,
  type Red,
  type TipoPieza,
} from "@/lib/marketing";
import { bloqueada, revisarTexto } from "@/lib/marketing-reglas";
import { cn } from "@/lib/utils";

const CAMPO = "mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
/** Pie legal de la pieza; si el texto menciona un precio se agregan las condiciones de la suscripción (PROFECO). */
const pieDe = (legal: DatosLegales | null, p: Pick<Pieza, "titular" | "texto">) =>
  legal ? [pieLegal(legal), /\$\s?\d/.test(`${p.titular} ${p.texto}`) && legal.condiciones_suscripcion].filter(Boolean).join(" ") : "";
const ESTADO = { borrador: { etiqueta: "Por revisar", tono: "neutral" }, aprobada: { etiqueta: "Aprobada", tono: "ok" }, rechazada: { etiqueta: "Descartada", tono: "neutral" } } as const;
const formatoInicial = (tipo: TipoPieza, red: Red): Formato => (tipo === "video" || red === "tiktok" ? "9:16" : "4:5");

/** Todo lo que se lee o se escucha en la pieza, para el verificador de reglas. */
const textoLeido = (p: Pick<Pieza, "titular" | "texto" | "llamado" | "contenido">) =>
  [p.titular, p.texto, p.llamado, ...(p.contenido.diapositivas ?? []).flatMap((d) => [d.titular, d.texto]), ...(p.contenido.guion ?? []).flatMap((t) => [t.en_pantalla, t.voz])].join("\n");

function descargarBlob(blob: Blob, nombre: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

/** Revisión visual con IA de un diseño propio: baja los archivos, arma la hoja de revisión y la manda a revisar. */
async function revisarSubida(p: Pieza, urls: Record<string, string>) {
  const archivos = await Promise.all(
    p.archivos.map(async (a) => {
      const r = await fetch(urls[a.ruta]);
      if (!r.ok) throw new Error("No se pudo leer el archivo para revisarlo.");
      return new File([await r.blob()], a.nombre, { type: a.mime });
    }),
  );
  await revisarDiseno(p.id, await hojaDeRevision(archivos));
}

/** Estudio creativo: piezas con IA o diseños propios por campaña, verificador legal y aprobación de cada pieza. */
export default function EstudioPage() {
  const [lista, setLista] = useState<Campana[] | null>(null);
  const [legal, setLegal] = useState<DatosLegales | null>(null);
  const [campana, setCampana] = useState("");
  const [modo, setModo] = useState<"ia" | "subir">("ia");
  const [datos, setDatos] = useState<{ lista: Pieza[]; urls: Record<string, string> } | null>(null);

  useEffect(() => {
    let vigente = true;
    void Promise.all([leerCampanas(), datosLegales()]).then(([c, d]) => {
      if (!vigente) return;
      const utiles = c.filter((x) => x.estado !== "terminada");
      setLista(utiles);
      setCampana(utiles[0]?.id ?? "");
      setLegal(d);
    });
    return () => {
      vigente = false;
    };
  }, []);

  const recargar = useCallback(() => void leerPiezas(campana || undefined).then(setDatos), [campana]);
  useEffect(() => {
    let vigente = true;
    void leerPiezas(campana || undefined).then((d) => vigente && setDatos(d));
    return () => {
      vigente = false;
    };
  }, [campana]);

  if (!lista) return <Cargando />;
  const actual = lista.find((c) => c.id === campana);

  return (
    <>
      <PageHeader
        eyebrow="Marketing"
        title="Estudio creativo"
        description="Crea imágenes, carruseles y guiones de reel con IA pensados para el público de cada campaña, o sube los diseños de tu equipo. El verificador revisa cada pieza contra la ley y las políticas de las redes, y una persona la aprueba antes de usarla."
      />

      {!(legal && pieLegal(legal).includes("Responsable")) && (
        <Card className="mb-6 flex items-start gap-3 border-warn/30 bg-warn-soft p-4 text-sm">
          <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden /> Faltan los datos legales (médico responsable y permiso COFEPRIS). Captúralos en «Datos legales» para que aparezcan en cada pieza.
        </Card>
      )}

      {lista.length === 0 ? (
        <Card className="text-sm text-muted-foreground">Primero crea una campaña en «Campañas».</Card>
      ) : (
        <Card className="mb-10">
          <label className="block text-sm font-medium">
            Campaña
            <select className={CAMPO} value={campana} onChange={(e) => setCampana(e.target.value)}>
              {lista.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </label>
          {actual && (
            <p className="mt-3 flex items-start gap-2 text-sm">
              <Users className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
              {actual.audiencia ? (
                <span>
                  <span className="text-muted-foreground">Público: </span>
                  {resumenAudiencia(actual.audiencia)}
                  {actual.audiencia.motivacion.length > 0 && <span className="text-muted-foreground"> · busca: {actual.audiencia.motivacion.join(", ").toLowerCase()}</span>}
                </span>
              ) : (
                <span className="text-muted-foreground">
                  Esta campaña no tiene cuestionario del público; la IA solo usará el segmento y el brief.{" "}
                  <Link href="/admin/marketing" className="font-medium text-primary underline underline-offset-2">
                    Definir público en Campañas
                  </Link>
                </span>
              )}
            </p>
          )}

          <div className="mt-5 flex w-fit gap-1 rounded-xl bg-muted p-1 text-sm">
            {(
              [
                ["ia", "Crear con IA", Sparkles],
                ["subir", "Subir diseño propio", Upload],
              ] as const
            ).map(([id, etiqueta, Icono]) => (
              <button key={id} type="button" onClick={() => setModo(id)} className={cn("inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-medium", modo === id ? "bg-card shadow-card" : "text-muted-foreground")}>
                <Icono className="size-4" aria-hidden /> {etiqueta}
              </button>
            ))}
          </div>
          {actual && (modo === "ia" ? <Generador key={actual.id} campana={actual} alTerminar={recargar} /> : <SubirDiseno key={actual.id} campana={actual} alTerminar={recargar} />)}
        </Card>
      )}

      <SeccionTitulo cuenta={datos?.lista.length}>Piezas de esta campaña</SeccionTitulo>
      {!datos ? (
        <Cargando />
      ) : datos.lista.length === 0 ? (
        <Card className="text-sm text-muted-foreground">Aún no hay piezas. Pide propuestas a la IA o sube un diseño arriba.</Card>
      ) : (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {datos.lista.map((p) => (
            <TarjetaPieza key={p.id} p={p} urls={datos.urls} pie={pieDe(legal, p)} alCambiar={recargar} />
          ))}
        </div>
      )}
    </>
  );
}

function Generador({ campana, alTerminar }: { campana: Campana; alTerminar: () => void }) {
  const [red, setRed] = useState<Red>(campana.redes[0] ?? "meta");
  const [tipo, setTipo] = useState<TipoPieza>(campana.audiencia?.formatos[0] ?? "imagen");
  const [formato, setFormato] = useState<Formato>(formatoInicial(campana.audiencia?.formatos[0] ?? "imagen", campana.redes[0] ?? "meta"));
  const [cantidad, setCantidad] = useState(3);
  const [indicacion, setIndicacion] = useState("");
  const [conImagen, setConImagen] = useState(true);
  const [trabajo, setTrabajo] = useState("");
  const [error, setError] = useState<string | null>(null);

  const proponer = async () => {
    setTrabajo("La IA está escribiendo…");
    setError(null);
    try {
      const nuevas = await proponerTextos({ campana_id: campana.id, red, formato, tipo, cantidad, indicacion: indicacion.trim() });
      setIndicacion("");
      alTerminar();
      // Las imágenes se crean una por una; si la cuenta de Gemini no lo permite, los textos ya quedaron guardados.
      const conFondo = conImagen ? nuevas.filter((x) => !bloqueada(x.verificacion)) : [];
      for (const [i, p] of conFondo.entries()) {
        setTrabajo(`Creando imagen ${i + 1} de ${conFondo.length}…`);
        await crearImagen(p.id);
        alTerminar();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudieron crear las propuestas.");
      alTerminar();
    }
    setTrabajo("");
  };

  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-4">
      <label className="text-sm font-medium">
        Tipo de pieza
        <select className={CAMPO} value={tipo} onChange={(e) => (setTipo(e.target.value as TipoPieza), setFormato(formatoInicial(e.target.value as TipoPieza, red)))}>
          {(Object.keys(TIPOS_PIEZA) as TipoPieza[]).map((t) => (
            <option key={t} value={t}>
              {t === "video" ? "Guion de video o reel" : TIPOS_PIEZA[t]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Red
        <select className={CAMPO} value={red} onChange={(e) => (setRed(e.target.value as Red), setFormato(formatoInicial(tipo, e.target.value as Red)))}>
          {campana.redes.map((r) => (
            <option key={r} value={r}>
              {REDES[r]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Formato
        <select className={CAMPO} value={formato} onChange={(e) => setFormato(e.target.value as Formato)}>
          {(Object.keys(FORMATOS) as Formato[]).map((f) => (
            <option key={f} value={f}>
              {FORMATOS[f].nombre} · {f}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Variantes
        <select className={CAMPO} value={cantidad} onChange={(e) => setCantidad(Number(e.target.value))}>
          {[2, 3, 4, 5, 6].map((n) => (
            <option key={n} value={n}>
              {n} ideas distintas
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium sm:col-span-4">
        Indicación para la IA (opcional)
        <input className={CAMPO} maxLength={300} value={indicacion} onChange={(e) => setIndicacion(e.target.value)} placeholder="Ej. destaca la evaluación gratuita" />
      </label>
      <label className="flex items-center gap-2 text-sm sm:col-span-4">
        <input type="checkbox" checked={conImagen} onChange={(e) => setConImagen(e.target.checked)} className="size-4 accent-[var(--primary)]" />
        Crear también la imagen de cada variante{tipo === "video" ? " (portada del reel)" : ""}
      </label>
      {tipo === "video" && <p className="text-xs text-muted-foreground sm:col-span-4">La IA escribe el guion toma por toma (qué se ve, texto en pantalla y voz) para grabarlo o editarlo. Después sube el video terminado en «Subir diseño propio» para revisarlo y aprobarlo.</p>}
      {error && <p className="text-sm text-risk sm:col-span-4">{error}</p>}
      <div className="sm:col-span-4">
        <Boton onClick={() => void proponer()} disabled={!!trabajo}>
          <Sparkles className="size-4" aria-hidden /> {trabajo || "Proponer con IA"}
        </Boton>
      </div>
    </div>
  );
}

function SubirDiseno({ campana, alTerminar }: { campana: Campana; alTerminar: () => void }) {
  const [tipo, setTipo] = useState<TipoPieza>("imagen");
  const [red, setRed] = useState<Red>(campana.redes[0] ?? "meta");
  const [formato, setFormato] = useState<Formato>(formatoInicial("imagen", campana.redes[0] ?? "meta"));
  const [archivos, setArchivos] = useState<File[]>([]);
  const [f, setF] = useState({ titular: "", texto: "", llamado: "Agenda tu evaluación" });
  const [trabajo, setTrabajo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const max = tipo === "carrusel" ? 10 : 1;

  // Vistas previas locales de los archivos elegidos; se liberan al cambiar la selección.
  const vistas = useMemo(() => archivos.map((a) => URL.createObjectURL(a)), [archivos]);
  useEffect(() => () => vistas.forEach((u) => URL.revokeObjectURL(u)), [vistas]);

  const elegir = (lista: FileList | null) => {
    setError(null);
    const nuevos = [...(lista ?? [])];
    const grande = nuevos.find((a) => a.size > MAX_ARCHIVO);
    if (grande) return setError(`«${grande.name}» pesa ${(grande.size / 1048576).toFixed(0)} MB; el máximo es 50 MB. Expórtalo más ligero.`);
    const ajeno = nuevos.find((a) => !ACEPTA[tipo].split(",").includes(a.type));
    if (ajeno) return setError(`«${ajeno.name}» no es un formato válido para ${TIPOS_PIEZA[tipo].toLowerCase()}.`);
    setArchivos((tipo === "carrusel" ? [...archivos, ...nuevos] : nuevos).slice(0, max));
  };

  const guardar = async () => {
    if (!archivos.length) return setError("Elige el archivo del diseño.");
    if (tipo === "carrusel" && archivos.length < 2) return setError("Un carrusel lleva de 2 a 10 imágenes.");
    if (!f.titular.trim()) return setError("Escribe el titular del anuncio.");
    setError(null);
    try {
      setTrabajo("Subiendo…");
      const textos = { titular: f.titular.trim(), texto: f.texto.trim(), llamado: f.llamado.trim() };
      const pieza = await subirDiseno({ campana_id: campana.id, red, formato, tipo, ...textos, verificacion: revisarTexto(`${textos.titular}\n${textos.texto}\n${textos.llamado}`) }, archivos);
      setTrabajo("La IA está revisando el diseño…");
      await revisarDiseno(pieza.id, await hojaDeRevision(archivos)).catch(() =>
        actualizarPieza(pieza.id, { verificacion: [...pieza.verificacion, { nivel: "advierte", regla: "No se pudo hacer la revisión visual con IA; usa «Revisar con IA» en la pieza", fragmento: "" }] }),
      );
      setArchivos([]);
      setF({ titular: "", texto: "", llamado: "Agenda tu evaluación" });
      alTerminar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir el diseño.");
    }
    setTrabajo("");
  };

  return (
    <div className="mt-5 grid gap-4 sm:grid-cols-3">
      <label className="text-sm font-medium">
        Tipo de pieza
        <select className={CAMPO} value={tipo} onChange={(e) => (setTipo(e.target.value as TipoPieza), setFormato(formatoInicial(e.target.value as TipoPieza, red)), setArchivos([]))}>
          {(Object.keys(TIPOS_PIEZA) as TipoPieza[]).map((t) => (
            <option key={t} value={t}>
              {TIPOS_PIEZA[t]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Red
        <select className={CAMPO} value={red} onChange={(e) => setRed(e.target.value as Red)}>
          {campana.redes.map((r) => (
            <option key={r} value={r}>
              {REDES[r]}
            </option>
          ))}
        </select>
      </label>
      <label className="text-sm font-medium">
        Formato
        <select className={CAMPO} value={formato} onChange={(e) => setFormato(e.target.value as Formato)}>
          {(Object.keys(FORMATOS) as Formato[]).map((x) => (
            <option key={x} value={x}>
              {FORMATOS[x].nombre} · {x}
            </option>
          ))}
        </select>
      </label>

      <div className="sm:col-span-3">
        <label className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed bg-muted/40 px-4 py-8 text-center text-sm hover:bg-muted">
          <Upload className="size-6 text-primary" aria-hidden />
          <span className="font-medium">{tipo === "carrusel" ? "Elige de 2 a 10 imágenes (en orden)" : tipo === "video" ? "Elige el video o reel" : "Elige la imagen"}</span>
          <span className="text-xs text-muted-foreground">
            {tipo === "video" ? "MP4, MOV o WEBM" : tipo === "imagen" ? "JPG, PNG, WEBP o GIF" : "JPG, PNG o WEBP"} · hasta 50 MB por archivo · tamaño ideal {FORMATOS[formato].ancho}×{FORMATOS[formato].alto}
          </span>
          <input type="file" className="sr-only" accept={ACEPTA[tipo]} multiple={tipo === "carrusel"} onChange={(e) => (elegir(e.target.files), (e.target.value = ""))} />
        </label>
        {vistas.length > 0 && (
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
            {archivos.map((a, i) => (
              <div key={vistas[i]} className="relative shrink-0">
                {a.type.startsWith("video/") ? (
                  <video src={vistas[i]} className="h-32 rounded-lg bg-black" controls muted playsInline />
                ) : (
                  // eslint-disable-next-line @next/next/no-img-element -- vista previa local del archivo elegido
                  <img src={vistas[i]} alt={a.name} className="h-32 rounded-lg object-cover" />
                )}
                <button type="button" aria-label={`Quitar ${a.name}`} onClick={() => setArchivos(archivos.filter((_, j) => j !== i))} className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-black/60 text-white">
                  <X className="size-3.5" aria-hidden />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      <label className="text-sm font-medium sm:col-span-2">
        Titular
        <input className={CAMPO} maxLength={120} value={f.titular} onChange={(e) => setF({ ...f, titular: e.target.value })} placeholder="Ej. Tu médico especialista, sin salir de casa" />
      </label>
      <label className="text-sm font-medium">
        Botón
        <input className={CAMPO} maxLength={40} value={f.llamado} onChange={(e) => setF({ ...f, llamado: e.target.value })} />
      </label>
      <label className="text-sm font-medium sm:col-span-3">
        Texto de la publicación
        <textarea className={cn(CAMPO, "h-24 py-2")} maxLength={600} value={f.texto} onChange={(e) => setF({ ...f, texto: e.target.value })} placeholder="El texto que acompaña al anuncio. El pie legal se agrega al copiarlo." />
      </label>
      {error && <p className="text-sm text-risk sm:col-span-3">{error}</p>}
      <div className="sm:col-span-3">
        <Boton onClick={() => void guardar()} disabled={!!trabajo}>
          <Upload className="size-4" aria-hidden /> {trabajo || "Subir y revisar con IA"}
        </Boton>
        <p className="mt-2 text-xs text-muted-foreground">La IA revisa la imagen, cada diapositiva o seis cuadros del video, y el texto que aparece en ellos, contra las reglas de COFEPRIS y de las redes.</p>
      </div>
    </div>
  );
}

/** Pieza compuesta (fondo, velo, titular, texto, botón y pie legal): la misma composición que el PNG final. */
function Composicion({ p, fondo, pie, titular, texto, llamado }: { p: Pieza; fondo: string | null; pie: string; titular: string; texto: string; llamado: string }) {
  const { ancho, alto } = FORMATOS[p.formato];
  return (
    <div className="relative overflow-hidden rounded-xl bg-[#4b0d1a] [container-type:inline-size]" style={{ aspectRatio: `${ancho} / ${alto}` }}>
      {/* eslint-disable-next-line @next/next/no-img-element -- imagen privada con URL firmada */}
      {fondo && <img src={fondo} alt="" className="absolute inset-0 size-full object-cover" />}
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-[#2b060f]/70 to-[#1e040a]/95" />
      <div className="absolute inset-0 flex flex-col justify-end p-[7cqw] text-[#f2f1ec]">
        <p className="font-serif text-[#e4c98f]" style={{ fontSize: "7.2cqw", lineHeight: 1.05 }}>
          {titular}
        </p>
        <p className="mt-[2cqw] line-clamp-4 opacity-90" style={{ fontSize: "3cqw", lineHeight: 1.4 }}>
          {texto}
        </p>
        {llamado && (
          <span className="mt-[3cqw] w-fit bg-[#f2f1ec] px-[4cqw] py-[1.6cqw] font-semibold tracking-wide text-[#4b0d1a] uppercase" style={{ fontSize: "2.6cqw" }}>
            {llamado}
          </span>
        )}
        <p className="mt-[3cqw] opacity-70" style={{ fontSize: "1.7cqw", lineHeight: 1.4 }}>
          {pie}
        </p>
      </div>
      {!fondo && <span className="absolute top-3 right-3 rounded-full bg-black/40 px-2 py-0.5 text-[11px] text-white">Sin imagen</span>}
    </div>
  );
}

function TarjetaPieza({ p, urls, pie, alCambiar }: { p: Pieza; urls: Record<string, string>; pie: string; alCambiar: () => void }) {
  const [editando, setEditando] = useState(false);
  const [f, setF] = useState({ titular: p.titular, texto: p.texto, llamado: p.llamado, escena: p.escena });
  const [trabajo, setTrabajo] = useState<"" | "imagen" | "guardando" | "descargando" | "revisando">("");
  const [error, setError] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const [vista, setVista] = useState(0);
  const graves = p.verificacion.filter((h) => h.nivel === "bloquea");
  const avisos = p.verificacion.filter((h) => h.nivel === "advierte");
  const fondo = p.imagen ? (urls[p.imagen] ?? null) : null;
  const subida = p.origen === "subida";
  const diapositivas = p.contenido.diapositivas ?? [];
  const guion = p.contenido.guion ?? [];
  const campos = subida ? (["titular", "texto", "llamado"] as const) : (["titular", "texto", "llamado", "escena"] as const);
  const total = subida ? p.archivos.length : diapositivas.length;
  const i = Math.min(vista, Math.max(0, total - 1));

  const correr = async (tipo: typeof trabajo, accion: () => Promise<unknown>) => {
    setTrabajo(tipo);
    setError(null);
    try {
      await accion();
      alCambiar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo completar la acción. Intenta de nuevo; si se repite, recarga la página.");
    }
    setTrabajo("");
  };
  const guardar = () =>
    correr("guardando", async () => {
      // Al editar se vuelven a revisar los textos y se conservan los hallazgos de la revisión visual.
      const visuales = p.verificacion.filter((h) => /^(Imagen:|Texto en la imagen:|La IA revisó)/.test(h.regla));
      const verificacion = [...revisarTexto(textoLeido({ ...p, ...f })), ...revisarTexto(f.escena).filter((h) => h.nivel === "bloquea").map((h) => ({ ...h, regla: `Escena: ${h.regla}` })), ...visuales];
      await actualizarPieza(p.id, { ...f, verificacion });
      setEditando(false);
    });
  const nombre = (extra = "", ext = "png") => `eleviamd-${p.red}-${p.formato.replace(":", "x")}-${p.id.slice(0, 6)}${extra}.${ext}`;
  const descargar = () =>
    correr("descargando", async () => {
      if (subida) {
        for (const [n, a] of p.archivos.entries()) {
          const r = await fetch(urls[a.ruta]);
          if (!r.ok) throw new Error("No se pudo descargar el archivo.");
          descargarBlob(await r.blob(), nombre(p.archivos.length > 1 ? `-${n + 1}` : "", a.nombre.split(".").pop() ?? "jpg"));
        }
      } else if (diapositivas.length) {
        for (const [n, d] of diapositivas.entries()) descargarBlob(await componerPieza({ ...p, titular: d.titular, texto: d.texto, llamado: n === diapositivas.length - 1 ? p.llamado : "" }, fondo, pie), nombre(`-${n + 1}`));
      } else {
        descargarBlob(await componerPieza(p, fondo, pie), nombre(guion.length ? "-portada" : ""));
        if (guion.length) {
          const txt = [`${p.titular}\n`, ...guion.map((t, n) => `Toma ${n + 1} (${t.segundos})\nSe ve: ${t.escena}\nTexto en pantalla: ${t.en_pantalla}\nVoz: ${t.voz}\n`), `Pie legal (en la descripción y al final del video): ${pie}`].join("\n");
          descargarBlob(new Blob([txt], { type: "text/plain" }), nombre("-guion", "txt"));
        }
      }
    });
  const copiar = async () => {
    await navigator.clipboard.writeText([p.titular, p.texto, pie].filter(Boolean).join("\n\n"));
    setCopiado(true);
  };

  // Vista previa según el tipo: diseño propio (foto, carrusel o video) o composición de la marca.
  let previa: React.ReactNode;
  if (subida) {
    const a = p.archivos[i];
    const url = a && urls[a.ruta];
    previa = (
      <div className="grid overflow-hidden rounded-xl bg-black" style={{ aspectRatio: `${FORMATOS[p.formato].ancho} / ${FORMATOS[p.formato].alto}` }}>
        {!url ? (
          <span className="place-self-center text-xs text-white/70">Archivo no disponible</span>
        ) : a.mime.startsWith("video/") ? (
          <video src={url} className="size-full object-contain" controls muted playsInline preload="metadata" />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- archivo privado con URL firmada
          <img src={url} alt={a.nombre} className="size-full object-contain" />
        )}
      </div>
    );
  } else if (diapositivas.length) previa = <Composicion p={p} fondo={fondo} pie={pie} titular={diapositivas[i].titular} texto={diapositivas[i].texto} llamado={i === diapositivas.length - 1 ? p.llamado : ""} />;
  else previa = <Composicion p={p} fondo={fondo} pie={pie} titular={p.titular} texto={p.texto} llamado={p.llamado} />;

  return (
    <Card className={cn("flex flex-col p-4", p.estado === "rechazada" && "opacity-60")}>
      {previa}
      {total > 1 && (
        <div className="mt-2 flex items-center justify-center gap-3 text-xs text-muted-foreground">
          <button type="button" aria-label="Anterior" disabled={i === 0} onClick={() => setVista(i - 1)} className="grid size-7 place-items-center rounded-full border disabled:opacity-40">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <span className="tabular-nums">
            {i + 1} de {total}
          </span>
          <button type="button" aria-label="Siguiente" disabled={i >= total - 1} onClick={() => setVista(i + 1)} className="grid size-7 place-items-center rounded-full border disabled:opacity-40">
            <ChevronRight className="size-4" aria-hidden />
          </button>
        </div>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
        <Badge tone={ESTADO[p.estado].tono}>{ESTADO[p.estado].etiqueta}</Badge>
        <Badge tone={subida ? "primary" : "neutral"}>{subida ? "Diseño propio" : "IA"}</Badge>
        <span>
          {TIPOS_PIEZA[p.tipo]} · {REDES[p.red]} · {p.formato}
        </span>
        {p.angulo && !subida && <span>· {p.angulo}</span>}
      </div>

      {(subida || diapositivas.length > 0 || guion.length > 0) && (
        <div className="mt-3 text-sm">
          <p className="font-semibold">{p.titular}</p>
          {p.texto && <p className="mt-1 line-clamp-4 text-muted-foreground">{p.texto}</p>}
        </div>
      )}
      {guion.length > 0 && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium">Guion del reel · {guion.length} tomas</summary>
          <ol className="mt-2 space-y-2">
            {guion.map((t, n) => (
              <li key={n} className="rounded-lg bg-muted p-2.5">
                <p className="text-xs font-semibold text-muted-foreground">
                  Toma {n + 1} · {t.segundos}
                </p>
                <p className="mt-0.5">{t.escena}</p>
                {t.en_pantalla && <p className="mt-1 text-xs">En pantalla: «{t.en_pantalla}»</p>}
                {t.voz && <p className="mt-0.5 text-xs text-muted-foreground">Voz: {t.voz}</p>}
              </li>
            ))}
          </ol>
        </details>
      )}

      <div className="mt-3 space-y-1.5 text-sm">
        {graves.length === 0 && avisos.length === 0 && (
          <p className="flex items-center gap-1.5 text-ok">
            <ShieldCheck className="size-4" aria-hidden /> El verificador no encontró problemas
          </p>
        )}
        {graves.map((h) => (
          <p key={h.regla} className="flex items-start gap-1.5 text-risk">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            <span>
              {h.regla}
              {h.fragmento && ` («${h.fragmento}»)`}
            </span>
          </p>
        ))}
        {avisos.map((h) => (
          <p key={h.regla} className="flex items-start gap-1.5 text-warn">
            <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden /> {h.regla}
          </p>
        ))}
      </div>

      {editando && (
        <div className="mt-3 space-y-2">
          {campos.map((k) => (
            <label key={k} className="block text-xs font-medium capitalize">
              {k === "escena" ? "Escena de la imagen" : k}
              <textarea className={cn(CAMPO, "h-auto min-h-10 py-2")} rows={k === "texto" || k === "escena" ? 3 : 1} value={f[k]} onChange={(e) => setF({ ...f, [k]: e.target.value })} />
            </label>
          ))}
        </div>
      )}

      {error && <p className="mt-2 text-sm text-risk">{error}</p>}

      <div className="mt-auto flex flex-wrap gap-2 pt-4">
        {p.estado === "borrador" && !editando && (
          <>
            {subida ? (
              <Boton variant="secondary" className="h-9" onClick={() => void correr("revisando", () => revisarSubida(p, urls))} disabled={!!trabajo}>
                <ScanEye className="size-4" aria-hidden /> {trabajo === "revisando" ? "Revisando…" : "Revisar con IA"}
              </Boton>
            ) : (
              <Boton variant="secondary" className="h-9" onClick={() => void correr("imagen", () => crearImagen(p.id))} disabled={!!trabajo}>
                <ImagePlus className="size-4" aria-hidden /> {trabajo === "imagen" ? "Creando…" : fondo ? "Otra imagen" : "Crear imagen"}
              </Boton>
            )}
            <Boton variant="ghost" className="h-9" onClick={() => setEditando(true)}>
              <Pencil className="size-4" aria-hidden /> Editar
            </Boton>
            <Boton className="h-9" disabled={bloqueada(p.verificacion) || !!trabajo} onClick={() => void correr("guardando", () => actualizarPieza(p.id, { estado: "aprobada" }))}>
              <Check className="size-4" aria-hidden /> Aprobar
            </Boton>
            <Boton variant="ghost" className="h-9" onClick={() => void correr("guardando", () => actualizarPieza(p.id, { estado: "rechazada" }))}>
              <X className="size-4" aria-hidden /> Descartar
            </Boton>
          </>
        )}
        {editando && (
          <>
            <Boton className="h-9" onClick={() => void guardar()} disabled={trabajo === "guardando"}>
              Guardar y revisar
            </Boton>
            <Boton variant="ghost" className="h-9" onClick={() => setEditando(false)}>
              Cancelar
            </Boton>
          </>
        )}
        {p.estado === "aprobada" && (
          <>
            <Boton className="h-9" onClick={() => void descargar()} disabled={!!trabajo}>
              <Download className="size-4" aria-hidden /> {trabajo === "descargando" ? "Preparando…" : subida ? "Descargar archivos" : diapositivas.length ? `Descargar ${diapositivas.length} PNG` : guion.length ? "Portada y guion" : "Descargar PNG"}
            </Boton>
            <Boton variant="secondary" className="h-9" onClick={() => void copiar()}>
              <ClipboardCopy className="size-4" aria-hidden /> {copiado ? "Copiado" : "Copiar texto con pie legal"}
            </Boton>
          </>
        )}
      </div>
    </Card>
  );
}
