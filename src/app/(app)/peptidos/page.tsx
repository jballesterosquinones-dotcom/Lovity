"use client";

import Link from "next/link";
import { useEffect } from "react";
import { BookOpen, ChevronDown, ChevronRight, CircleCheck, CircleHelp, CircleX, ShieldAlert, ShieldCheck, TriangleAlert, type LucideIcon } from "lucide-react";
import { Badge, BotonLink, Card, Cargando, DatoChip, EstadoBadge, EvidenciaDetalle, GrupoVeredicto, MetaBadge, NivelEvidenciaIndicador, PageHeader, VeredictoBadge } from "@/components/kit";
import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { PEPTIDOS, type EstadoFiltro, type Peptido, type ResultadoPeptido } from "@/data/peptidos";
import { USO_PEPTIDOS, type ComoSeUsa } from "@/data/uso-peptidos";
import { estadoImc, evaluarBiomarcador, formatoNumero } from "@/lib/calculos";
import { crearContexto, metaCoincidente, type Contexto } from "@/lib/motor";
import { useDatos } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Estado, Veredicto } from "@/lib/tipos";

const ORDEN_GRUPOS: Veredicto[] = ["recomendado", "precaucion", "no_necesario", "no_recomendado", "faltan_datos"];

type RevisionFiltro = { nombre: string; estado: EstadoFiltro; detalle: string };
type ValorClave = { clave: string; nombre: string; valor?: string; estado?: Estado; etiqueta?: string };
type Item = { p: Peptido; r: ResultadoPeptido | null; meta?: string; filtros: RevisionFiltro[]; valores: ValorClave[] };

function valoresClave(p: Peptido, c: Contexto): ValorClave[] {
  return p.valoresClave.map((clave) => {
    if (clave === "imc") return { clave, nombre: "Índice de masa corporal (IMC)", valor: formatoNumero(c.imc), ...estadoImc(c.imc) };
    const b = BIOMARCADOR_POR_CLAVE[clave];
    const x = c.v(clave);
    if (x === undefined) return { clave, nombre: b.nombre };
    const tramo = evaluarBiomarcador(b, x, c.sexo);
    return { clave, nombre: b.nombre, valor: `${formatoNumero(x, 2)} ${b.unidad}`, estado: tramo.estado, etiqueta: tramo.etiqueta };
  });
}

export default function PeptidosPage() {
  const datos = useDatos();
  const listo = !!datos;

  // Al llegar desde la lista completa (/peptidos#p-semaglutida), se abre esa ficha y se muestra.
  useEffect(() => {
    if (!listo) return;
    const id = window.location.hash.slice(1);
    const el = id ? document.getElementById(id) : null;
    if (!el) return;
    // La ficha puede estar dentro de un grupo plegado: se abren el grupo y la ficha.
    for (let grupo = el.parentElement?.closest("details"); grupo; grupo = grupo.parentElement?.closest("details")) grupo.open = true;
    const ficha = el.querySelector("details");
    if (ficha) ficha.open = true;
    el.scrollIntoView({ block: "start" });
  }, [listo]);

  if (!datos) return <Cargando />;
  const ctx = crearContexto(datos);

  const lista: Item[] = PEPTIDOS.map((p) => {
    const r = ctx ? p.evaluar(ctx) : null;
    return {
      p,
      r,
      meta: ctx && r ? metaCoincidente(p.metas, r.veredicto, ctx) : undefined,
      filtros: ctx ? p.filtros.map((f) => ({ nombre: f.nombre, ...f.revisar(ctx) })) : [],
      valores: ctx ? valoresClave(p, ctx) : [],
    };
  });

  return (
    <>
      <PageHeader
        eyebrow={`${PEPTIDOS.filter((p) => !p.noEsPeptido).length} péptidos evaluados`}
        title="Péptidos"
        description="Qué dice la ciencia de cada péptido y si tiene sentido para ti, según tus propios datos."
      />

      <div className="mb-4 flex gap-3 rounded-2xl border border-warn/25 bg-warn-soft px-5 py-4">
        <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
        <p className="text-sm leading-relaxed text-warn">
          Esta información es para platicar con tu médico, nunca para automedicarte. Muchos péptidos que se venden en internet no están aprobados, no
          tienen estudios en humanos y no tienen control de calidad.{" "}
          <Link href="/especialistas" className="font-semibold underline underline-offset-2">
            Encuentra a quién consultar
          </Link>
          .
        </p>
      </div>

      <Link
        href="/peptidos/conoce"
        className="group mb-10 flex items-center gap-4 rounded-2xl bg-sidebar px-5 py-4 text-white shadow-card transition hover:bg-sidebar/95 sm:px-6"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-sidebar-accent">
          <BookOpen className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">Conoce más de los péptidos</span>
          <span className="mt-0.5 block text-sm text-white/70">Qué son, cómo leer la evidencia, la lista completa de los que existen y un curso gratuito para ir a fondo.</span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-white/60 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </Link>

      {!ctx ? (
        <>
          <Card className="mb-8 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">Completa tu perfil para ver cuáles podrían ayudarte y cuáles no te convienen.</p>
            <BotonLink href="/perfil/cuestionario">Completar mi perfil</BotonLink>
          </Card>
          <h2 className="sr-only">Catálogo de péptidos</h2>
          <div className="space-y-3">
            {lista.map((it) => (
              <FichaPeptido key={it.p.id} {...it} />
            ))}
          </div>
        </>
      ) : (
        <div className="space-y-10">
          {ORDEN_GRUPOS.map((v) => {
            // Dentro de cada veredicto van primero los péptidos que sirven a alguna meta de la persona.
            const grupo = lista.filter((it) => it.r!.veredicto === v).sort((a, b) => Number(!!b.meta) - Number(!!a.meta));
            if (!grupo.length) return null;
            // Solo el primer grupo con contenido se abre de entrada; los demás se despliegan con un clic.
            const primero = ORDEN_GRUPOS.find((x) => lista.some((it) => it.r!.veredicto === x));
            return (
              <GrupoVeredicto key={v} veredicto={v} cuenta={grupo.length} vistaPrevia={grupo.map((it) => it.p.nombre)} abierto={v === primero}>
                {grupo.map((it) => (
                  <FichaPeptido key={it.p.id} {...it} />
                ))}
              </GrupoVeredicto>
            );
          })}
        </div>
      )}
    </>
  );
}

const TONO_TIPO = { "Medicamento aprobado": "primary", "Suplemento alimenticio": "neutral", "En investigación (no aprobado)": "warn" } as const;

function FichaPeptido({ p, r, meta, filtros, valores }: Item) {
  return (
    <Card className="scroll-mt-24 p-0" id={`p-${p.id}`}>
      <details className="group">
        <summary className="flex cursor-pointer list-none items-start gap-4 p-6">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-[15px] font-semibold">{p.nombre}</h3>
              <Badge tone={TONO_TIPO[p.tipo]}>{p.tipo}</Badge>
              {p.noEsPeptido && <Badge tone="neutral">No es un péptido</Badge>}
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground" title={`Evidencia nivel ${p.evidencia.nivel}`}>
                <NivelEvidenciaIndicador nivel={p.evidencia.nivel} />
                <span className="sr-only">Evidencia nivel {p.evidencia.nivel}</span>
              </span>
            </div>
            <p className="mt-1 text-sm text-muted-foreground">{p.paraQueSeEstudia}</p>
            {r && (
              <div className="mt-4 rounded-xl bg-muted/60 p-4">
                <div className="flex flex-wrap gap-1.5">
                  <VeredictoBadge veredicto={r.veredicto} />
                  {meta && <MetaBadge meta={meta} />}
                </div>
                <p className="mt-2 text-sm leading-relaxed">{r.motivo}</p>
                {r.datos.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {r.datos.map((d) => (
                      <DatoChip key={d}>{d}</DatoChip>
                    ))}
                  </div>
                )}
                {filtros.length > 0 && <ResumenSeguridad filtros={filtros} />}
              </div>
            )}
          </div>
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-full border text-muted-foreground transition-colors group-hover:text-foreground">
            <ChevronDown className="size-4 transition-transform group-open:rotate-180" aria-hidden />
            <span className="sr-only">Ver ficha completa</span>
          </span>
        </summary>

        <div className="space-y-6 border-t px-6 py-6 text-sm">
          <Bloque titulo="¿Qué es?">{p.queEs}</Bloque>
          {filtros.length > 0 && <RevisionSeguridad filtros={filtros} />}
          {valores.length > 0 && <TusValores valores={valores} />}
          {USO_PEPTIDOS[p.id] && <ComoSeUsaBloque uso={USO_PEPTIDOS[p.id]} />}
          <Protocolo p={p} />
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-dashed px-5 py-4">
            <p className="text-muted-foreground">¿Ya lo usas o vas a empezar? Lleva el registro de tu dosis, aplicaciones y efectos.</p>
            <BotonLink href={`/progreso?agregar=peptido:${p.id}`} variant="secondary">
              Dar seguimiento
            </BotonLink>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Regulacion titulo="Estados Unidos (FDA)" texto={p.regulacion.fda} />
            <Regulacion titulo="México" texto={p.regulacion.mexico} />
            {p.regulacion.deporte && <Regulacion titulo="Deporte" texto={p.regulacion.deporte} />}
          </div>
          <div className="grid gap-6 sm:grid-cols-2">
            <Bloque titulo="No se recomienda si…">
              <ul className="space-y-1.5">
                {p.contraindicaciones.map((c) => (
                  <li key={c} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-risk-fill" aria-hidden />
                    {c}
                  </li>
                ))}
              </ul>
            </Bloque>
            <Bloque titulo="Efectos adversos conocidos">
              <ul className="space-y-1.5">
                {p.efectosAdversos.map((e) => (
                  <li key={e} className="flex gap-2">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-warn-fill" aria-hidden />
                    {e}
                  </li>
                ))}
              </ul>
            </Bloque>
          </div>
          <EvidenciaDetalle evidencia={p.evidencia} />
        </div>
      </details>
    </Card>
  );
}

function Regulacion({ titulo, texto }: { titulo: string; texto: string }) {
  const aprobado = /^Aprobad|^Disponible|Suplemento|suplemento/.test(texto);
  return (
    <div className="rounded-xl border p-4">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{titulo}</p>
      <p className={cn("mt-1.5 leading-relaxed", aprobado ? "text-foreground" : "text-muted-foreground")}>{texto}</p>
    </div>
  );
}

function Bloque({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="font-semibold">{titulo}</p>
      <div className="mt-2 leading-relaxed text-muted-foreground">{children}</div>
    </div>
  );
}

// ---------------------------------------------------------------- Revisión de seguridad

const FILTRO_UI: Record<EstadoFiltro, { icono: LucideIcon; clase: string; etiqueta: string }> = {
  ok: { icono: CircleCheck, clase: "text-ok", etiqueta: "Sin problema" },
  cuidado: { icono: TriangleAlert, clase: "text-warn", etiqueta: "A vigilar" },
  alerta: { icono: CircleX, clase: "text-risk", etiqueta: "Alerta" },
  sin_dato: { icono: CircleHelp, clase: "text-muted-foreground", etiqueta: "Sin dato" },
};

function ResumenSeguridad({ filtros }: { filtros: RevisionFiltro[] }) {
  const cuenta = (e: EstadoFiltro) => filtros.filter((f) => f.estado === e).length;
  const partes = [
    cuenta("alerta") && `${cuenta("alerta")} con alerta`,
    cuenta("cuidado") && `${cuenta("cuidado")} a vigilar`,
    cuenta("ok") && `${cuenta("ok")} sin problema`,
    cuenta("sin_dato") && `${cuenta("sin_dato")} sin dato`,
  ].filter(Boolean);
  const peor: EstadoFiltro = cuenta("alerta") ? "alerta" : cuenta("cuidado") ? "cuidado" : "ok";
  const Icono = peor === "ok" ? ShieldCheck : ShieldAlert;
  return (
    <p className="mt-3 flex items-center gap-2 border-t border-foreground/5 pt-3 text-xs text-muted-foreground">
      <Icono className={cn("size-4 shrink-0", FILTRO_UI[peor].clase)} aria-hidden />
      <span>
        Revisión de seguridad: {filtros.length} {filtros.length === 1 ? "punto" : "puntos"} · {partes.join(" · ")}
      </span>
    </p>
  );
}

function RevisionSeguridad({ filtros }: { filtros: RevisionFiltro[] }) {
  return (
    <div>
      <p className="font-semibold">Revisión de seguridad</p>
      <p className="mt-1 text-muted-foreground">Lo que revisamos con tu perfil y tus estudios antes de darte el resultado.</p>
      <ul className="mt-3 divide-y rounded-xl border">
        {filtros.map((f) => {
          const ui = FILTRO_UI[f.estado];
          return (
            <li key={f.nombre} className="flex items-start gap-3 px-4 py-3">
              <ui.icono className={cn("mt-0.5 size-4 shrink-0", ui.clase)} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="font-medium">{f.nombre}</p>
                <p className="text-muted-foreground">{f.detalle}</p>
              </div>
              <span className={cn("shrink-0 text-xs font-semibold", ui.clase)}>{ui.etiqueta}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ---------------------------------------------------------------- Tus valores

function TusValores({ valores }: { valores: ValorClave[] }) {
  const faltan = valores.filter((v) => !v.valor).length;
  return (
    <div>
      <p className="font-semibold">Tus valores que importan para este péptido</p>
      <ul className="mt-3 divide-y rounded-xl border">
        {valores.map((v) => (
          <li key={v.clave} className="flex flex-wrap items-center gap-x-3 gap-y-1.5 px-4 py-3">
            {v.clave === "imc" ? (
              <span className="w-full font-medium sm:w-auto sm:min-w-0 sm:flex-1">{v.nombre}</span>
            ) : (
              <Link href={`/resultados/${v.clave}`} className="w-full font-medium underline-offset-4 hover:underline sm:w-auto sm:min-w-0 sm:flex-1">
                {v.nombre}
              </Link>
            )}
            {v.valor ? (
              <>
                <span className="font-semibold tabular-nums">{v.valor}</span>
                {v.estado && <EstadoBadge estado={v.estado}>{v.etiqueta}</EstadoBadge>}
              </>
            ) : (
              <span className="text-muted-foreground">Sin dato</span>
            )}
          </li>
        ))}
      </ul>
      {faltan > 0 && (
        <p className="mt-2 text-muted-foreground">
          Te {faltan === 1 ? "falta 1 valor" : `faltan ${faltan} valores`}.{" "}
          <Link href="/resultados/capturar" className="font-medium text-primary underline-offset-4 hover:underline">
            Sube tu estudio
          </Link>{" "}
          para una revisión más completa.
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Cómo se usa

function Lista({ titulo, items, punto = "bg-primary" }: { titulo: string; items: string[]; punto?: string }) {
  return (
    <div>
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">{titulo}</p>
      <ul className="mt-2 space-y-1.5">
        {items.map((a) => (
          <li key={a} className="flex gap-2 leading-relaxed">
            <span className={cn("mt-2 size-1 shrink-0 rounded-full", punto)} aria-hidden />
            {a}
          </li>
        ))}
      </ul>
    </div>
  );
}

function ComoSeUsaBloque({ uso }: { uso: ComoSeUsa }) {
  return (
    <div>
      <p className="font-semibold">Cómo se usa: lo que se conoce</p>
      <p className="mt-1 text-muted-foreground">
        {uso.dosis.length ? "Según la etiqueta oficial o los estudios, para que sepas qué esperar. La dosis siempre la define tu médico." : "Lo que dicen los estudios sobre su dosis."}
      </p>

      {uso.dosis.length > 0 ? (
        <ol className="mt-3 grid gap-2 [grid-template-columns:repeat(auto-fit,minmax(9.5rem,1fr))]">
          {uso.dosis.map((d, i) => (
            <li key={d.etapa} className="rounded-xl border p-3">
              <p className="text-xs font-semibold text-primary">
                <span className="sr-only">Paso {i + 1}: </span>
                {d.etapa}
              </p>
              <p className="mt-1 font-semibold leading-snug">{d.detalle}</p>
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-3 flex gap-3 rounded-xl border border-dashed p-4">
          <CircleHelp className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div>
            <p className="font-medium">Sin dosis establecida</p>
            <p className="mt-0.5 leading-relaxed text-muted-foreground">{uso.nota}</p>
          </div>
        </div>
      )}
      {uso.dosis.length > 0 && uso.nota && <p className="mt-2 leading-relaxed text-muted-foreground">{uso.nota}</p>}

      {(uso.aplicacion.length > 0 || uso.llevarloMejor) && (
        <div className="mt-5 grid gap-6 sm:grid-cols-2">
          {uso.aplicacion.length > 0 && <Lista titulo="Cómo se aplica" items={uso.aplicacion} />}
          {uso.llevarloMejor && <Lista titulo="Para llevarlo mejor" items={uso.llevarloMejor} punto="bg-ok-fill" />}
        </div>
      )}

      {uso.advertencia && (
        <div className="mt-5 flex gap-3 rounded-xl border border-warn/25 bg-warn-soft px-4 py-3">
          <TriangleAlert className="mt-0.5 size-4 shrink-0 text-warn" aria-hidden />
          <p className="leading-relaxed text-warn">{uso.advertencia}</p>
        </div>
      )}
      <p className="mt-3 text-xs text-muted-foreground">Fuente: {uso.fuente}</p>
    </div>
  );
}

// ---------------------------------------------------------------- Protocolo

function Protocolo({ p }: { p: Peptido }) {
  const vacio = !p.antesDeEmpezar.length && !p.seguimiento.length;
  if (vacio && p.tipo !== "En investigación (no aprobado)") return null;
  return (
    <div className="rounded-xl bg-muted/60 p-5">
      <p className="font-semibold">Si lo platicas con tu médico</p>
      {vacio ? (
        <p className="mt-2 leading-relaxed text-muted-foreground">
          No existe un protocolo validado de estudios ni de seguimiento: al no estar aprobado ni probado en ensayos con personas, nadie sabe con
          certeza qué vigilar ni cada cuándo.
        </p>
      ) : (
        <div className="mt-3 grid gap-6 sm:grid-cols-2">
          {p.antesDeEmpezar.length > 0 && (
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Antes de empezar</p>
              <ul className="mt-2 space-y-1.5">
                {p.antesDeEmpezar.map((a) => (
                  <li key={a} className="flex gap-2 leading-relaxed">
                    <span className="mt-2 size-1 shrink-0 rounded-full bg-primary" aria-hidden />
                    {a}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {p.seguimiento.length > 0 && (
            <div>
              <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Durante el uso</p>
              <dl className="mt-2 space-y-2.5">
                {p.seguimiento.map((s) => (
                  <div key={s.cuando + s.que}>
                    <dt className={cn("text-xs font-semibold", s.cuando === "Señal de alarma" ? "text-risk" : "text-primary")}>{s.cuando}</dt>
                    <dd className="leading-relaxed">{s.que}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
