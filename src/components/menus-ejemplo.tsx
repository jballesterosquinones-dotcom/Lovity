"use client";

import { useState } from "react";
import { Apple, Coffee, Cookie, Moon, Pencil, Plus, Trash2, UtensilsCrossed, type LucideIcon } from "lucide-react";
import { GRUPO_CORTO, GRUPOS_SMAE, TIEMPOS_COMIDA, tiemposPara, type Equivalentes, type MenuOpcion, type MenuTiempo, type TiempoComida } from "@/data/nutricion-clinica";
import { cn } from "@/lib/utils";

const ICONO: Record<TiempoComida, LucideIcon> = { desayuno: Coffee, colacion: Apple, comida: UtensilsCrossed, colacion_tarde: Cookie, cena: Moon };
const nombreTiempo = (t: TiempoComida) => TIEMPOS_COMIDA.find((x) => x.id === t)?.nombre ?? t;

/** Porciones del tiempo de comida en lenguaje claro: "2 Cereal · 1 Proteína magra · 1 Grasa". */
function porciones(eq: Equivalentes, t: TiempoComida) {
  return GRUPOS_SMAE.map((g) => [GRUPO_CORTO[g.id], Number(eq[t]?.[g.id] ?? 0)] as const).filter(([, n]) => n > 0);
}

/**
 * Menús de ejemplo del plan de alimentación: una tarjeta por tiempo de comida (según las comidas al día elegidas),
 * con sus porciones y hasta 3 opciones de platillo. En el editor del especialista se pueden editar, quitar o agregar.
 */
export function MenusEjemplo({ menus, equivalentes, comidas, editable = false, alCambiar }: { menus: MenuTiempo[]; equivalentes: Equivalentes; comidas: number; editable?: boolean; alCambiar?: (m: MenuTiempo[]) => void }) {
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
          <TarjetaTiempo key={t} tiempo={t} opciones={menus.find((m) => m.tiempo === t)?.opciones ?? []} porciones={porciones(equivalentes, t)} editable={editable} alCambiar={(o) => cambiarTiempo(t, o)} />
        ))}
      </div>
    </div>
  );
}

function TarjetaTiempo({ tiempo, opciones, porciones, editable, alCambiar }: { tiempo: TiempoComida; opciones: MenuOpcion[]; porciones: (readonly [string, number])[]; editable: boolean; alCambiar: (o: MenuOpcion[]) => void }) {
  const [elegida, setElegida] = useState(0);
  const [editando, setEditando] = useState(false);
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
              <button key={k} type="button" role="tab" aria-selected={k === i} onClick={() => { setElegida(k); setEditando(false); }} className={cn("h-7 rounded-md px-3 text-xs font-semibold", k === i ? "bg-card shadow-sm" : "text-muted-foreground")}>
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
          </>
        )}
        {op && editando && <EditorOpcion opcion={op} alGuardar={(o) => { guardarOpcion(o); setEditando(false); }} alCancelar={() => setEditando(false)} />}
        {!op && <p className="text-sm text-muted-foreground">{editable ? "Sin menú de ejemplo. Genéralo con IA o agrega uno." : "—"}</p>}

        {editable && !editando && (
          <div className="mt-auto flex flex-wrap gap-3 pt-4 text-xs font-semibold">
            {op && (
              <button type="button" className="inline-flex items-center gap-1 text-primary" onClick={() => setEditando(true)}>
                <Pencil className="size-3.5" aria-hidden /> Editar
              </button>
            )}
            {opciones.length < 3 && (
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
          onClick={() => alGuardar({ titulo: titulo.trim() || "Platillo", alimentos: alimentos.split("\n").map((a) => a.trim()).filter(Boolean).slice(0, 10) })}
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
