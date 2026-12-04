"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, Check, ChevronDown, ImagePlus, RefreshCw, Sparkles, Timer, X } from "lucide-react";
import { prepararImagen } from "@/lib/composicion";
import { limpiarFondo } from "@/lib/escaneo-corporal";
import { Boton } from "@/components/kit";
import { subirFoto, type VistaFoto } from "@/lib/evolucion";
import { cn } from "@/lib/utils";

/**
 * Sesión de fotos guiada: tres posturas recomendadas (frente, perfil y espalda) para que el histórico sea comparable.
 * Cada postura se puede tomar con la cámara (dentro de la app, con silueta de guía y temporizador para tomarse la foto
 * uno mismo) o adjuntar desde la galería.
 */

type Postura = { vista: VistaFoto; titulo: string; indicacion: string };

export const POSTURAS: Postura[] = [
  { vista: "frente", titulo: "Frente", indicacion: "De frente a la cámara, pies a la altura de los hombros y brazos un poco separados del cuerpo." },
  { vista: "perfil", titulo: "Perfil", indicacion: "De lado (lado derecho a la cámara), postura natural, brazos relajados y mirada al frente." },
  { vista: "espalda", titulo: "Espalda", indicacion: "De espaldas a la cámara, misma posición de pies y brazos que en la foto de frente." },
];

const CONSEJOS = [
  "Toma tus fotos el mismo día de la semana, por la mañana y antes de desayunar.",
  "Usa ropa ajustada (la misma cada vez) para que se note el cambio de tu cuerpo.",
  "Fondo liso y buena luz de frente; evita contraluz y sombras fuertes.",
  "Cámara a la altura del ombligo, a 2 o 3 metros: que salgas de la cabeza a los pies.",
  "Postura relajada: no metas el abdomen ni te inclines.",
];

/** Silueta de referencia de cada postura (para la tarjeta y como guía dentro de la cámara). */
export function Silueta({ vista, className }: { vista: VistaFoto; className?: string }) {
  if (vista === "perfil")
    return (
      <svg viewBox="0 0 60 140" className={className} fill="currentColor" aria-hidden>
        <circle cx="31" cy="13" r="9" />
        <path d="M27 24h9c4 0 7 4 7 9l-1 22c0 4-1 7-2 10l-1 12h-14l-1-12c-1-4-2-8-2-12l1-20c0-5 1-9 4-9z" />
        <path d="M30 34c3 0 4 2 4 5l-1 30c0 2-3 2-3 0z" opacity=".55" />
        <path d="M24 76h15l-1 30 1 26c0 2-2 3-4 3h-3c-1 0-2-1-2-2l-1-26-2-12-1 12-1 26c0 1-1 2-2 2-2 0-2-1-2-3l1-26z" />
      </svg>
    );
  return (
    <svg viewBox="0 0 80 140" className={className} fill="currentColor" aria-hidden>
      <circle cx="40" cy="13" r="9" />
      <path d="M28 25h24c5 0 8 4 8 9l-2 24c0 4-2 8-2 12l-1 6H25l-1-6c0-4-2-8-2-12l-2-24c0-5 3-9 8-9z" />
      <path d="M20 30c-3 1-5 4-5 8l-3 28c0 3 4 3 5 1l4-26zM60 30c3 1 5 4 5 8l3 28c0 3-4 3-5 1l-4-26z" />
      <path d="M25 76h30l-1 30 1 26c0 2-2 3-4 3h-3c-2 0-3-1-3-3l-3-44-3 44c0 2-1 3-3 3h-3c-2 0-4-1-4-3l1-26z" />
      {vista === "espalda" && <path d="M40 27v46" stroke="currentColor" strokeWidth="1.2" opacity=".35" fill="none" />}
    </svg>
  );
}

export function PosturasGuiadas({ pacienteId, fecha, nota, pesoKg, alSubir }: { pacienteId: string; fecha: string; nota: string; pesoKg: number | null; alSubir: (vista: VistaFoto) => void }) {
  // Foto recién tomada o elegida: antes de guardarla se revisa (y se puede limpiar el fondo).
  const [revisar, setRevisar] = useState<{ vista: VistaFoto; archivo: File } | null>(null);
  const [subiendo, setSubiendo] = useState<VistaFoto | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [camara, setCamara] = useState<VistaFoto | null>(null);
  const galeria = useRef<HTMLInputElement>(null);
  // Cámara del sistema (respaldo si el navegador no deja usar la cámara dentro de la app).
  const camaraSistema = useRef<HTMLInputElement>(null);
  const [vistaGaleria, setVistaGaleria] = useState<VistaFoto>("frente");

  // Aviso de la última foto guardada; las tarjetas vuelven a quedar listas para la siguiente.
  const [guardada, setGuardada] = useState<string | null>(null);

  const subir = async (vista: VistaFoto, archivo: File) => {
    setSubiendo(vista);
    setError(null);
    setGuardada(null);
    try {
      await subirFoto({ pacienteId, archivo, fecha, vista, nota, pesoKg });
      const nombre = POSTURAS.find((p) => p.vista === vista)?.titulo.toLowerCase() ?? "la foto";
      setGuardada(`Listo: guardamos tu foto de ${nombre} del ${new Date(`${fecha}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" })}${pesoKg ? ` (${pesoKg} kg)` : ""}. La ves abajo, en tu historial.`);
      alSubir(vista);
    } catch {
      setError("No se pudo subir la foto. Revisa tu conexión e intenta de nuevo.");
    } finally {
      setSubiendo(null);
    }
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">Posturas recomendadas</p>
      </div>
      {guardada && (
        <p className="mt-3 flex items-start gap-2 rounded-xl bg-ok-soft px-4 py-3 text-sm text-ok">
          <Check className="mt-0.5 size-4 shrink-0" aria-hidden /> {guardada}
        </p>
      )}
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        {POSTURAS.map((p) => {
          return (
            <div key={p.vista} className="flex flex-col rounded-2xl border bg-card p-4">
              <div className="flex items-start gap-3">
                <div className="relative grid h-24 w-16 shrink-0 place-items-center overflow-hidden rounded-xl bg-muted/60">
                  <Silueta vista={p.vista} className="h-20 text-primary/35" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold">{p.titulo}</p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{p.indicacion}</p>
                </div>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={subiendo !== null}
                  onClick={() => {
                    if (typeof navigator.mediaDevices?.getUserMedia === "function") return setCamara(p.vista);
                    setVistaGaleria(p.vista);
                    camaraSistema.current?.click();
                  }} className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-primary px-2 text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-60">
                  <Camera className="size-4" aria-hidden /> {subiendo === p.vista ? "Subiendo…" : "Tomar foto"}
                </button>
                <button
                  type="button"
                  disabled={subiendo !== null}
                  onClick={() => {
                    setVistaGaleria(p.vista);
                    galeria.current?.click();
                  }}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border bg-card px-2 text-sm font-semibold hover:border-primary/40 disabled:opacity-60"
                >
                  <ImagePlus className="size-4" aria-hidden /> Adjuntar
                </button>
              </div>
            </div>
          );
        })}
      </div>
      <button
        type="button"
        disabled={subiendo !== null}
        onClick={() => {
          setVistaGaleria("otra");
          galeria.current?.click();
        }}
        className="mt-3 text-sm font-semibold text-primary disabled:opacity-60"
      >
        + Adjuntar otra foto (detalle, comparación de ropa, etc.)
      </button>
      <input
        ref={galeria}
        type="file"
        accept="image/*"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setRevisar({ vista: vistaGaleria, archivo: f });
        }}
      />
      <input
        ref={camaraSistema}
        type="file"
        accept="image/*"
        capture="environment"
        className="sr-only"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) setRevisar({ vista: vistaGaleria, archivo: f });
        }}
      />
      {error && <p className="mt-2 text-sm text-risk">{error}</p>}

      <details className="group mt-4 rounded-xl bg-muted/50">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 text-sm font-semibold">
          Cómo tomar fotos que se puedan comparar
          <ChevronDown className="size-4 shrink-0 transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <ul className="list-disc space-y-1 px-4 pb-4 pl-8 text-sm text-muted-foreground">
          {CONSEJOS.map((c) => (
            <li key={c}>{c}</li>
          ))}
        </ul>
      </details>

      {revisar && (
        <RevisarFoto
          archivo={revisar.archivo}
          titulo={POSTURAS.find((p) => p.vista === revisar.vista)?.titulo ?? "Otra foto"}
          alCancelar={() => setRevisar(null)}
          alGuardar={(f) => {
            const v = revisar.vista;
            setRevisar(null);
            void subir(v, f);
          }}
        />
      )}
      {camara && (
        <CamaraGuiada
          postura={POSTURAS.find((p) => p.vista === camara)!}
          alCerrar={() => setCamara(null)}
          alTomar={(f) => {
            const v = camara;
            setCamara(null);
            setRevisar({ vista: v, archivo: f });
          }}
          alUsarSistema={() => {
            setVistaGaleria(camara);
            setCamara(null);
            camaraSistema.current?.click();
          }}
        />
      )}
    </div>
  );
}

/** Cámara a pantalla completa con la silueta de la postura encima y temporizador (3 o 10 s) para tomarse la foto solo. */
function CamaraGuiada({ postura, alCerrar, alTomar, alUsarSistema }: { postura: Postura; alCerrar: () => void; alTomar: (f: File) => void; alUsarSistema: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  const [frontal, setFrontal] = useState(false);
  const [temporizador, setTemporizador] = useState<0 | 3 | 10>(10);
  const [cuenta, setCuenta] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let flujo: MediaStream | null = null;
    let vigente = true;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: frontal ? "user" : "environment", width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false })
      .then((s) => {
        if (!vigente) return s.getTracks().forEach((t) => t.stop());
        flujo = s;
        if (video.current) {
          video.current.srcObject = s;
          void video.current.play().catch(() => {});
        }
      })
      .catch(() => vigente && setError("No pudimos abrir la cámara aquí. Revisa el permiso de cámara de tu navegador o usa la cámara de tu teléfono."));
    return () => {
      vigente = false;
      flujo?.getTracks().forEach((t) => t.stop());
    };
  }, [frontal]);

  const disparar = () => {
    const v = video.current;
    if (!v || !v.videoWidth) return;
    const lienzo = document.createElement("canvas");
    lienzo.width = v.videoWidth;
    lienzo.height = v.videoHeight;
    lienzo.getContext("2d")!.drawImage(v, 0, 0);
    lienzo.toBlob((b) => b && alTomar(new File([b], `${postura.vista}.jpg`, { type: "image/jpeg" })), "image/jpeg", 0.9);
  };

  // Cuenta regresiva del temporizador.
  useEffect(() => {
    if (cuenta === null) return;
    if (cuenta === 0) {
      disparar();
      return;
    }
    const t = setTimeout(() => setCuenta(cuenta - 1), 1000);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo depende del segundo en curso
  }, [cuenta]);

  // Se monta en <body>: dentro de la página, la animación de entrada (transform) impediría ocupar toda la pantalla.
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Foto de ${postura.titulo}`} className="fixed inset-0 z-[60] flex flex-col bg-black text-white">
      <div className="flex items-center justify-between gap-3 px-4 py-3">
        <div>
          <p className="font-semibold">Foto de {postura.titulo.toLowerCase()}</p>
          <p className="text-xs text-white/70">{postura.indicacion}</p>
        </div>
        <button type="button" aria-label="Cerrar cámara" onClick={alCerrar} className="grid size-10 shrink-0 place-items-center rounded-full bg-white/10">
          <X className="size-5" aria-hidden />
        </button>
      </div>
      <div className="relative min-h-0 flex-1">
        <video ref={video} playsInline muted className={cn("size-full object-contain", frontal && "-scale-x-100")} />
        {/* Silueta de guía: acomódate dentro de ella, de la cabeza a los pies. */}
        <div className="pointer-events-none absolute inset-0 grid place-items-center">
          <Silueta vista={postura.vista} className="h-[78%] text-white/25" />
        </div>
        {cuenta !== null && cuenta > 0 && <div className="pointer-events-none absolute inset-0 grid place-items-center font-heading text-9xl font-medium drop-shadow-lg">{cuenta}</div>}
        {error && (
          <div className="absolute inset-x-4 top-4 rounded-xl bg-black/75 p-4 text-center text-sm">
            <p>{error}</p>
            <button type="button" onClick={alUsarSistema} className="mt-3 inline-flex h-10 items-center gap-2 rounded-xl bg-white px-4 font-semibold text-black">
              <Camera className="size-4" aria-hidden /> Usar la cámara del teléfono
            </button>
          </div>
        )}
      </div>
      <div className="flex items-center justify-between gap-3 px-6 py-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
        <button
          type="button"
          onClick={() => setTemporizador(temporizador === 10 ? 3 : temporizador === 3 ? 0 : 10)}
          className="inline-flex h-11 min-w-24 items-center justify-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-semibold"
          aria-label="Temporizador"
        >
          <Timer className="size-4" aria-hidden /> {temporizador ? `${temporizador} s` : "Sin"}
        </button>
        <button
          type="button"
          aria-label="Tomar foto"
          disabled={Boolean(error) || cuenta !== null}
          onClick={() => (temporizador ? setCuenta(temporizador) : disparar())}
          className="grid size-18 place-items-center rounded-full border-4 border-white disabled:opacity-40"
        >
          <span className="size-14 rounded-full bg-white" />
        </button>
        <button type="button" onClick={() => setFrontal(!frontal)} className="inline-flex h-11 min-w-24 items-center justify-center gap-1.5 rounded-full bg-white/10 px-3 text-sm font-semibold" aria-label="Cambiar de cámara">
          <RefreshCw className="size-4" aria-hidden /> Girar
        </button>
      </div>
      {cuenta !== null && (
        <div className="absolute inset-x-0 bottom-28 text-center">
          <Boton variant="secondary" onClick={() => setCuenta(null)}>
            Cancelar temporizador
          </Boton>
        </div>
      )}
    </div>,
    document.body,
  );
}

const FONDOS = [
  { id: "#f3eee7", nombre: "Marfil" },
  { id: "#ffffff", nombre: "Blanco" },
  { id: "#d9d6d2", nombre: "Gris" },
];

/**
 * Revisión de la foto antes de guardarla. "Limpiar fondo" quita el baño, la recámara, etc. con IA que corre en el
 * propio dispositivo (la foto no se envía a ningún servicio externo).
 */
function RevisarFoto({ archivo, titulo, alCancelar, alGuardar }: { archivo: File; titulo: string; alCancelar: () => void; alGuardar: (f: File) => void }) {
  const [original, setOriginal] = useState<{ lienzo: HTMLCanvasElement; url: string } | null>(null);
  const [limpias, setLimpias] = useState<Record<string, { lienzo: HTMLCanvasElement; url: string }>>({});
  const [modo, setModo] = useState<"original" | "limpia">("original");
  const [fondo, setFondo] = useState(FONDOS[0].id);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    void prepararImagen(archivo, 1600)
      .then(({ lienzo }) => vigente && setOriginal({ lienzo, url: lienzo.toDataURL("image/jpeg", 0.9) }))
      .catch(() => vigente && setError("No pudimos abrir esta imagen. Intenta con otra."));
    return () => {
      vigente = false;
    };
  }, [archivo]);

  const limpiar = async (color: string) => {
    setFondo(color);
    setModo("limpia");
    setError(null);
    if (limpias[color] || !original) return;
    setProcesando(true);
    try {
      const r = await limpiarFondo(original.lienzo, color);
      if (!r) {
        setModo("original");
        setError("No encontramos a una persona de cuerpo completo en la foto, así que no pudimos limpiar el fondo.");
      } else setLimpias((l) => ({ ...l, [color]: { lienzo: r, url: r.toDataURL("image/jpeg", 0.9) } }));
    } catch {
      setModo("original");
      setError("No se pudo limpiar el fondo en este dispositivo. Puedes guardar la foto original.");
    } finally {
      setProcesando(false);
    }
  };

  const actual = modo === "limpia" ? limpias[fondo] : original;
  const guardar = () => {
    const lienzo = actual?.lienzo;
    if (!lienzo) return;
    lienzo.toBlob((b) => b && alGuardar(new File([b], "seguimiento.jpg", { type: "image/jpeg" })), "image/jpeg", 0.9);
  };

  // Ventana compacta y centrada: la foto siempre se ve completa (alto máximo según la pantalla).
  return createPortal(
    <div role="dialog" aria-modal="true" aria-label={`Revisar foto de ${titulo}`} className="fixed inset-0 z-[60] grid place-items-center bg-black/70 p-4" onClick={alCancelar}>
      <div className="flex max-h-[94dvh] w-full max-w-sm flex-col rounded-2xl bg-card p-4 text-foreground shadow-elevated" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <p className="font-semibold">Revisa tu foto · {titulo}</p>
          <button type="button" aria-label="Cancelar" onClick={alCancelar} className="grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-muted">
            <X className="size-4" aria-hidden />
          </button>
        </div>

        <div className="relative mt-3 grid min-h-40 place-items-center overflow-hidden rounded-xl bg-muted/60">
          {actual ? (
            // eslint-disable-next-line @next/next/no-img-element -- vista previa local (data URL)
            <img src={actual.url} alt={`Foto de ${titulo}`} className="block max-h-[55dvh] w-auto max-w-full object-contain" />
          ) : (
            <p className="p-6 text-center text-sm text-muted-foreground">{error ?? "Abriendo foto…"}</p>
          )}
          {procesando && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 bg-card/80 px-6 text-center">
              <p className="flex items-center gap-2 text-sm font-semibold">
                <Sparkles className="size-4 animate-pulse text-gold" aria-hidden /> Limpiando el fondo…
              </p>
              <p className="text-xs text-muted-foreground">La primera vez tarda unos segundos.</p>
            </div>
          )}
        </div>

        {error && actual && <p className="mt-3 rounded-xl bg-warn-soft px-3 py-2 text-xs text-warn">{error}</p>}

        <div className="mt-3 grid grid-cols-2 gap-1 rounded-xl bg-muted p-1" role="group" aria-label="Versión de la foto">
          <button type="button" aria-pressed={modo === "original"} onClick={() => setModo("original")} className={cn("h-9 rounded-lg text-sm font-semibold", modo === "original" ? "bg-card shadow-sm" : "text-muted-foreground")}>
            Original
          </button>
          <button type="button" aria-pressed={modo === "limpia"} disabled={!original || procesando} onClick={() => void limpiar(fondo)} className={cn("inline-flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold disabled:opacity-50", modo === "limpia" ? "bg-card shadow-sm" : "text-muted-foreground")}>
            <Sparkles className="size-4 text-gold" aria-hidden /> Sin fondo (IA)
          </button>
        </div>
        {modo === "limpia" && (
          <div className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
            Fondo:
            {FONDOS.map((f) => (
              <button key={f.id} type="button" disabled={procesando} onClick={() => void limpiar(f.id)} aria-label={`Fondo ${f.nombre}`} aria-pressed={fondo === f.id} className={cn("size-6 rounded-full border-2", fondo === f.id ? "border-primary" : "border-border")} style={{ background: f.id }} />
            ))}
          </div>
        )}
        <p className="mt-2 text-[11px] leading-snug text-muted-foreground">La IA trabaja en tu dispositivo: la foto no se envía a ningún servicio externo.</p>

        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={alCancelar} className="h-11 rounded-xl border text-sm font-semibold hover:bg-muted">
            Descartar
          </button>
          <button type="button" disabled={!actual || procesando} onClick={guardar} className="h-11 rounded-xl bg-primary text-sm font-semibold text-primary-foreground hover:bg-primary/90 disabled:opacity-50">
            Guardar foto
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
