"use client";

import { useEffect } from "react";
import Link from "next/link";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { EdadBiologicaCard } from "@/components/edad-biologica";
import { BotonLink, Card, Cargando, Confirmar, EstadoBadge, EstadoPunto, PageHeader, SeccionPlegable, SeccionTitulo, SinPerfil } from "@/components/kit";
import { RangoMini } from "@/components/rango";
import { CambiosLista, ProximoEstudioCard } from "@/components/seguimiento";
import { cambiosEntreEstudios, proximoEstudio } from "@/lib/seguimiento";
import { BIOMARCADORES, CATEGORIAS } from "@/data/biomarcadores";
import { evaluarBiomarcador, fechaLarga, formatoNumero, plural, valoresActuales } from "@/lib/calculos";
import { borrarEstudio, useDatos } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { Estado } from "@/lib/tipos";

const ETIQUETA_ESTADO: Record<Estado, string> = { risk: "prioridad", warn: "atención", ok: "en rango" };

export default function ResultadosPage() {
  const datos = useDatos();
  const listo = !!datos;

  // Si se llega con un ancla (p. ej. /resultados#corazon desde Inicio), se abre esa categoría y se lleva la vista hasta ella.
  useEffect(() => {
    if (!listo) return;
    const el = document.getElementById(decodeURIComponent(window.location.hash.slice(1)));
    if (!el) return;
    if (el instanceof HTMLDetailsElement) el.open = true;
    el.scrollIntoView();
  }, [listo]);

  if (!datos) return <Cargando />;
  const perfil = datos.perfil;

  const header = (
    <PageHeader
      eyebrow="Análisis de sangre"
      title="Mis resultados"
      description="Cada valor explicado en simple: qué es, por qué te importa y qué hacer."
    >
      {perfil && (
        <BotonLink href="/resultados/capturar">
          <Plus className="size-4" aria-hidden /> Capturar resultados
        </BotonLink>
      )}
    </PageHeader>
  );

  if (!perfil)
    return (
      <>
        {header}
        <SinPerfil mensaje="Primero completa tu perfil: los rangos normales dependen de tu edad y sexo." />
      </>
    );

  const valores = valoresActuales(datos.mediciones, perfil);
  const fechas = [...new Set(datos.mediciones.map((m) => m.fecha))].sort().reverse();

  if (fechas.length === 0)
    return (
      <>
        {header}
        <Card className="px-6 py-12 text-center">
          <p className="font-heading font-medium text-3xl">Aún no hay análisis</p>
          <p className="mx-auto mt-3 max-w-md text-muted-foreground">
            Captura los valores de tu último estudio de sangre. No necesitas todos: con los que tengas empezamos.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            <BotonLink href="/resultados/capturar">Capturar mi estudio</BotonLink>
            <BotonLink href="/marketplace" variant="secondary">
              ¿Aún no te los haces? Qué pedir y dónde
            </BotonLink>
          </div>
        </Card>
      </>
    );

  const resumen = { ok: 0, warn: 0, risk: 0 };
  for (const v of Object.values(valores)) {
    const b = BIOMARCADORES.find((x) => x.clave === v.clave);
    if (b) resumen[evaluarBiomarcador(b, v.valor, perfil.sexo).estado]++;
  }
  const total = resumen.ok + resumen.warn + resumen.risk;

  // Categorías con su peor estado: de entrada se abren solo las que tienen lo más urgente.
  const categorias = CATEGORIAS.map((cat) => {
    const items = BIOMARCADORES.filter((b) => b.categoria === cat.id && valores[b.clave]);
    const cuenta = { ok: 0, warn: 0, risk: 0 };
    for (const b of items) cuenta[evaluarBiomarcador(b, valores[b.clave].valor, perfil.sexo).estado]++;
    const peor: Estado = cuenta.risk ? "risk" : cuenta.warn ? "warn" : "ok";
    return { cat, items, cuenta, peor };
  }).filter((c) => c.items.length);
  // Se abren las de prioridad; si no hay, solo la primera con algo que vigilar (o la primera, si todo está en rango).
  const primeraUrgente = categorias.findIndex((c) => c.peor === (resumen.warn ? "warn" : "ok"));
  const abrir = (i: number) => (resumen.risk ? categorias[i].peor === "risk" : i === primeraUrgente);

  const proximo = proximoEstudio(datos);
  const cambios = cambiosEntreEstudios(datos);

  return (
    <>
      {header}
      <div className="grid gap-4 md:grid-cols-3">
        <EdadBiologicaCard valores={valores} perfil={perfil} />
        <Card className="md:col-span-2">
          <p className="text-sm font-medium text-muted-foreground">Resumen de tus {total} valores</p>
          <div className="mt-5 flex h-2 gap-1 overflow-hidden rounded-full">
            {(["ok", "warn", "risk"] as const).map(
              (e) => resumen[e] > 0 && <div key={e} className={cn("rounded-full", { ok: "bg-ok-fill", warn: "bg-warn-fill", risk: "bg-risk-fill" }[e])} style={{ flex: resumen[e] }} />,
            )}
          </div>
          <div className="mt-5 grid grid-cols-3 gap-3">
            <Contador n={resumen.ok} etiqueta="En rango" color="text-ok" />
            <Contador n={resumen.warn} etiqueta="Atención" color="text-warn" />
            <Contador n={resumen.risk} etiqueta="Prioridad" color="text-risk" />
          </div>
          <p className="mt-5 text-sm text-muted-foreground">Toca cualquier valor para ver qué significa y qué puedes hacer.</p>
        </Card>
      </div>

      <section id="seguimiento" className="mt-10 grid scroll-mt-24 items-start gap-6 lg:grid-cols-[1fr_1.3fr]">
        {proximo && <ProximoEstudioCard p={proximo} />}
        {cambios.length > 0 ? (
          <CambiosLista cambios={cambios} />
        ) : (
          <Card className="flex items-center text-sm text-muted-foreground">
            Cuando captures tu siguiente estudio, aquí verás qué valores mejoraron y cuáles empeoraron.
          </Card>
        )}
      </section>

      <div className="mt-12 space-y-4">
        {categorias.map(({ cat, items, cuenta }, i) => {
          const fuera = items.filter((b) => evaluarBiomarcador(b, valores[b.clave].valor, perfil.sexo).estado !== "ok").map((b) => b.nombre.split(" (")[0]);
          return (
            <SeccionPlegable
              key={cat.id}
              id={cat.id}
              className="scroll-mt-24 [&[open]]:mb-8"
              titulo={cat.nombre}
              cuenta={items.length}
              abierto={abrir(i)}
              resumen={
                <>
                  {(["risk", "warn", "ok"] as const)
                    .filter((e) => cuenta[e] > 0)
                    .map((e, j) => (
                      <span key={e}>
                        {j > 0 && " · "}
                        <EstadoPunto estado={e} /> {cuenta[e]} {ETIQUETA_ESTADO[e]}
                      </span>
                    ))}
                  {fuera.length > 0 && <span> — {fuera.join(", ")}</span>}
                </>
              }
            >
              <Card className="divide-y p-0">
                {items.map((b) => {
                  const v = valores[b.clave];
                  const t = evaluarBiomarcador(b, v.valor, perfil.sexo);
                  return (
                    <Link
                      key={b.clave}
                      href={`/resultados/${b.clave}`}
                      className="group flex items-center gap-4 px-5 py-4 transition-colors first:rounded-t-2xl last:rounded-b-2xl hover:bg-muted/50 sm:px-6"
                    >
                      <span className="min-w-0 flex-1">
                        <span className="block font-medium">{b.nombre}</span>
                        <span className="mt-0.5 block text-xs text-muted-foreground">{v.calculado ? "Calculado con tu creatinina" : fechaLarga(v.fecha)}</span>
                      </span>
                      <span className="hidden sm:block">
                        <RangoMini b={b} sexo={perfil.sexo} valor={v.valor} />
                      </span>
                      <span className="w-28 text-right sm:w-36">
                        <span className="block font-semibold tabular-nums">
                          {formatoNumero(v.valor, 2)} <span className="text-xs font-normal text-muted-foreground">{b.unidad}</span>
                        </span>
                        <span className="mt-1 block">
                          <EstadoBadge estado={t.estado}>{t.etiqueta}</EstadoBadge>
                        </span>
                      </span>
                      <ChevronRight className="size-4 shrink-0 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
                    </Link>
                  );
                })}
              </Card>
            </SeccionPlegable>
          );
        })}
      </div>

      <section className="mt-14">
        <SeccionTitulo cuenta={fechas.length}>Estudios guardados</SeccionTitulo>
        <Card className="divide-y p-0">
          {fechas.map((f) => (
            <div key={f} className="flex items-center gap-3 px-6 py-4">
              <span className="flex-1">
                <span className="block font-medium">{fechaLarga(f)}</span>
                <span className="text-xs text-muted-foreground">{plural(datos.mediciones.filter((m) => m.fecha === f).length, "valor", "valores")}</span>
              </span>
              <Link href={`/resultados/capturar?fecha=${f}`} className="rounded-lg px-3 py-1.5 text-sm font-semibold text-primary hover:bg-primary-soft">
                Editar
              </Link>
              <Confirmar
                titulo="¿Borrar este estudio?"
                descripcion={`Se borrarán todos los valores del ${fechaLarga(f)}. Esta acción no se puede deshacer.`}
                accion="Borrar estudio"
                onConfirmar={() => borrarEstudio(f)}
                trigger={
                  <button type="button" className="rounded-lg p-2 text-muted-foreground hover:bg-risk-soft hover:text-risk" aria-label={`Borrar estudio del ${fechaLarga(f)}`}>
                    <Trash2 className="size-4" aria-hidden />
                  </button>
                }
              />
            </div>
          ))}
        </Card>
      </section>
    </>
  );
}

function Contador({ n, etiqueta, color }: { n: number; etiqueta: string; color: string }) {
  return (
    <div>
      <p className={cn("font-heading font-medium text-4xl leading-none tabular-nums", color)}>{n}</p>
      <p className="mt-1 text-xs text-muted-foreground">{etiqueta}</p>
    </div>
  );
}
