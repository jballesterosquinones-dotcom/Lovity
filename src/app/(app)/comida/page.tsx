"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CircleCheck, CircleAlert, ImageUp, Lock, RotateCcw, Trash2, TriangleAlert, X } from "lucide-react";
import { Badge, Boton, BotonLink, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { analizarFoto, borrarAnalisis, escalar, historialComida, prepararFoto, SinPlan, type AnalisisComida, type RegistroComida } from "@/lib/comida";
import { miPlan } from "@/lib/tienda";
import { cn } from "@/lib/utils";

const SEMAFORO = {
  verde: { tono: "ok", texto: "Buena elección", icono: CircleCheck },
  amarillo: { tono: "warn", texto: "Con moderación", icono: CircleAlert },
  rojo: { tono: "risk", texto: "Poco recomendable para tu objetivo", icono: TriangleAlert },
} as const;
const PORCIONES = [0.5, 1, 1.5, 2];
const fechaHora = (d: string) => new Date(d).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });

export default function ComidaPage() {
  const [socio, setSocio] = useState<boolean | null>(null);
  const [historial, setHistorial] = useState<RegistroComida[]>([]);
  const [camara, setCamara] = useState(false);
  const [vista, setVista] = useState<string | null>(null);
  const [preparada, setPreparada] = useState<{ foto: string; miniatura: string } | null>(null);
  const [nota, setNota] = useState("");
  const [analizando, setAnalizando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actual, setActual] = useState<RegistroComida | null>(null);
  const [abierto, setAbierto] = useState<string | null>(null);
  const archivo = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let vigente = true;
    void miPlan().then(async (p) => {
      if (!vigente) return;
      setSocio(!!p);
      if (p) {
        const h = await historialComida().catch(() => []);
        if (vigente) setHistorial(h);
      }
    });
    return () => {
      vigente = false;
    };
  }, []);

  const reiniciar = () => {
    setVista(null);
    setPreparada(null);
    setActual(null);
    setNota("");
    setError(null);
  };

  const usarFoto = async (origen: Blob | HTMLVideoElement) => {
    setError(null);
    try {
      const { foto, miniatura, vista } = await prepararFoto(origen);
      setVista(vista);
      setPreparada({ foto, miniatura });
      setActual(null);
    } catch {
      setError("No pudimos leer esa imagen. Prueba con otra foto (JPG o PNG).");
    }
  };

  const analizar = async () => {
    if (!preparada) return;
    setAnalizando(true);
    setError(null);
    try {
      const r = await analizarFoto(preparada.foto, preparada.miniatura, nota.trim());
      r.url = vista ?? undefined;
      setActual(r);
      setHistorial((h) => [r, ...h]);
    } catch (e) {
      if (e instanceof SinPlan) setSocio(false);
      setError(e instanceof Error ? e.message : "No se pudo analizar la foto.");
    } finally {
      setAnalizando(false);
    }
  };

  if (socio === null) return <Cargando />;

  if (!socio)
    return (
      <>
        <PageHeader eyebrow="Nutrición" title="Analiza tu comida" description="Toma una foto de tu plato o bebida y conoce al instante sus calorías, proteína y más." />
        <Card className="mx-auto max-w-xl text-center">
          <span className="mx-auto grid size-14 place-items-center rounded-2xl bg-primary-soft text-primary">
            <Lock className="size-7" aria-hidden />
          </span>
          <h2 className="mt-4 font-heading text-2xl font-medium">Exclusivo para socios</h2>
          <p className="mt-2 text-sm text-muted-foreground">
            El análisis de comida por foto está incluido en los planes Bienestar y belleza, Control de peso y diabetes, y Salud integral. Con la cámara de tu celular o computadora sabrás
            cuántas calorías, proteína, carbohidratos y grasa tiene lo que comes, con consejos según tus metas.
          </p>
          <BotonLink href="/membresia" className="mt-6">
            Ver planes
          </BotonLink>
        </Card>
      </>
    );

  return (
    <>
      <PageHeader eyebrow="Nutrición" title="Analiza tu comida" description="Toma una foto de tu plato o bebida y te decimos sus calorías, proteína, carbohidratos, grasa y más, con consejos según tus metas." />

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
        <Card className="flex flex-col gap-4">
          {camara ? (
            <CamaraEnVivo
              alCapturar={(video) => {
                void usarFoto(video).then(() => setCamara(false));
              }}
              alCerrar={() => setCamara(false)}
              alFallar={(m) => {
                setCamara(false);
                setError(m);
              }}
            />
          ) : vista ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL)
            <img src={vista} alt="Foto de tu comida" className="aspect-[4/3] w-full rounded-xl object-cover" />
          ) : (
            <div className="grid aspect-[4/3] w-full place-items-center rounded-xl border-2 border-dashed border-border bg-muted/40 p-6 text-center">
              <div>
                <Camera className="mx-auto size-10 text-primary/60" aria-hidden />
                <p className="mt-3 text-sm text-muted-foreground">Encuadra todo el plato desde arriba, con buena luz. Si hay algo que no se ve (aceite, azúcar, aderezo), escríbelo abajo.</p>
              </div>
            </div>
          )}

          <input
            ref={archivo}
            type="file"
            accept="image/*"
            capture="environment"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = "";
              if (f) void usarFoto(f);
            }}
          />

          {!camara && (
            <div className="flex flex-wrap gap-3">
              {typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia && (
                <Boton onClick={() => setCamara(true)}>
                  <Camera className="size-4" aria-hidden /> {vista ? "Tomar otra" : "Abrir cámara"}
                </Boton>
              )}
              <Boton variant="secondary" onClick={() => archivo.current?.click()}>
                <ImageUp className="size-4" aria-hidden /> Subir o tomar foto
              </Boton>
              {vista && (
                <Boton variant="ghost" onClick={reiniciar}>
                  <RotateCcw className="size-4" aria-hidden /> Empezar de nuevo
                </Boton>
              )}
            </div>
          )}

          {preparada && !actual && (
            <>
              <label className="text-sm">
                ¿Algo que la foto no muestre? <span className="text-muted-foreground">(opcional)</span>
                <input
                  className="mt-1 block h-11 w-full rounded-xl border border-input bg-card px-3"
                  maxLength={200}
                  placeholder="Ej. tortillas de maíz, refresco sin azúcar, frito en aceite de oliva"
                  value={nota}
                  onChange={(e) => setNota(e.target.value)}
                />
              </label>
              <Boton onClick={() => void analizar()} disabled={analizando} className="h-12 text-base">
                {analizando ? "Analizando tu comida…" : "Analizar"}
              </Boton>
            </>
          )}
          {error && <p className="text-sm text-risk">{error}</p>}
        </Card>

        <div>
          {actual ? (
            <Resultado analisis={actual.resultado} />
          ) : (
            <Card className="h-full text-sm text-muted-foreground">
              <p className="font-semibold text-foreground">Cómo funciona</p>
              <ol className="mt-3 list-decimal space-y-2 pl-5">
                <li>Toma la foto con la cámara de tu celular o computadora, o sube una que ya tengas.</li>
                <li>Agrega una nota si hay ingredientes que no se ven.</li>
                <li>Recibe calorías, proteína, carbohidratos, grasa, fibra, azúcar y sodio, con un semáforo según tus metas y condiciones.</li>
              </ol>
              <p className="mt-4 text-xs">Es una estimación hecha con inteligencia artificial a partir de la foto; puede variar alrededor de 20%. No sustituye la indicación de tu médico o nutriólogo.</p>
            </Card>
          )}
        </div>
      </div>

      {historial.length > 0 && (
        <section className="mt-10">
          <SeccionTitulo cuenta={historial.length}>Tus análisis</SeccionTitulo>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {historial.map((h) => {
              const s = SEMAFORO[h.resultado.semaforo];
              return (
                <Card key={h.id} className="overflow-hidden p-0">
                  <button type="button" className="flex w-full gap-3 p-3 text-left hover:bg-muted/50" onClick={() => setAbierto(abierto === h.id ? null : h.id)} aria-expanded={abierto === h.id}>
                    {h.url ? (
                      // eslint-disable-next-line @next/next/no-img-element -- miniatura privada con URL firmada
                      <img src={h.url} alt="" className="size-20 shrink-0 rounded-lg object-cover" loading="lazy" />
                    ) : (
                      <span className="grid size-20 shrink-0 place-items-center rounded-lg bg-muted text-muted-foreground">
                        <Camera className="size-6" aria-hidden />
                      </span>
                    )}
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{h.resultado.platillo}</span>
                      <span className="block text-sm tabular-nums">
                        {Math.round(h.resultado.totales.calorias)} kcal · {Math.round(h.resultado.totales.proteina_g)} g proteína
                      </span>
                      <span className="block text-xs text-muted-foreground">{fechaHora(h.creado)}</span>
                      <Badge tone={s.tono} className="mt-1">
                        {s.texto}
                      </Badge>
                    </span>
                  </button>
                  {abierto === h.id && (
                    <div className="border-t p-3">
                      <Resultado analisis={h.resultado} compacto />
                      <button
                        type="button"
                        className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-risk"
                        onClick={async () => {
                          await borrarAnalisis(h).catch(() => {});
                          setHistorial((x) => x.filter((y) => y.id !== h.id));
                          if (actual?.id === h.id) reiniciar();
                        }}
                      >
                        <Trash2 className="size-3.5" aria-hidden /> Borrar análisis y foto
                      </button>
                    </div>
                  )}
                </Card>
              );
            })}
          </div>
        </section>
      )}
    </>
  );
}

/** Vista de la cámara en vivo (computadora o celular) con botón para capturar. */
function CamaraEnVivo({ alCapturar, alCerrar, alFallar }: { alCapturar: (v: HTMLVideoElement) => void; alCerrar: () => void; alFallar: (mensaje: string) => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [listo, setListo] = useState(false);
  // La función de error puede cambiar en cada render; la cámara solo se abre una vez.
  const fallar = useRef(alFallar);
  useEffect(() => {
    fallar.current = alFallar;
  });

  useEffect(() => {
    let flujo: MediaStream | null = null;
    let vigente = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: { ideal: "environment" }, width: { ideal: 1600 }, height: { ideal: 1200 } }, audio: false })
      .then((s) => {
        if (!vigente) return s.getTracks().forEach((t) => t.stop());
        flujo = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play();
        }
      })
      .catch(() => fallar.current("No pudimos abrir la cámara. Revisa que el navegador tenga permiso o usa «Subir o tomar foto»."));
    return () => {
      vigente = false;
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-xl bg-black">
      <video ref={video} playsInline muted onLoadedData={() => setListo(true)} className="aspect-[4/3] w-full object-cover" />
      <button type="button" onClick={alCerrar} aria-label="Cerrar cámara" className="absolute top-3 right-3 grid size-9 place-items-center rounded-full bg-black/50 text-white">
        <X className="size-5" aria-hidden />
      </button>
      <button
        type="button"
        disabled={!listo}
        onClick={() => video.current && alCapturar(video.current)}
        aria-label="Tomar foto"
        className="absolute bottom-4 left-1/2 size-16 -translate-x-1/2 rounded-full border-4 border-white bg-white/30 backdrop-blur transition hover:bg-white/50 disabled:opacity-40"
      />
    </div>
  );
}

/** Resultado del análisis: totales (ajustables por porción), semáforo, consejo y desglose por alimento. */
function Resultado({ analisis: a, compacto = false }: { analisis: AnalisisComida; compacto?: boolean }) {
  const [porcion, setPorcion] = useState(1);
  const t = escalar(a.totales, porcion);
  const s = SEMAFORO[a.semaforo];
  const Icono = s.icono;
  const kcalMacro = { proteina: t.proteina_g * 4, carbohidratos: t.carbohidratos_g * 4, grasa: t.grasa_g * 9 };
  const totalMacro = kcalMacro.proteina + kcalMacro.carbohidratos + kcalMacro.grasa || 1;
  const pct = (k: keyof typeof kcalMacro) => `${Math.round((kcalMacro[k] / totalMacro) * 100)}% de las calorías`;
  const datos: [string, string, string?][] = [
    ["Proteína", `${t.proteina_g} g`, pct("proteina")],
    ["Carbohidratos", `${t.carbohidratos_g} g`, pct("carbohidratos")],
    ["Grasa", `${t.grasa_g} g`, pct("grasa")],
    ["Fibra", `${t.fibra_g} g`],
    ["Azúcar", `${t.azucar_g} g`],
    ["Sodio", `${Math.round(a.sodio_mg * porcion)} mg`],
  ];

  const contenido = (
    <>
      {!compacto && (
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-muted-foreground">Lo que vemos</p>
            <h2 className="font-heading text-2xl font-medium">{a.platillo}</h2>
          </div>
          <Badge tone={a.confianza === "alta" ? "ok" : a.confianza === "media" ? "neutral" : "warn"}>Confianza {a.confianza}</Badge>
        </div>
      )}

      <div className={cn("flex flex-wrap items-end justify-between gap-4", !compacto && "mt-5")}>
        <p>
          <span className="font-heading text-5xl font-medium tabular-nums">{Math.round(t.calorias)}</span>
          <span className="ml-2 text-muted-foreground">kcal</span>
        </p>
        <div className="flex gap-1 rounded-full bg-muted p-1" role="group" aria-label="Cuánto comiste">
          {PORCIONES.map((p) => (
            <button key={p} type="button" aria-pressed={porcion === p} onClick={() => setPorcion(p)} className={cn("h-8 rounded-full px-3 text-xs font-semibold", porcion === p ? "bg-card text-foreground shadow-card" : "text-muted-foreground")}>
              {p === 1 ? "Lo de la foto" : `×${p}`}
            </button>
          ))}
        </div>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {datos.map(([etiqueta, valor, nota]) => (
          <div key={etiqueta} className="rounded-xl bg-muted/60 p-3">
            <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
            <dd className="text-lg font-semibold tabular-nums">{valor}</dd>
            {nota && <dd className="text-[11px] text-muted-foreground">{nota}</dd>}
          </div>
        ))}
      </dl>

      <div className="mt-4 rounded-xl border p-4">
        <p className="flex items-center gap-2 font-semibold">
          <Icono className={cn("size-5", s.tono === "ok" ? "text-ok" : s.tono === "warn" ? "text-warn" : "text-risk")} aria-hidden /> {s.texto}
          <span className="text-xs font-normal text-muted-foreground">· índice glucémico {a.indice_glucemico}</span>
        </p>
        {a.comentario && <p className="mt-2 text-sm">{a.comentario}</p>}
        {a.sugerencias.length > 0 && (
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {a.sugerencias.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
      </div>

      <details className="mt-4" open={!compacto}>
        <summary className="cursor-pointer text-sm font-semibold">Desglose por alimento</summary>
        <div className="mt-2 overflow-x-auto">
          <table className="w-full min-w-[480px] text-sm tabular-nums">
            <thead className="text-left text-xs text-muted-foreground">
              <tr>
                <th className="py-2 font-medium">Alimento</th>
                <th className="py-2 text-right font-medium">Porción</th>
                <th className="py-2 text-right font-medium">kcal</th>
                <th className="py-2 text-right font-medium">Prot.</th>
                <th className="py-2 text-right font-medium">Carb.</th>
                <th className="py-2 text-right font-medium">Grasa</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {a.alimentos.map((x, i) => (
                <tr key={`${x.nombre}-${i}`}>
                  <td className="py-2">{x.nombre}</td>
                  <td className="py-2 text-right text-muted-foreground">{x.porcion || `${Math.round(x.gramos * porcion)} g`}</td>
                  <td className="py-2 text-right">{Math.round(x.calorias * porcion)}</td>
                  <td className="py-2 text-right">{Math.round(x.proteina_g * porcion)} g</td>
                  <td className="py-2 text-right">{Math.round(x.carbohidratos_g * porcion)} g</td>
                  <td className="py-2 text-right">{Math.round(x.grasa_g * porcion)} g</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
      {!compacto && <p className="mt-3 text-xs text-muted-foreground">Estimación con inteligencia artificial; puede variar alrededor de 20%. No sustituye la indicación de tu médico o nutriólogo.</p>}
    </>
  );
  return compacto ? <div>{contenido}</div> : <Card>{contenido}</Card>;
}
