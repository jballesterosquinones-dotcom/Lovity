"use client";

import { useState } from "react";
import { Apple, ChefHat, ChevronDown, Clock, Coffee, Cookie, Lightbulb, LoaderCircle, Moon, Pencil, Plus, Sparkles, Trash2, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { GRUPO_CORTO, GRUPOS_SMAE, TIEMPOS_COMIDA, tiemposPara, type Equivalentes, type MenuOpcion, type MenuTiempo, type TiempoComida } from "@/data/nutricion-clinica";
import { cn } from "@/lib/utils";

const ICONO: Record<TiempoComida, LucideIcon> = { desayuno: Coffee, colacion: Apple, comida: UtensilsCrossed, colacion_tarde: Cookie, cena: Moon };
const nombreTiempo = (t: TiempoComida) => TIEMPOS_COMIDA.find((x) => x.id === t)?.nombre ?? t;

/** Generador de recetas con IA (lo pasa el editor del especialista). Devuelve el platillo con su receta. */
export type GenerarReceta = (tiempo: TiempoComida, base?: MenuOpcion, idea?: string) => Promise<MenuOpcion>;
const MAX_OPCIONES = 4;

/** Porciones del tiempo de comida en lenguaje claro: "2 Cereal · 1 Proteína magra · 1 Grasa". */
function porciones(eq: Equivalentes, t: TiempoComida) {
  return GRUPOS_SMAE.map((g) => [GRUPO_CORTO[g.id], Number(eq[t]?.[g.id] ?? 0)] as const).filter(([, n]) => n > 0);
}

/**
 * Menús de ejemplo del plan de alimentación: una tarjeta por tiempo de comida (según las comidas al día elegidas),
 * con sus porciones y hasta 3 opciones de platillo. En el editor del especialista se pueden editar, quitar o agregar.
 */
export function MenusEjemplo({ menus, equivalentes, comidas, editable = false, alCambiar, generarReceta }: { menus: MenuTiempo[]; equivalentes: Equivalentes; comidas: number; editable?: boolean; alCambiar?: (m: MenuTiempo[]) => void; generarReceta?: GenerarReceta }) {
  const tiempos = tiemposPara(comidas).filter((t) => editable || menus.some((m) => m.tiempo === t && m.opciones.length));
  if (!tiempos.length) return null;

  const cambiarTiempo = (t: TiempoComida, opciones: MenuOpcion[]) => {
    const resto = menus.filter((m) => m.tiempo !== t);
    alCambiar?.([...resto, ...(opciones.length ? [{ tiempo: t, opciones }] : [])].sort((a, b) => tiemposPara(comidas).indexOf(a.tiempo) - tiemposPara(comidas).indexOf(b.tiempo)));
  };

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-semibold">Menús de ejemplo</p>
        <span className="rounded-full bg-primary-soft px-3 py-1 text-xs font-semibold text-primary">
          {comidas} comidas al día
        </span>
      </div>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {tiempos.map((t) => (
          <TarjetaTiempo key={t} tiempo={t} opciones={menus.find((m) => m.tiempo === t)?.opciones ?? []} porciones={porciones(equivalentes, t)} editable={editable} alCambiar={(o) => cambiarTiempo(t, o)} generarReceta={editable && generarReceta && porciones(equivalentes, t).length ? (base, idea) => generarReceta(t, base, idea) : undefined} />
        ))}
      </div>
    </div>
  );
}

function TarjetaTiempo({
  tiempo,
  opciones,
  porciones,
  editable,
  alCambiar,
  generarReceta,
}: {
  tiempo: TiempoComida;
  opciones: MenuOpcion[];
  porciones: (readonly [string, number])[];
  editable: boolean;
  alCambiar: (o: MenuOpcion[]) => void;
  generarReceta?: (base?: MenuOpcion, idea?: string) => Promise<MenuOpcion>;
}) {
  const [elegida, setElegida] = useState(0);
  const [editando, setEditando] = useState(false);
  const [verReceta, setVerReceta] = useState(false);
  const [pidiendo, setPidiendo] = useState<null | "preparacion" | "nueva">(null);
  const [idea, setIdea] = useState<string | null>(null);
  const [errorIA, setErrorIA] = useState<string | null>(null);

  const conIA = async (modo: "preparacion" | "nueva") => {
    if (!generarReceta) return;
    setPidiendo(modo);
    setErrorIA(null);
    try {
      if (modo === "preparacion" && op) {
        const r = await generarReceta(op);
        alCambiar(opciones.map((o, k) => (k === i ? { ...o, receta: r.receta } : o)));
        setVerReceta(true);
      } else {
        const r = await generarReceta(undefined, idea ?? "");
        alCambiar([...opciones, r]);
        setElegida(opciones.length);
        setIdea(null);
        setVerReceta(true);
      }
    } catch (e) {
      setErrorIA(e instanceof Error ? e.message : "La IA no pudo generar la receta.");
    } finally {
      setPidiendo(null);
    }
  };
  const i = Math.min(elegida, Math.max(0, opciones.length - 1));
  const op = opciones[i];
  const Icono = ICONO[tiempo];

  const guardarOpcion = (nueva: MenuOpcion) => alCambiar(opciones.map((o, k) => (k === i ? nueva : o)));

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border bg-card">
      <header className="flex items-start gap-3 border-b bg-muted/40 px-4 py-3">
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary text-primary-foreground">
          <Icono className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{nombreTiempo(tiempo)}</p>
          {porciones.length > 0 ? (
            <p className="mt-0.5 text-[11px] leading-snug text-muted-foreground">{porciones.map(([g, n]) => `${n} ${g}`).join(" · ")}</p>
          ) : (
            <p className="mt-0.5 text-[11px] text-muted-foreground">Sin porciones asignadas</p>
          )}
        </div>
      </header>

      <div className="flex flex-1 flex-col p-4">
        {opciones.length > 1 && (
          <div className="mb-3 inline-flex self-start rounded-lg bg-muted p-0.5" role="tablist" aria-label={`Opciones de ${nombreTiempo(tiempo)}`}>
            {opciones.map((_, k) => (
              <button key={k} type="button" role="tab" aria-selected={k === i} onClick={() => { setElegida(k); setEditando(false); setVerReceta(false); }} className={cn("h-7 rounded-md px-3 text-xs font-semibold", k === i ? "bg-card shadow-sm" : "text-muted-foreground")}>
                Opción {k + 1}
              </button>
            ))}
          </div>
        )}

        {op && !editando && (
          <>
            <p className="font-heading text-lg leading-snug font-medium">{op.titulo}</p>
            <ul className="mt-2 space-y-1.5 text-sm">
              {op.alimentos.map((a, k) => (
                <li key={k} className="flex items-baseline gap-2.5 border-b border-dashed border-border/70 pb-1.5 last:border-0">
                  <span className="size-1.5 shrink-0 translate-y-[-2px] rounded-full bg-gold" aria-hidden />
                  <Alimento texto={a} />
                </li>
              ))}
            </ul>
            {op.receta && op.receta.pasos.length > 0 && (
              <div className="mt-3 rounded-xl border bg-muted/30">
                <button type="button" aria-expanded={verReceta} onClick={() => setVerReceta(!verReceta)} className="flex w-full items-center gap-2 px-3 py-2 text-left text-xs font-semibold">
                  <ChefHat className="size-4 text-primary" aria-hidden />
                  <span className="flex-1">{verReceta ? "Ocultar preparación" : "Ver preparación"}</span>
                  {op.receta.minutos ? (
                    <span className="inline-flex items-center gap-1 font-normal text-muted-foreground">
                      <Clock className="size-3.5" aria-hidden /> {op.receta.minutos} min
                    </span>
                  ) : null}
                  <ChevronDown className={cn("size-4 text-muted-foreground transition-transform", verReceta && "rotate-180")} aria-hidden />
                </button>
                {verReceta && (
                  <div className="border-t px-3 py-3">
                    <ol className="space-y-2 text-sm">
                      {op.receta.pasos.map((p, k) => (
                        <li key={k} className="flex gap-2.5">
                          <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary text-[11px] font-semibold text-primary-foreground">{k + 1}</span>
                          <span className="leading-snug">{p}</span>
                        </li>
                      ))}
                    </ol>
                    {op.receta.consejo && (
                      <p className="mt-3 flex gap-2 rounded-lg bg-gold/10 px-3 py-2 text-xs leading-snug">
                        <Lightbulb className="size-4 shrink-0 text-gold" aria-hidden /> {op.receta.consejo}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </>
        )}
        {op && editando && <EditorOpcion opcion={op} alGuardar={(o) => { guardarOpcion(o); setEditando(false); }} alCancelar={() => setEditando(false)} />}
        {!op && <p className="text-sm text-muted-foreground">{editable ? "Sin menú de ejemplo. Genéralo con IA o agrega uno." : "—"}</p>}

        {generarReceta && !editando && (
          <div className="mt-4 space-y-2">
            {idea !== null && (
              <div className="flex gap-2">
                <input autoFocus maxLength={120} value={idea} onChange={(e) => setIdea(e.target.value)} onKeyDown={(e) => e.key === "Enter" && void conIA("nueva")} placeholder="Idea opcional: con pescado, sin horno, rápida…" className="h-9 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-xs outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
                <button type="button" disabled={pidiendo !== null} onClick={() => void conIA("nueva")} className="h-9 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground disabled:opacity-60">
                  Generar
                </button>
              </div>
            )}
            <div className="flex flex-wrap gap-2">
              {op && (
                <button type="button" disabled={pidiendo !== null} onClick={() => void conIA("preparacion")} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gold/50 bg-gold/10 px-2.5 text-xs font-semibold disabled:opacity-60">
                  {pidiendo === "preparacion" ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : <ChefHat className="size-3.5" aria-hidden />}
                  {pidiendo === "preparacion" ? "Escribiendo receta…" : op.receta ? "Rehacer preparación" : "Preparación con IA"}
                </button>
              )}
              {opciones.length < MAX_OPCIONES && (
                <button type="button" disabled={pidiendo !== null} onClick={() => (idea === null ? setIdea("") : void conIA("nueva"))} className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-gold/50 bg-gold/10 px-2.5 text-xs font-semibold disabled:opacity-60">
                  {pidiendo === "nueva" ? <LoaderCircle className="size-3.5 animate-spin" aria-hidden /> : <Sparkles className="size-3.5" aria-hidden />}
                  {pidiendo === "nueva" ? "Creando receta…" : "Nueva receta con IA"}
                </button>
              )}
            </div>
            {errorIA && <p className="text-xs text-risk">{errorIA}</p>}
          </div>
        )}

        {editable && !editando && (
          <div className="mt-auto flex flex-wrap gap-3 pt-4 text-xs font-semibold">
            {op && (
              <button type="button" className="inline-flex items-center gap-1 text-primary" onClick={() => setEditando(true)}>
                <Pencil className="size-3.5" aria-hidden /> Editar
              </button>
            )}
            {opciones.length < MAX_OPCIONES && (
              <button
                type="button"
                className="inline-flex items-center gap-1 text-primary"
                onClick={() => {
                  alCambiar([...opciones, { titulo: "Nuevo platillo", alimentos: [] }]);
                  setElegida(opciones.length);
                  setEditando(true);
                }}
              >
                <Plus className="size-3.5" aria-hidden /> Agregar opción
              </button>
            )}
            {op && (
              <button type="button" className="inline-flex items-center gap-1 text-risk" onClick={() => { alCambiar(opciones.filter((_, k) => k !== i)); setElegida(0); }}>
                <Trash2 className="size-3.5" aria-hidden /> Quitar
              </button>
            )}
          </div>
        )}
      </div>
    </article>
  );
}

function EditorOpcion({ opcion, alGuardar, alCancelar }: { opcion: MenuOpcion; alGuardar: (o: MenuOpcion) => void; alCancelar: () => void }) {
  const [titulo, setTitulo] = useState(opcion.titulo);
  const [alimentos, setAlimentos] = useState(opcion.alimentos.join("\n"));
  const campo = "mt-1 w-full rounded-lg border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
  return (
    <div className="space-y-2">
      <label className="block text-xs font-medium">
        Platillo
        <input className={cn(campo, "h-9")} maxLength={90} value={titulo} onChange={(e) => setTitulo(e.target.value)} />
      </label>
      <label className="block text-xs font-medium">
        Alimentos (uno por renglón, con su porción)
        <textarea className={cn(campo, "py-2")} rows={6} value={alimentos} onChange={(e) => setAlimentos(e.target.value)} />
      </label>
      <div className="flex gap-3 text-xs font-semibold">
        <button
          type="button"
          className="rounded-lg bg-primary px-3 py-1.5 text-primary-foreground"
          onClick={() => alGuardar({ ...opcion, titulo: titulo.trim() || "Platillo", alimentos: alimentos.split("\n").map((a) => a.trim()).filter(Boolean).slice(0, 10) })}
        >
          Listo
        </button>
        <button type="button" className="text-muted-foreground" onClick={alCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  );
}

/** Resalta la porción al inicio ("2 tortillas", "90 g", "½ taza") para que se lea de un vistazo. */
function Alimento({ texto }: { texto: string }) {
  const m = texto.match(/^((?:\d+(?:[.,/]\d+)?|[½⅓⅔¼¾])(?:\s*(?:y\s*)?(?:\d+\/\d+|[½⅓⅔¼¾]))?\s*(?:g|gr|ml|kg|l|tazas?|piezas?|pzas?|rebanadas?|cdas?|cditas?|cucharadas?|cucharaditas?|vasos?|porciones?|tortillas?|huevos?|claras?|latas?|sobres?|puñados?)?\.?)\s+(.*)$/i);
  if (!m) return <span>{texto}</span>;
  return (
    <span>
      <b className="font-semibold">{m[1]}</b> {m[2]}
    </span>
  );
}
