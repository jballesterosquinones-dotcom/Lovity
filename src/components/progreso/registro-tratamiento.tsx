"use client";

import { useState } from "react";
import { CalendarCheck, Check, Clock, TriangleAlert } from "lucide-react";
import { Boton } from "@/components/kit";
import { USO_PEPTIDOS } from "@/data/uso-peptidos";
import { fechaLarga, hoyISO } from "@/lib/calculos";
import {
  calendarioAplicaciones,
  dosisActual,
  EFECTOS,
  etapaEsquema,
  intervaloDias,
  proximaAplicacion,
  retrasoAplicacion,
  siguienteZona,
  sumarDias,
  ZONAS,
  type Intensidad,
  type Tratamiento,
} from "@/lib/registro";
import { guardarTratamiento } from "@/lib/store";
import { cn } from "@/lib/utils";

/**
 * Piezas visuales y de registro rápido de un tratamiento: estado de la próxima aplicación, tira de los últimos
 * 7 días, barra de etapa de dosis y un solo panel para registrar aplicación + zona + síntomas en un paso.
 */

const DIAS_CORTOS = ["D", "L", "M", "M", "J", "V", "S"];
const corto = (f: string) => `${Number(f.slice(8))}/${Number(f.slice(5, 7))}`;
const INPUT = "h-10 w-full rounded-lg border border-border bg-surface px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

/** "Hoy te toca", "En 3 días", "Atrasada 2 días" o "Empieza el…", con su tono. */
export function estadoProxima(t: Tratamiento, hoy = hoyISO()): { texto: string; detalle?: string; tono: "hoy" | "atrasada" | "pronto" | "neutral" } {
  if (t.estado === "planeado") return { texto: `Empieza el ${fechaLarga(t.inicio)}`, tono: "neutral" };
  if (t.estado === "pausado") return { texto: "En pausa", tono: "neutral" };
  if (t.estado === "terminado") return { texto: `Terminado${t.fin ? ` el ${fechaLarga(t.fin)}` : ""}`, tono: "neutral" };
  const proxima = proximaAplicacion(t);
  if (!proxima) return { texto: "Cuando la necesites", detalle: "uso ocasional", tono: "neutral" };
  if (t.aplicaciones.some((a) => a.fecha === hoy)) {
    const sig = sumarDias(hoy, intervaloDias(t) ?? 1);
    return { texto: "Aplicada hoy", detalle: `siguiente: ${corto(sig)}`, tono: "neutral" };
  }
  const retraso = retrasoAplicacion(t, hoy);
  if (retraso && retraso.dias > 0) return { texto: `Atrasada ${retraso.dias} ${retraso.dias === 1 ? "día" : "días"}`, detalle: `tocaba el ${corto(proxima)}`, tono: "atrasada" };
  if (proxima <= hoy) return { texto: "Hoy te toca", detalle: `${dosisActual(t) || "dosis"} · ${t.tipo === "peptido" ? siguienteZona(t).toLowerCase() : "toma"}`, tono: "hoy" };
  const dias = Math.round((new Date(proxima + "T12:00:00").getTime() - new Date(hoy + "T12:00:00").getTime()) / 86_400_000);
  return { texto: dias === 1 ? "Mañana" : `En ${dias} días`, detalle: fechaLarga(proxima), tono: "pronto" };
}

const TONO_CHIP = {
  hoy: "bg-primary text-primary-foreground",
  atrasada: "bg-risk-soft text-risk",
  pronto: "bg-primary-soft text-primary",
  neutral: "bg-muted text-muted-foreground",
};

export function ChipProxima({ t, className }: { t: Tratamiento; className?: string }) {
  const e = estadoProxima(t);
  const Icono = e.tono === "atrasada" ? TriangleAlert : e.tono === "hoy" ? CalendarCheck : Clock;
  return (
    <span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold", TONO_CHIP[e.tono], className)}>
      <Icono className="size-3.5" aria-hidden />
      {e.texto}
      {e.detalle && <span className="font-normal">· {e.detalle}</span>}
    </span>
  );
}

/** Los últimos 7 días: aplicada, tocaba y no se registró, o nada. */
export function TiraSemana({ t, hoy = hoyISO() }: { t: Tratamiento; hoy?: string }) {
  if (t.estado === "planeado") return null;
  const dias = calendarioAplicaciones(t, hoy, 2)
    .flat()
    .filter((d) => d.fecha <= hoy)
    .slice(-7);
  return (
    <ol className="flex items-center gap-1" aria-label="Últimos 7 días">
      {dias.map((d) => {
        const estado = d.aplicada ? "aplicada" : d.tocaba ? "tocaba y no se registró" : "sin aplicación";
        return (
          <li key={d.fecha} className="flex flex-col items-center gap-0.5" title={`${fechaLarga(d.fecha)}: ${estado}`}>
            <span
              role="img"
              aria-label={`${corto(d.fecha)}: ${estado}`}
              className={cn(
                "grid size-6 place-items-center rounded-md border-2 text-[10px]",
                d.aplicada ? "border-primary bg-primary text-primary-foreground" : d.tocaba ? "border-risk/50 bg-risk-soft" : "border-transparent bg-muted",
              )}
            >
              {d.aplicada && <Check className="size-3" aria-hidden />}
            </span>
            <span className="text-[10px] text-muted-foreground" aria-hidden>
              {DIAS_CORTOS[new Date(d.fecha + "T12:00:00").getDay()]}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/** Barra de la etapa de dosis según la etiqueta (solo medicamentos con esquema). */
export function BarraEtapa({ t, hoy = hoyISO() }: { t: Tratamiento; hoy?: string }) {
  const esquema = t.tipo === "peptido" ? USO_PEPTIDOS[t.ref]?.esquema : undefined;
  const etapa = etapaEsquema(t, hoy);
  if (!esquema || !etapa) return null;
  const n = esquema.etapas.length;
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="font-medium">
          Etapa {etapa.indice + 1} de {n} · <strong>{etapa.actual.cantidad}</strong>
        </span>
        {etapa.siguiente && (
          <span className="text-muted-foreground">
            {etapa.siguiente.cantidad} desde el {corto(etapa.siguiente.fecha)}
          </span>
        )}
      </div>
      <div className="mt-1.5 flex gap-1" role="img" aria-label={`Etapa ${etapa.indice + 1} de ${n} del esquema de la etiqueta`}>
        {esquema.etapas.map((e, i) => (
          <span key={e.desdeSemana} className={cn("h-1.5 flex-1 rounded-full", i < etapa.indice ? "bg-primary/40" : i === etapa.indice ? "bg-primary" : "bg-muted")} />
        ))}
      </div>
    </div>
  );
}

/** Opciones de dosis para elegir con un toque: las de la etiqueta y la última usada. */
function opcionesDosis(t: Tratamiento): string[] {
  const esquema = t.tipo === "peptido" ? USO_PEPTIDOS[t.ref]?.esquema : undefined;
  const deEtiqueta = esquema ? esquema.etapas.map((e) => e.cantidad.replace(/\s*\(.*\)$/, "")) : [];
  return [...new Set([dosisActual(t), ...deEtiqueta].filter(Boolean))];
}

function Seccion({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{titulo}</p>
      <div className="mt-2">{children}</div>
    </div>
  );
}

function Chips<T extends string>({ opciones, valor, onCambiar, etiqueta, multiple = false }: { opciones: T[]; valor: T[]; onCambiar: (v: T[]) => void; etiqueta: string; multiple?: boolean }) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-1.5">
      {opciones.map((o) => {
        const activo = valor.includes(o);
        return (
          <button
            key={o}
            type="button"
            aria-pressed={activo}
            onClick={() => onCambiar(multiple ? (activo ? valor.filter((x) => x !== o) : [...valor, o]) : [o])}
            className={cn("rounded-full border px-3 py-1.5 text-xs font-medium transition-colors", activo ? "border-primary bg-primary text-primary-foreground" : "bg-surface text-muted-foreground hover:text-foreground")}
          >
            {o}
          </button>
        );
      })}
    </div>
  );
}

/** Un solo paso: cuándo, cuánto, dónde y cómo te sentiste. Guarda la aplicación y, si hay, los síntomas. */
export function PanelAplicacion({ t, onListo }: { t: Tratamiento; onListo: () => void }) {
  const hoy = hoyISO();
  const [fecha, setFecha] = useState(hoy);
  const opciones = opcionesDosis(t);
  const [dosis, setDosis] = useState(dosisActual(t) || opciones[0] || "");
  const [zona, setZona] = useState(siguienteZona(t));
  const [sintomas, setSintomas] = useState<string[]>([]);
  const [intensidad, setIntensidad] = useState<Intensidad>("leve");
  const [nota, setNota] = useState("");
  const sugerida = siguienteZona(t);
  const fechaValida = /^\d{4}-\d{2}-\d{2}$/.test(fecha) && fecha <= hoy;
  const yaRegistrada = t.aplicaciones.some((a) => a.fecha === fecha);

  const guardar = () => {
    if (!fechaValida) return;
    guardarTratamiento({
      ...t,
      aplicaciones: [...t.aplicaciones, { fecha, cantidad: dosis.trim(), zona: t.tipo === "peptido" ? zona : undefined }].sort((a, b) => a.fecha.localeCompare(b.fecha)),
      efectos: sintomas.length ? [...t.efectos, { fecha, lista: sintomas, intensidad, nota: nota.trim() || undefined }] : t.efectos,
    });
    onListo();
  };

  return (
    <div className="space-y-5 rounded-2xl border bg-surface p-4 sm:p-5">
      <Seccion titulo="¿Cuándo?">
        <div className="flex flex-wrap items-center gap-2">
          <Chips etiqueta="Día" opciones={["Hoy", "Ayer"]} valor={fecha === hoy ? ["Hoy"] : fecha === sumarDias(hoy, -1) ? ["Ayer"] : []} onCambiar={(v) => setFecha(v[0] === "Ayer" ? sumarDias(hoy, -1) : hoy)} />
          <input type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} className={cn(INPUT, "w-auto")} aria-label="Otra fecha" />
        </div>
        {yaRegistrada && <p className="mt-2 text-xs text-warn">Ese día ya tiene una aplicación registrada; se agregará otra.</p>}
      </Seccion>

      <Seccion titulo="¿Cuánto?">
        <div className="flex flex-wrap items-center gap-2">
          {opciones.length > 0 && <Chips etiqueta="Dosis" opciones={opciones} valor={[dosis]} onCambiar={(v) => setDosis(v[0])} />}
          <input value={dosis} onChange={(e) => setDosis(e.target.value)} placeholder="Otra dosis (con unidad)" className={cn(INPUT, "w-44")} aria-label="Dosis" />
        </div>
        {opciones.length > 1 && <p className="mt-1.5 text-xs text-muted-foreground">Las opciones vienen de la etiqueta oficial; la dosis siempre la define tu médico.</p>}
      </Seccion>

      {t.tipo === "peptido" && (
        <Seccion titulo="¿Dónde?">
          <div role="group" aria-label="Zona de aplicación" className="grid grid-cols-3 gap-2">
            {ZONAS.map((z) => {
              const activo = zona === z;
              return (
                <button
                  key={z}
                  type="button"
                  aria-pressed={activo}
                  onClick={() => setZona(z)}
                  className={cn("rounded-xl border p-3 text-left transition-colors", activo ? "border-primary bg-primary-soft" : "bg-card hover:bg-muted/50")}
                >
                  <span className="block text-sm font-semibold">{z}</span>
                  <span className="mt-0.5 block text-[11px] text-muted-foreground">{z === sugerida ? "Sugerida: sigue la rotación" : z === t.aplicaciones.at(-1)?.zona ? "La última vez" : " "}</span>
                </button>
              );
            })}
          </div>
        </Seccion>
      )}

      <Seccion titulo="¿Cómo te sentiste? (opcional)">
        <Chips etiqueta="Síntomas" opciones={EFECTOS} valor={sintomas} onCambiar={setSintomas} multiple />
        {sintomas.length > 0 && (
          <div className="mt-3 space-y-3">
            <Chips etiqueta="Intensidad" opciones={["Leve", "Moderado", "Fuerte"]} valor={[intensidad === "leve" ? "Leve" : intensidad === "moderado" ? "Moderado" : "Fuerte"]} onCambiar={(v) => setIntensidad(v[0] === "Fuerte" ? "fuerte" : v[0] === "Moderado" ? "moderado" : "leve")} />
            <input value={nota} maxLength={200} onChange={(e) => setNota(e.target.value)} placeholder="Nota (opcional): cuándo empezó, qué lo alivió…" className={INPUT} />
          </div>
        )}
      </Seccion>

      <div className="flex flex-wrap justify-end gap-2">
        <Boton variant="secondary" onClick={onListo}>
          Cancelar
        </Boton>
        <Boton onClick={guardar} disabled={!fechaValida}>
          <CalendarCheck className="size-4" aria-hidden /> Guardar {t.tipo === "peptido" ? "aplicación" : "toma"}
          {sintomas.length > 0 && " y síntomas"}
        </Boton>
      </div>
    </div>
  );
}

/** Registrar síntomas sin aplicación (cualquier día). */
export function PanelSintomas({ t, onListo }: { t: Tratamiento; onListo: () => void }) {
  const hoy = hoyISO();
  const [fecha, setFecha] = useState(hoy);
  const [sintomas, setSintomas] = useState<string[]>([]);
  const [intensidad, setIntensidad] = useState<Intensidad>("leve");
  const [nota, setNota] = useState("");
  return (
    <div className="space-y-5 rounded-2xl border bg-surface p-4 sm:p-5">
      <Seccion titulo="¿Qué sentiste?">
        <Chips etiqueta="Síntomas" opciones={EFECTOS} valor={sintomas} onCambiar={setSintomas} multiple />
      </Seccion>
      <Seccion titulo="¿Qué tan fuerte?">
        <Chips etiqueta="Intensidad" opciones={["Leve", "Moderado", "Fuerte"]} valor={[intensidad === "leve" ? "Leve" : intensidad === "moderado" ? "Moderado" : "Fuerte"]} onCambiar={(v) => setIntensidad(v[0] === "Fuerte" ? "fuerte" : v[0] === "Moderado" ? "moderado" : "leve")} />
      </Seccion>
      <Seccion titulo="¿Cuándo?">
        <div className="flex flex-wrap items-center gap-2">
          <Chips etiqueta="Día" opciones={["Hoy", "Ayer"]} valor={fecha === hoy ? ["Hoy"] : fecha === sumarDias(hoy, -1) ? ["Ayer"] : []} onCambiar={(v) => setFecha(v[0] === "Ayer" ? sumarDias(hoy, -1) : hoy)} />
          <input type="date" max={hoy} value={fecha} onChange={(e) => setFecha(e.target.value)} className={cn(INPUT, "w-auto")} aria-label="Otra fecha" />
        </div>
      </Seccion>
      <input value={nota} maxLength={200} onChange={(e) => setNota(e.target.value)} placeholder="Nota (opcional): cuándo empezó, qué lo alivió…" className={INPUT} />
      <div className="flex flex-wrap justify-end gap-2">
        <Boton variant="secondary" onClick={onListo}>
          Cancelar
        </Boton>
        <Boton
          disabled={!sintomas.length || !/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha > hoy}
          onClick={() => {
            guardarTratamiento({ ...t, efectos: [...t.efectos, { fecha, lista: sintomas, intensidad, nota: nota.trim() || undefined }] });
            onListo();
          }}
        >
          Guardar síntomas
        </Boton>
      </div>
    </div>
  );
}
