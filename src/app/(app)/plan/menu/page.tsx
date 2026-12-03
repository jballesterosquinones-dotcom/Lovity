"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, ChefHat, Clock, Flame, LoaderCircle, RefreshCw, Send, ShoppingBasket, Sparkles, TriangleAlert, Users } from "lucide-react";
import { Boton, BotonLink, Card, Cargando, DatoChip, PageHeader, SeccionPlegable, SinPerfil } from "@/components/kit";
import { RECETA_POR_ID } from "@/data/recetas";
import { INGREDIENTES } from "@/data/recetas/ingredientes";
import { fechaLarga, formatoNumero } from "@/lib/calculos";
import {
  cambiarPlatillo,
  cantidadPorcion,
  DIAS,
  listaDelSuper,
  kcalDia,
  lunesDe,
  porcionSugerida,
  porQueTeConviene,
  recetasNoAptas,
  restricciones,
  textoPorcion,
  TIEMPOS,
  type MenuGuardado,
  type Restricciones,
  type TiempoId,
} from "@/lib/menu";
import { VistaDieta } from "@/components/plan-alimentacion";
import type { Dieta } from "@/data/nutricion-clinica";
import { miDieta } from "@/lib/clinica";
import { crearMenuConIA, pedirCambioIA, type ResultadoIA } from "@/lib/menu-ia";
import { crearContexto, type Contexto } from "@/lib/motor";
import { guardarMenu, useDatos } from "@/lib/store";
import { cn } from "@/lib/utils";

const PASOS_CREANDO = [
  "Analizando tus resultados",
  "Revisando tus alergias y lo que no comes",
  "La IA está eligiendo tus recetas",
  "Armando tu semana y tu lista del súper",
];

const SUGERENCIAS = ["Sin picante", "Más pollo y pescado", "Cosas más rápidas entre semana", "Más económico", "Más variedad en los desayunos"];

export default function MenuPage() {
  const datos = useDatos();
  if (!datos) return <Cargando />;
  const ctx = crearContexto(datos);

  const header = (
    <>
      <Link href="/plan" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Mi plan
      </Link>
      <PageHeader eyebrow="Plan de alimentación" title="Tu menú de la semana" description="Recetas mexicanas elegidas según tus resultados, tus metas y cómo comes." />
    </>
  );
  if (!ctx)
    return (
      <>
        {header}
        <SinPerfil mensaje="Tu menú se arma con tu perfil, tus análisis y cómo comes. Empieza por tu perfil." />
      </>
    );
  if (!ctx.perfil.alimentacion)
    return (
      <>
        {header}
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <p className="max-w-xl text-muted-foreground">Antes de armar tu menú necesitamos saber cómo comes: si eres vegetariano, tus alergias y lo que no te gusta.</p>
          <BotonLink href="/perfil/cuestionario">Cuéntanos cómo comes</BotonLink>
        </Card>
      </>
    );
  return (
    <>
      {header}
      <Menu ctx={ctx} menu={datos.menu ?? null} />
    </>
  );
}

function Menu({ ctx, menu }: { ctx: Contexto; menu: MenuGuardado | null }) {
  const r = restricciones(ctx);
  const [creando, setCreando] = useState(-1);
  const [pendiente, setPendiente] = useState<ResultadoIA | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  // Plan de alimentación de su nutrióloga (si lo tiene): los menús con IA lo respetan.
  const [dieta, setDieta] = useState<Dieta | null>(null);
  useEffect(() => {
    let vigente = true;
    void miDieta()
      .then((d) => vigente && setDieta(d))
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, []);

  // La animación avanza mientras la IA trabaja; se queda en el último paso hasta que llega la respuesta.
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
        guardarMenu(pendiente.menu);
        setAviso(pendiente.aviso ?? null);
      }
      setPendiente(null);
      setCreando(-1);
    }, 500);
    return () => clearTimeout(t);
  }, [creando, pendiente]);

  // Con plan de su nutrióloga ya no aplica el «mejor con un nutriólogo».
  if (r.bloqueo && !dieta)
    return (
      <Card className="flex gap-4">
        <TriangleAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
        <div>
          <p className="font-semibold">Para ti, mejor con un nutriólogo</p>
          <p className="mt-1 leading-relaxed text-muted-foreground">{r.bloqueo}</p>
        </div>
      </Card>
    );

  const crear = () => {
    setError(null);
    setAviso(null);
    setPendiente(null);
    setCreando(0);
    void crearMenuConIA(ctx, dieta).then(setPendiente);
  };

  if (creando >= 0) return <Creando paso={creando} />;

  return (
    <div className="space-y-8">
      {dieta && (
        <div>
          <VistaDieta d={dieta} compacta />
          <p className="mt-2 text-xs text-muted-foreground">Tus menús con IA respetan este plan de tu nutrióloga. Lo completo está en «Mi especialista».</p>
        </div>
      )}
      {r.avisos.map((a) => (
        <div key={a} className="flex gap-3 rounded-2xl border border-warn/25 bg-warn-soft px-5 py-4 text-sm text-warn">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
          <p className="leading-relaxed">{a}</p>
        </div>
      ))}
      {error && <p className="rounded-2xl border border-risk/25 bg-risk-soft px-5 py-4 text-sm text-risk">{error}</p>}
      {aviso && <p className="rounded-2xl border border-dashed px-5 py-4 text-sm text-muted-foreground">{aviso}</p>}
      {menu ? <Semana ctx={ctx} r={r} menu={menu} onCrear={crear} dieta={dieta} /> : <Portada r={r} onCrear={crear} />}
    </div>
  );
}

/** Para qué está pensado el menú, sin repetir: "tu colesterol", "tu azúcar", "bajar de peso". */
function pensadoPara(r: Restricciones): string[] {
  return [...new Set(Object.values(r.motivos).map((m) => m!.replace(/^por /, "").replace(/^para /, "")))];
}

function Portada({ r, onCrear }: { r: Restricciones; onCrear: () => void }) {
  const para = pensadoPara(r);
  return (
    <section className="relative overflow-hidden rounded-3xl bg-sidebar px-6 py-10 text-white sm:px-10 sm:py-12">
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-sidebar-accent/15 blur-3xl" aria-hidden />
      <span className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide text-sidebar-accent">
        <Sparkles className="size-3.5" aria-hidden /> Plan con IA
      </span>
      <h2 className="mt-5 max-w-xl font-heading text-3xl font-medium tracking-tight sm:text-4xl">Tu semana de comidas, hecha a tu medida</h2>
      <p className="mt-3 max-w-xl leading-relaxed text-white/75">
        7 días de desayunos, colaciones, comidas y cenas con recetas mexicanas sencillas, más tu lista del súper. Sin nada que no puedas o no quieras comer.
      </p>
      {para.length > 0 && (
        <p className="mt-6 flex flex-wrap items-center gap-2 text-sm text-white/75">
          Pensado para:
          {para.map((p) => (
            <span key={p} className="rounded-full bg-white/10 px-2.5 py-1 font-medium text-white">
              {p}
            </span>
          ))}
        </p>
      )}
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

function Semana({ ctx, r, menu, onCrear, dieta }: { ctx: Contexto; r: Restricciones; menu: MenuGuardado; onCrear: () => void; dieta: Dieta | null }) {
  const hoy = (new Date().getDay() + 6) % 7;
  const [dia, setDia] = useState(menu.semana === lunesDe() ? hoy : 0);
  const noAptas = recetasNoAptas(menu, ctx);
  const del = menu.dias[dia];
  const porcion = porcionSugerida(menu, r);

  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted-foreground">Semana del {fechaLarga(menu.semana)}</p>
          {menu.semana !== lunesDe() && (
            <p className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-3 py-1 text-xs font-semibold text-warn">
              <TriangleAlert className="size-3.5" aria-hidden /> Este menú es de una semana pasada: crea el de esta semana.
            </p>
          )}
          <p className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
            <span className="inline-flex items-center gap-1.5">
              <Flame className="size-4" aria-hidden /> Tu referencia: unas {formatoNumero(r.kcalObjetivo, 0)} kcal al día
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ChefHat className="size-4" aria-hidden /> Tu porción: {textoPorcion(porcion)} de cada receta
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Users className="size-4" aria-hidden /> Lista del súper para {r.personas} {r.personas === 1 ? "persona" : "personas"}
            </span>
          </p>
        </div>
        <Boton variant="secondary" onClick={onCrear}>
          <RefreshCw className="size-4" aria-hidden /> Crear otro menú
        </Boton>
      </div>

      {noAptas.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-warn/25 bg-warn-soft px-5 py-4 text-sm text-warn">
          <p>Cambiaste tu perfil y {noAptas.length === 1 ? "1 platillo ya no es apto" : `${noAptas.length} platillos ya no son aptos`} para ti.</p>
          <Boton variant="secondary" onClick={onCrear}>
            Rehacer mi menú
          </Boton>
        </div>
      )}

      {menu.resumen && (
        <div className="flex gap-4 rounded-2xl bg-sidebar px-5 py-5 text-white sm:px-6">
          <Sparkles className="mt-0.5 size-5 shrink-0 text-sidebar-accent" aria-hidden />
          <div>
            <p className="text-xs font-semibold tracking-[0.12em] text-sidebar-accent uppercase">Por qué este menú</p>
            <p className="mt-1.5 leading-relaxed text-white/90">{menu.resumen}</p>
          </div>
        </div>
      )}

      <div role="tablist" aria-label="Día de la semana" className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
        {DIAS.map((d, i) => (
          <button
            key={d}
            type="button"
            role="tab"
            aria-selected={i === dia}
            onClick={() => setDia(i)}
            className={cn(
              "shrink-0 rounded-xl border px-4 py-2.5 text-sm font-semibold transition",
              i === dia ? "border-sidebar bg-sidebar text-white" : "bg-card text-muted-foreground hover:text-foreground",
            )}
          >
            {d}
            {menu.semana === lunesDe() && i === hoy && <span className="ml-1.5 text-xs font-medium opacity-75">· hoy</span>}
          </button>
        ))}
      </div>

      <section role="tabpanel" aria-label={DIAS[dia]} className="space-y-3">
        <h2 className="sr-only">Menú del {DIAS[dia].toLowerCase()}</h2>
        {TIEMPOS.filter((t) => del[t.id]).map((t) => (
          <Platillo
            key={t.id + del[t.id]}
            nombreTiempo={t.nombre}
            id={del[t.id]!}
            porcion={porcion}
            r={r}
            onCambiar={() => guardarMenu(cambiarPlatillo(menu, dia, t.id as TiempoId, ctx))}
          />
        ))}
        <p className="px-1 text-sm text-muted-foreground">
          Con tu porción de {textoPorcion(porcion)}, este día suma unas {formatoNumero(kcalDia(del) * porcion, 0)} kcal. Si tienes más o menos hambre, ajusta sobre todo tortilla, arroz o aceite.
        </p>
      </section>

      <PedirCambios ctx={ctx} menu={menu} dieta={dieta} />

      <ListaSuper menu={menu} personas={r.personas} porcion={porcion} />

      <p className="text-xs leading-relaxed text-muted-foreground">
        {menu.fuente === "ia"
          ? "Menú elegido con IA entre recetas revisadas que la app filtró según tus datos; la app revisa cada platillo antes de mostrártelo."
          : "Menú armado por el motor de la app a partir de tus datos y un recetario revisado."}{" "}
        Las calorías son aproximadas. No sustituye la consulta con un nutriólogo.
      </p>
    </>
  );
}

function Platillo({ nombreTiempo, id, porcion, r, onCambiar }: { nombreTiempo: string; id: string; porcion: number; r: Restricciones; onCambiar: () => void }) {
  const receta = RECETA_POR_ID[id];
  if (!receta) return null;
  const razones = porQueTeConviene(receta, r);
  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-start gap-x-4 gap-y-3 p-5 sm:p-6">
        <div className="min-w-0 flex-1">
          <p className="text-xs font-semibold tracking-[0.12em] text-primary uppercase">{nombreTiempo}</p>
          <h3 className="mt-1 text-[15px] font-semibold">{receta.nombre}</h3>
          <p className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Clock className="size-3.5" aria-hidden /> {receta.minutos} min
            </span>
            <span>{Math.round(receta.kcal * porcion)} kcal aprox.</span>
            <span>{Math.round(receta.proteina * porcion)} g de proteína</span>
          </p>
          {razones.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-1.5">
              {razones.map((x) => (
                <DatoChip key={x}>{x}</DatoChip>
              ))}
            </div>
          )}
        </div>
        <Boton variant="secondary" onClick={onCambiar} className="h-9 px-3 text-xs">
          <RefreshCw className="size-3.5" aria-hidden /> Cambiar
        </Boton>
      </div>
      <details className="group border-t">
        <summary className="flex cursor-pointer list-none items-center gap-2 px-5 py-3 text-sm font-medium text-muted-foreground hover:text-foreground sm:px-6">
          <ChefHat className="size-4" aria-hidden /> <span className="group-open:hidden">Ver receta</span>
          <span className="hidden group-open:inline">Ocultar receta</span>
        </summary>
        <div className="grid gap-6 px-5 pb-6 text-sm sm:grid-cols-[1fr_1.4fr] sm:px-6">
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Ingredientes (tu porción: {textoPorcion(porcion)})</p>
            <ul className="mt-2 space-y-1.5">
              {receta.ingredientes.map(([ing, cant]) => (
                <li key={ing} className="flex justify-between gap-3">
                  <span>{INGREDIENTES[ing]?.nombre ?? ing}</span>
                  <span className="shrink-0 text-muted-foreground tabular-nums">{cantidadPorcion(ing, cant * porcion)}</span>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Preparación</p>
            <ol className="mt-2 space-y-2">
              {receta.pasos.map((p, i) => (
                <li key={p} className="flex gap-3 leading-relaxed">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft text-[11px] font-semibold text-primary">{i + 1}</span>
                  {p}
                </li>
              ))}
            </ol>
          </div>
        </div>
      </details>
    </Card>
  );
}

function ListaSuper({ menu, personas, porcion }: { menu: MenuGuardado; personas: number; porcion: number }) {
  const clave = `saludplus:super:${menu.creado}`;
  const [marcados, setMarcados] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(clave) ?? "[]");
    } catch {
      return [];
    }
  });
  const alternar = (id: string) => {
    const nuevos = marcados.includes(id) ? marcados.filter((x) => x !== id) : [...marcados, id];
    setMarcados(nuevos);
    try {
      localStorage.setItem(clave, JSON.stringify(nuevos));
    } catch {
      // Sin almacenamiento: las marcas solo duran esta visita.
    }
  };
  const lista = listaDelSuper(menu, personas, porcion);
  const total = lista.reduce((s, g) => s + g.articulos.length, 0);
  return (
    <SeccionPlegable
      titulo={
        <>
          <ShoppingBasket className="size-4" aria-hidden /> Lista del súper
        </>
      }
      cuenta={total}
      resumen={`${marcados.length} de ${total} en tu carrito · para ${personas} ${personas === 1 ? "persona" : "personas"} toda la semana`}
    >
      <Card className="grid gap-x-8 gap-y-6 sm:grid-cols-2">
        {lista.map((g) => (
          <div key={g.pasillo}>
            <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{g.pasillo}</p>
            <ul className="mt-2 space-y-1">
              {g.articulos.map((a) => {
                const hecho = marcados.includes(a.id);
                return (
                  <li key={a.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-lg px-2 py-1.5 text-sm hover:bg-muted/60">
                      <input type="checkbox" checked={hecho} onChange={() => alternar(a.id)} className="size-4 accent-[var(--primary)]" />
                      <span className={cn("flex-1", hecho && "text-muted-foreground line-through")}>{a.nombre}</span>
                      <span className="shrink-0 text-muted-foreground tabular-nums">{a.cantidad}</span>
                    </label>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </Card>
    </SeccionPlegable>
  );
}

function PedirCambios({ ctx, menu, dieta }: { ctx: Contexto; menu: MenuGuardado; dieta: Dieta | null }) {
  const [pedido, setPedido] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);

  const enviar = async (texto: string) => {
    const t = texto.trim();
    if (!t || enviando) return;
    setEnviando(true);
    setMensaje(null);
    const res = await pedirCambioIA(ctx, menu, t, dieta);
    setEnviando(false);
    if ("error" in res) return setMensaje({ tipo: "error", texto: res.error });
    guardarMenu(res.menu);
    setPedido("");
    setMensaje({ tipo: "ok", texto: "Listo, ajusté tu semana. Revisa los días y la explicación de arriba." });
  };

  return (
    <Card>
      <h2 className="flex items-center gap-2 font-semibold">
        <Sparkles className="size-4 text-primary" aria-hidden /> Pídele cambios a la IA
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">Dile qué quieres distinto y ajusta tu semana, siempre con recetas seguras para ti.</p>
      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void enviar(pedido);
        }}
      >
        <label className="sr-only" htmlFor="pedido-ia">
          ¿Qué quieres cambiar?
        </label>
        <input
          id="pedido-ia"
          value={pedido}
          maxLength={200}
          onChange={(e) => setPedido(e.target.value)}
          placeholder="Por ejemplo: sin picante y más pescado"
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
