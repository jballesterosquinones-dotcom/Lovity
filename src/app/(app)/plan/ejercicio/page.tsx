"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, Clock, Dumbbell, ExternalLink, Footprints, LoaderCircle, Moon, RefreshCw, Send, Settings2, Sparkles, TriangleAlert } from "lucide-react";
import { Boton, Card, Cargando, PageHeader, SinPerfil } from "@/components/kit";
import { EJERCICIO_POR_ID, urlComoSeHace } from "@/data/ejercicios";
import { fechaLarga } from "@/lib/calculos";
import {
  cambiarEjercicio,
  DIAS_SEMANA,
  dosis,
  ejerciciosNoAptos,
  intensidadCardio,
  LUGARES,
  lunesDe,
  MOLESTIAS,
  restriccionesEntreno,
  resumenSemana,
  type PlanEntreno,
  type RestriccionesEntreno,
  type Sesion,
} from "@/lib/entrenamiento";
import { crearPlanConIA, pedirCambioEntrenoIA, type ResultadoEntrenoIA } from "@/lib/entrenamiento-ia";
import { crearContexto, type Contexto } from "@/lib/motor";
import { guardarEntrenamiento, guardarPerfil, useDatos } from "@/lib/store";
import type { PreferenciasEntreno } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const PASOS_CREANDO = ["Revisando tu nivel y tus molestias", "Eligiendo ejercicios seguros para ti", "La IA está armando tus sesiones", "Calculando series, tiempos y descansos"];
const SUGERENCIAS = ["Más piernas y glúteo", "Hoy no tengo pesas", "Más core", "Sesiones más cortas", "Más variedad"];

export default function EjercicioPage() {
  const datos = useDatos();
  const [editando, setEditando] = useState(false);
  if (!datos) return <Cargando />;
  const ctx = crearContexto(datos);

  const header = (
    <>
      <Link href="/plan" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Mi plan
      </Link>
      <PageHeader eyebrow="Plan de ejercicio" title="Tu entrenamiento de la semana" description="Sesiones de fuerza, cardio y movilidad elegidas según tu nivel, tus metas y lo que tienes a la mano." />
    </>
  );
  if (!ctx)
    return (
      <>
        {header}
        <SinPerfil mensaje="Tu plan de ejercicio se arma con tu perfil y tus hábitos. Empieza por tu perfil." />
      </>
    );
  const prefs = ctx.perfil.entrenamiento;
  if (!prefs || editando)
    return (
      <>
        {header}
        <Preferencias
          inicial={prefs}
          onGuardar={(p) => {
            guardarPerfil({ ...ctx.perfil, entrenamiento: p });
            setEditando(false);
          }}
          onCancelar={prefs ? () => setEditando(false) : undefined}
        />
      </>
    );
  return (
    <>
      {header}
      <Plan ctx={ctx} prefs={prefs} plan={datos.entrenamiento ?? null} onEditar={() => setEditando(true)} />
    </>
  );
}

// ---------------------------------------------------------------- Preferencias

function Preferencias({ inicial, onGuardar, onCancelar }: { inicial?: PreferenciasEntreno; onGuardar: (p: PreferenciasEntreno) => void; onCancelar?: () => void }) {
  const [p, setP] = useState<PreferenciasEntreno>(inicial ?? { dias: 3, minutos: 30, lugar: "cuerpo", molestias: [] });
  const alternar = (m: string) => setP({ ...p, molestias: p.molestias.includes(m) ? p.molestias.filter((x) => x !== m) : [...p.molestias, m] });
  return (
    <Card className="max-w-2xl space-y-7">
      <div>
        <h2 className="font-semibold">Cuéntanos cómo puedes entrenar</h2>
        <p className="mt-1 text-sm text-muted-foreground">Con esto armamos sesiones que sí puedas hacer, sin nada que te lastime.</p>
      </div>
      <Grupo titulo="¿Cuántos días a la semana puedes entrenar?">
        <div className="grid grid-cols-5 gap-2">
          {[2, 3, 4, 5, 6].map((n) => (
            <Opcion key={n} activa={p.dias === n} onClick={() => setP({ ...p, dias: n })}>
              {n} días
            </Opcion>
          ))}
        </div>
      </Grupo>
      <Grupo titulo="¿Cuánto tiempo por sesión?">
        <div className="grid grid-cols-4 gap-2">
          {[20, 30, 45, 60].map((n) => (
            <Opcion key={n} activa={p.minutos === n} onClick={() => setP({ ...p, minutos: n })}>
              {n} min
            </Opcion>
          ))}
        </div>
      </Grupo>
      <Grupo titulo="¿Dónde vas a entrenar?">
        <div className="grid gap-2 sm:grid-cols-2">
          {LUGARES.map((l) => (
            <Opcion key={l.id} activa={p.lugar === l.id} onClick={() => setP({ ...p, lugar: l.id })}>
              {l.texto}
            </Opcion>
          ))}
        </div>
      </Grupo>
      <Grupo titulo="¿Tienes molestias en alguna de estas zonas?" ayuda="Evitaremos los ejercicios que suelen cargarlas. Si no tienes, déjalo así.">
        <div className="grid grid-cols-3 gap-2">
          {MOLESTIAS.map((m) => {
            const activa = p.molestias.includes(m.id);
            return (
              <button
                key={m.id}
                type="button"
                role="checkbox"
                aria-checked={activa}
                onClick={() => alternar(m.id)}
                className={cn("flex items-center gap-2 rounded-xl border px-3 py-3 text-left text-sm transition", activa ? "border-primary bg-primary-soft" : "bg-surface hover:border-input")}
              >
                <span className={cn("grid size-5 shrink-0 place-items-center rounded-md border", activa ? "border-primary bg-primary text-primary-foreground" : "border-border")}>
                  {activa && <Check className="size-3.5" aria-hidden />}
                </span>
                {m.texto}
              </button>
            );
          })}
        </div>
      </Grupo>
      <div className="flex flex-wrap justify-end gap-2">
        {onCancelar && (
          <Boton variant="secondary" onClick={onCancelar}>
            Cancelar
          </Boton>
        )}
        <Boton onClick={() => onGuardar(p)}>Guardar</Boton>
      </div>
    </Card>
  );
}

function Grupo({ titulo, ayuda, children }: { titulo: string; ayuda?: string; children: React.ReactNode }) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">{titulo}</legend>
      {ayuda && <p className="mt-0.5 text-xs text-muted-foreground">{ayuda}</p>}
      <div className="mt-2">{children}</div>
    </fieldset>
  );
}

function Opcion({ activa, onClick, children }: { activa: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={cn(
        "rounded-xl border px-3 py-3 text-sm font-medium transition",
        activa ? "border-primary bg-primary-soft text-primary ring-1 ring-primary" : "border-border bg-surface hover:border-input",
      )}
    >
      {children}
    </button>
  );
}

// ---------------------------------------------------------------- Plan

function Plan({ ctx, prefs, plan, onEditar }: { ctx: Contexto; prefs: PreferenciasEntreno; plan: PlanEntreno | null; onEditar: () => void }) {
  const r = restriccionesEntreno(ctx, prefs);
  const [creando, setCreando] = useState(-1);
  const [pendiente, setPendiente] = useState<ResultadoEntrenoIA | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  useEffect(() => {
    if (creando < 0 || creando >= PASOS_CREANDO.length - 1) return;
    const t = setTimeout(() => setCreando(creando + 1), 800);
    return () => clearTimeout(t);
  }, [creando]);

  useEffect(() => {
    if (creando !== PASOS_CREANDO.length - 1 || !pendiente) return;
    const t = setTimeout(() => {
      if ("error" in pendiente) setError(pendiente.error);
      else {
        guardarEntrenamiento(pendiente.plan);
        setAviso(pendiente.aviso ?? null);
      }
      setPendiente(null);
      setCreando(-1);
    }, 500);
    return () => clearTimeout(t);
  }, [creando, pendiente]);

  if (r.bloqueo)
    return (
      <Card className="flex gap-4">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
        <div>
          <p className="font-semibold">Para ti, mejor con tu médico</p>
          <p className="mt-1 leading-relaxed text-muted-foreground">{r.bloqueo}</p>
        </div>
      </Card>
    );

  const crear = () => {
    setError(null);
    setAviso(null);
    setPendiente(null);
    setCreando(0);
    void crearPlanConIA(ctx, prefs).then(setPendiente);
  };

  if (creando >= 0) return <Creando paso={creando} />;

  const lugar = LUGARES.find((l) => l.id === prefs.lugar)?.texto ?? "";
  return (
    <div className="space-y-8">
      {r.avisos.map((a) => (
        <div key={a} className="flex gap-3 rounded-2xl border border-warn/25 bg-warn-soft px-5 py-4 text-sm text-warn">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="leading-relaxed">{a}</p>
        </div>
      ))}
      {error && <p className="rounded-2xl border border-risk/25 bg-risk-soft px-5 py-4 text-sm text-risk">{error}</p>}
      {aviso && <p className="rounded-2xl border border-dashed px-5 py-4 text-sm text-muted-foreground">{aviso}</p>}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-muted-foreground">
          {prefs.dias} días · {prefs.minutos} min por sesión · {lugar.toLowerCase()}
          {prefs.molestias.length > 0 && ` · cuidando ${prefs.molestias.map((m) => MOLESTIAS.find((x) => x.id === m)?.texto.toLowerCase() ?? m).join(", ")}`}
        </p>
        <div className="flex flex-wrap gap-2">
          <Boton variant="secondary" onClick={onEditar}>
            <Settings2 className="size-4" aria-hidden /> Ajustar preferencias
          </Boton>
          {plan && (
            <Boton variant="secondary" onClick={crear}>
              <RefreshCw className="size-4" aria-hidden /> Crear otro plan
            </Boton>
          )}
        </div>
      </div>

      {plan ? <Semana ctx={ctx} prefs={prefs} r={r} plan={plan} onCrear={crear} /> : <Portada r={r} onCrear={crear} />}
    </div>
  );
}

function Portada({ r, onCrear }: { r: RestriccionesEntreno; onCrear: () => void }) {
  return (
    <section className="relative overflow-hidden rounded-3xl bg-sidebar px-6 py-10 text-white sm:px-10 sm:py-12">
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-sidebar-accent/15 blur-3xl" aria-hidden />
      <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-sidebar-accent">
        <Sparkles className="size-3.5" aria-hidden /> Plan con IA
      </span>
      <h2 className="mt-5 max-w-xl font-heading text-3xl font-medium tracking-tight sm:text-4xl">Tu semana de ejercicio, hecha a tu medida</h2>
      <p className="mt-3 max-w-xl leading-relaxed text-white/75">
        Sesiones de fuerza, cardio y movilidad con series, tiempos y descansos para tu nivel ({{ 1: "principiante", 2: "intermedio", 3: "avanzado" }[r.nivel]}), y solo
        con ejercicios que te convienen.
      </p>
      <button
        type="button"
        onClick={onCrear}
        className="mt-8 inline-flex h-12 items-center gap-2 rounded-xl bg-sidebar-accent px-6 font-semibold text-sidebar transition hover:brightness-105"
      >
        <Sparkles className="size-4" aria-hidden /> Crear mi plan con IA
      </button>
    </section>
  );
}

function Creando({ paso }: { paso: number }) {
  return (
    <section className="rounded-3xl bg-sidebar px-6 py-12 text-white sm:px-10" role="status" aria-live="polite">
      <Sparkles className="size-6 animate-pulse text-sidebar-accent" aria-hidden />
      <p className="mt-4 font-heading text-2xl font-medium">Creando tu plan con IA…</p>
      <ul className="mt-6 space-y-3">
        {PASOS_CREANDO.map((p, i) => (
          <li key={p} className={cn("flex items-center gap-3 text-sm transition-opacity", i > paso ? "opacity-35" : "opacity-100")}>
            <span className={cn("grid size-5 place-items-center rounded-full border", i < paso ? "border-sidebar-accent bg-sidebar-accent text-sidebar" : "border-white/40")}>
              {i < paso && <Check className="size-3" aria-hidden />}
            </span>
            {p}
          </li>
        ))}
      </ul>
    </section>
  );
}

function Semana({ ctx, prefs, r, plan, onCrear }: { ctx: Contexto; prefs: PreferenciasEntreno; r: RestriccionesEntreno; plan: PlanEntreno; onCrear: () => void }) {
  const hoy = (new Date().getDay() + 6) % 7;
  const [dia, setDia] = useState(plan.semana === lunesDe() ? hoy : 0);
  const noAptos = ejerciciosNoAptos(plan, ctx, prefs);
  const sem = resumenSemana(plan);
  const sesion = plan.dias[dia];
  const icono = { fuerza: Dumbbell, cardio: Footprints, descanso: Moon };

  return (
    <>
      <p className="-mt-4 text-sm text-muted-foreground">Semana del {fechaLarga(plan.semana)}</p>
      {plan.semana !== lunesDe() && (
        <p className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-3 py-1 text-xs font-semibold text-warn">
          <TriangleAlert className="size-3.5" aria-hidden /> Este plan es de una semana pasada: crea el de esta semana.
        </p>
      )}

      {noAptos.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/25 bg-warn-soft px-5 py-4 text-sm text-warn">
          <p>Cambiaste tus preferencias y {noAptos.length === 1 ? "1 ejercicio ya no te conviene" : `${noAptos.length} ejercicios ya no te convienen`}.</p>
          <Boton variant="secondary" onClick={onCrear}>
            Rehacer mi plan
          </Boton>
        </div>
      )}

      {plan.resumen && (
        <div className="flex gap-4 rounded-2xl bg-sidebar px-5 py-5 text-white sm:px-6">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-sidebar-accent" aria-hidden />
          <div>
            <p className="text-xs font-semibold tracking-[0.12em] text-sidebar-accent uppercase">Cómo está pensada tu semana</p>
            <p className="mt-1.5 leading-relaxed text-white/90">{plan.resumen}</p>
          </div>
        </div>
      )}

      <Card className="grid gap-5 sm:grid-cols-2">
        <Meta etiqueta="Actividad aeróbica" valor={sem.cardio} meta={150} unidad="min" nota="La OMS recomienda al menos 150 minutos a la semana. Tus caminatas de los días de descanso también cuentan." />
        <Meta etiqueta="Días de fuerza" valor={sem.fuerza} meta={2} unidad={sem.fuerza === 1 ? "día" : "días"} nota="La OMS recomienda al menos 2 días de fuerza a la semana." />
      </Card>

      <div role="tablist" aria-label="Día de la semana" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {DIAS_SEMANA.map((d, i) => {
          const Icono = icono[plan.dias[i].tipo];
          return (
            <button
              key={d}
              type="button"
              role="tab"
              aria-selected={i === dia}
              onClick={() => setDia(i)}
              className={cn(
                "flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition",
                i === dia ? "border-sidebar bg-sidebar text-white" : "bg-card text-muted-foreground hover:text-foreground",
              )}
            >
              <Icono className="size-4" aria-hidden />
              {d}
              {plan.semana === lunesDe() && i === hoy && <span className="text-xs font-medium opacity-75">· hoy</span>}
            </button>
          );
        })}
      </div>

      <section role="tabpanel" aria-label={DIAS_SEMANA[dia]}>
        <h2 className="sr-only">Sesión del {DIAS_SEMANA[dia].toLowerCase()}</h2>
        <SesionDia sesion={sesion} r={r} onCambiar={(i) => guardarEntrenamiento(cambiarEjercicio(plan, dia, i, ctx, prefs))} />
      </section>

      <PedirCambios ctx={ctx} prefs={prefs} plan={plan} />

      <p className="text-xs leading-relaxed text-muted-foreground">
        {plan.fuente === "ia"
          ? "Ejercicios elegidos con IA entre los que la app consideró seguros para ti; las series, tiempos y descansos los calcula la app."
          : "Plan armado por el motor de la app según tu nivel y tus preferencias."}{" "}
        Calienta siempre, detente si sientes dolor y consulta a tu médico si tienes dudas. No sustituye a un entrenador o fisioterapeuta.
      </p>
    </>
  );
}

function Meta({ etiqueta, valor, meta, unidad, nota }: { etiqueta: string; valor: number; meta: number; unidad: string; nota: string }) {
  const pct = Math.min(100, Math.round((valor / meta) * 100));
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-sm font-medium">{etiqueta}</p>
        <p className="text-sm tabular-nums">
          <strong>{valor}</strong> <span className="text-muted-foreground">/ {meta} {unidad}</span>
        </p>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={valor} aria-valuemin={0} aria-valuemax={meta} aria-label={etiqueta}>
        <div className={cn("h-full rounded-full", pct >= 100 ? "bg-ok-fill" : "bg-primary")} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-2 text-xs leading-relaxed text-muted-foreground">{nota}</p>
    </div>
  );
}

function SesionDia({ sesion, r, onCambiar }: { sesion: Sesion; r: RestriccionesEntreno; onCambiar: (i: number) => void }) {
  if (sesion.tipo === "descanso")
    return (
      <Card className="flex gap-4">
        <Moon className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div>
          <h3 className="font-semibold">Descanso activo</h3>
          <p className="mt-1 leading-relaxed text-muted-foreground">
            Tu cuerpo se fortalece mientras descansa. Camina 20 a 30 minutos a paso cómodo o haz unos minutos de movilidad; evita pasar mucho tiempo sentado.
          </p>
          {sesion.nota && <p className="mt-2 text-sm font-medium text-primary">{sesion.nota}</p>}
        </div>
      </Card>
    );
  return (
    <div className="space-y-3">
      <Card>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-heading text-2xl font-medium">{sesion.titulo}</h3>
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <Clock className="size-4" aria-hidden /> {sesion.minutos} min
          </span>
        </div>
        {sesion.nota && <p className="mt-2 text-sm font-medium text-primary">{sesion.nota}</p>}
        {sesion.tipo === "cardio" && <p className="mt-2 text-sm text-muted-foreground">{intensidadCardio(r, sesion.intervalos)}</p>}
      </Card>

      {sesion.calentamiento.length > 0 && <Bloque titulo="Calentamiento" ids={sesion.calentamiento} r={r} />}

      <p className="px-1 pt-2 text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{sesion.tipo === "cardio" ? "Actividad" : "Ejercicios"}</p>
      {sesion.ejercicios.map((id, i) => (
        <EjercicioCard key={id + i} id={id} r={r} minutos={sesion.minutos} onCambiar={() => onCambiar(i)} />
      ))}

      {sesion.enfriamiento.length > 0 && <Bloque titulo="Para terminar: estiramientos" ids={sesion.enfriamiento} r={r} />}
    </div>
  );
}

function Bloque({ titulo, ids, r }: { titulo: string; ids: string[]; r: RestriccionesEntreno }) {
  return (
    <Card className="py-4">
      <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">{titulo}</p>
      <ul className="mt-2 divide-y">
        {ids.map((id) => {
          const e = EJERCICIO_POR_ID[id];
          if (!e) return null;
          return (
            <li key={id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-2 text-sm">
              <a href={urlComoSeHace(e)} target="_blank" rel="noopener noreferrer" className="font-medium underline-offset-4 hover:underline">
                {e.nombre}
              </a>
              <span className="text-muted-foreground">{dosis(e, r)}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function EjercicioCard({ id, r, minutos, onCambiar }: { id: string; r: RestriccionesEntreno; minutos: number; onCambiar: () => void }) {
  const e = EJERCICIO_POR_ID[id];
  if (!e) return null;
  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3 p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <h4 className="text-[15px] font-semibold">{e.nombre}</h4>
          <p className="mt-1 text-sm font-medium text-primary">{dosis(e, r, minutos)}</p>
        </div>
        <Boton variant="secondary" onClick={onCambiar} className="h-9 px-3 text-xs">
          <RefreshCw className="size-3.5" aria-hidden /> Cambiar
        </Boton>
      </div>
      <div className="border-t px-5 py-4 text-sm sm:px-6">
        <ul className="space-y-1.5">
          {e.indicaciones.map((x) => (
            <li key={x} className="flex gap-2 leading-relaxed">
              <span className="mt-2 size-1 shrink-0 rounded-full bg-primary" aria-hidden />
              {x}
            </li>
          ))}
        </ul>
        <a href={urlComoSeHace(e)} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex items-center gap-1.5 font-medium text-primary underline-offset-4 hover:underline">
          Ver cómo se hace <ExternalLink className="size-3.5" aria-hidden />
        </a>
      </div>
    </Card>
  );
}

function PedirCambios({ ctx, prefs, plan }: { ctx: Contexto; prefs: PreferenciasEntreno; plan: PlanEntreno }) {
  const [pedido, setPedido] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const enviar = async (texto: string) => {
    const t = texto.trim();
    if (!t || enviando) return;
    setEnviando(true);
    setMensaje(null);
    const res = await pedirCambioEntrenoIA(ctx, prefs, plan, t);
    setEnviando(false);
    if ("error" in res) return setMensaje({ tipo: "error", texto: res.error });
    guardarEntrenamiento(res.plan);
    setPedido("");
    setMensaje({ tipo: "ok", texto: "Listo, ajusté tu semana. Revisa tus sesiones y la explicación de arriba." });
  };

  return (
    <Card>
      <h2 className="flex items-center gap-2 font-semibold">
        <Sparkles className="size-4 text-primary" aria-hidden /> Pídele cambios a la IA
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Dile qué quieres distinto y ajusta tus sesiones, siempre con ejercicios seguros para ti.</p>
      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar(pedido);
        }}
      >
        <label className="sr-only" htmlFor="pedido-entreno">
          ¿Qué quieres cambiar?
        </label>
        <input
          id="pedido-entreno"
          value={pedido}
          maxLength={200}
          onChange={(e) => setPedido(e.target.value)}
          placeholder="Por ejemplo: más piernas y menos brazos"
          className="h-11 w-full rounded-xl border border-border bg-surface px-3.5 text-base sm:flex-1 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        <Boton type="submit" disabled={enviando || !pedido.trim()}>
          {enviando ? <LoaderCircle className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
          {enviando ? "Ajustando…" : "Pedir cambio"}
        </Boton>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        {SUGERENCIAS.map((x) => (
          <button
            key={x}
            type="button"
            disabled={enviando}
            onClick={() => void enviar(x)}
            className="rounded-full border px-3 py-1.5 text-xs font-medium text-muted-foreground transition hover:border-primary hover:text-primary disabled:opacity-50"
          >
            {x}
          </button>
        ))}
      </div>
      {mensaje && (
        <p role="status" className={cn("mt-3 text-sm", mensaje.tipo === "ok" ? "text-ok" : "text-risk")}>
          {mensaje.texto}
        </p>
      )}
    </Card>
  );
}
