"use client";

import { BedDouble, ChevronRight, Dumbbell, Pill, Salad, Sparkles } from "lucide-react";
import { Card, Cargando, DatoChip, GrupoVeredicto, PageHeader, RecomendacionCard, SinPerfil, VeredictoBadge } from "@/components/kit";
import { resumenAlimentacion } from "@/data/alimentacion";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  crearContexto,
  recomendacionesDescanso,
  recomendacionesEjercicio,
  recomendacionesNutricion,
  recomendacionesSuplementos,
  type Contexto,
} from "@/lib/motor";
import { DondeComprar } from "@/components/donde-comprar";
import { calcularCompletitud } from "@/lib/completitud";
import { lunesDe } from "@/lib/menu";
import Link from "next/link";
import { useDatos } from "@/lib/store";
import type { Recomendacion, Veredicto } from "@/lib/tipos";

export default function PlanPage() {
  const datos = useDatos();
  if (!datos) return <Cargando />;
  const ctx = crearContexto(datos);

  const header = (
    <PageHeader
      eyebrow="Tu plan personal"
      title="Mi plan"
      description="Acciones concretas según tus resultados, tus hábitos y tus metas, ordenadas por lo que más impacto tiene en tu salud."
    />
  );
  if (!ctx)
    return (
      <>
        {header}
        <SinPerfil mensaje="Tu plan se arma con tu perfil, tus hábitos y tus análisis. Empieza por tu perfil." />
      </>
    );

  const completitud = calcularCompletitud(datos);
  const secciones = [
    { id: "nutricion", label: "Nutrición", icon: Salad, recs: recomendacionesNutricion(ctx) },
    { id: "ejercicio", label: "Ejercicio", icon: Dumbbell, recs: recomendacionesEjercicio(ctx) },
    { id: "descanso", label: "Descanso", icon: BedDouble, recs: recomendacionesDescanso(ctx) },
    { id: "suplementos", label: "Suplementos", icon: Pill, recs: recomendacionesSuplementos(ctx) },
  ];

  return (
    <>
      {header}
      {completitud.porcentaje < 100 && (
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-dashed px-5 py-4 text-sm">
          <span className="text-muted-foreground">
            Tu plan usa el <strong className="text-foreground">{completitud.porcentaje}%</strong> de los datos clave.{" "}
            {completitud.pendientes[0] && <>Siguiente paso: {completitud.pendientes[0].texto.toLowerCase()}.</>}
          </span>
          {completitud.pendientes[0] && (
            <Link href={completitud.pendientes[0].href} className="font-semibold text-primary">
              Completar
            </Link>
          )}
        </div>
      )}

      <Tabs defaultValue="nutricion" className="gap-8">
        <TabsList className="grid h-auto w-full grid-cols-4 rounded-2xl border bg-card p-1 shadow-card">
          {secciones.map(({ id, label, icon: Icon, recs }) => {
            const n = recs.filter((r) => r.veredicto === "recomendado").length;
            return (
              <TabsTrigger
                key={id}
                value={id}
                className="h-auto flex-col gap-1 rounded-xl py-2.5 text-xs font-semibold data-active:bg-sidebar data-active:text-white data-active:shadow-none sm:flex-row sm:gap-2 sm:text-sm dark:data-active:border-transparent dark:data-active:bg-sidebar"
              >
                <Icon className="size-4" aria-hidden />
                {label}
                {n > 0 && <span className="hidden rounded-full bg-current/10 px-1.5 text-[11px] tabular-nums sm:inline">{n}</span>}
              </TabsTrigger>
            );
          })}
        </TabsList>

        <TabsContent value="nutricion">
          <h2 className="sr-only">Nutrición</h2>
          <Link
            href="/plan/menu"
            className="group relative mb-6 flex items-center gap-4 overflow-hidden rounded-2xl bg-sidebar px-5 py-5 text-white transition hover:brightness-110 sm:px-6"
          >
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-sidebar-accent">
              <Sparkles className="size-5" aria-hidden />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-semibold">{datos.menu ? (datos.menu.semana === lunesDe() ? "Tu menú de la semana" : "Tu menú es de una semana pasada: crea el nuevo") : "Crea tu plan de alimentación de la semana"}</span>
              <span className="mt-0.5 block text-sm text-white/70">Recetas mexicanas para tus resultados, con lista del súper.</span>
            </span>
            <ChevronRight className="size-5 shrink-0 text-white/60 transition-transform group-hover:translate-x-0.5" aria-hidden />
          </Link>
          {ctx.perfil.alimentacion ? (
            <p className="mb-5 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              Adaptado a tu alimentación:
              {resumenAlimentacion(ctx.perfil.alimentacion).map((t) => (
                <DatoChip key={t}>{t}</DatoChip>
              ))}
            </p>
          ) : (
            <p className="mb-5 text-sm text-muted-foreground">
              <Link href="/perfil/cuestionario" className="font-semibold text-primary">
                Cuéntanos cómo comes
              </Link>{" "}
              (alergias, vegetariano, etc.) para que no te sugiramos nada que no puedas comer.
            </p>
          )}
          <Lista recs={secciones[0].recs} vacio="Tus datos no muestran nada urgente que cambiar en tu alimentación. ¡Sigue así!" />
        </TabsContent>
        <TabsContent value="ejercicio">
          <h2 className="sr-only">Ejercicio</h2>
          <Ejercicio ctx={ctx} recs={secciones[1].recs} tiene={!!datos.entrenamiento} vigente={datos.entrenamiento?.semana === lunesDe()} />
        </TabsContent>
        <TabsContent value="descanso">
          <h2 className="sr-only">Descanso</h2>
          <Lista recs={secciones[2].recs} vacio="Duermes bien y tu estrés está bajo control. ¡Sigue así!" />
        </TabsContent>
        <TabsContent value="suplementos">
          <Suplementos recs={secciones[3].recs} />
        </TabsContent>
      </Tabs>
    </>
  );
}

function Lista({ recs, vacio }: { recs: Recomendacion[]; vacio: string }) {
  if (!recs.length) return <Card className="text-muted-foreground">{vacio}</Card>;
  return (
    <div className="space-y-3">
      {recs.map((r) => (
        <RecomendacionCard key={r.id} rec={r} etiquetaRecomendado="Recomendado" />
      ))}
    </div>
  );
}

function Ejercicio({ ctx, recs, tiene, vigente }: { ctx: Contexto; recs: Recomendacion[]; tiene: boolean; vigente: boolean }) {
  return (
    <div className="space-y-6">
      <Link
        href="/plan/ejercicio"
        className="group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-sidebar px-5 py-5 text-white transition hover:brightness-110 sm:px-6"
      >
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-sidebar-accent">
          <Dumbbell className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{tiene ? (vigente ? "Tu entrenamiento de la semana" : "Tu plan es de una semana pasada: crea el nuevo") : "Crea tu plan de ejercicio de la semana"}</span>
          <span className="mt-0.5 block text-sm text-white/70">
            {ctx.perfil.entrenamiento ? "Sesiones de fuerza, cardio y movilidad para tu nivel." : "Dinos cuántos días puedes y dónde entrenas; la IA arma tus sesiones."}
          </span>
        </span>
        <ChevronRight className="size-5 shrink-0 text-white/60 transition-transform group-hover:translate-x-0.5" aria-hidden />
      </Link>
      <Lista recs={recs} vacio="Ya cumples las recomendaciones de actividad física. ¡Excelente!" />
    </div>
  );
}

const GRUPOS_DETALLE: Veredicto[] = ["recomendado", "precaucion", "no_recomendado"];
const GRUPOS_COMPACTOS: Veredicto[] = ["faltan_datos", "no_necesario"];

function Suplementos({ recs }: { recs: Recomendacion[] }) {
  return (
    <div className="space-y-10">
      <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
        Qué suplementos podrían ayudarte, cuáles tomar con precaución y cuáles <strong className="text-foreground">no</strong> te convienen, según tus
        propios análisis. Consulta siempre dosis y duración con tu médico.
      </p>
      {GRUPOS_DETALLE.map((v) => {
        const grupo = recs.filter((r) => r.veredicto === v);
        if (!grupo.length) return null;
        // Solo el primer grupo con contenido se abre de entrada; los demás se despliegan con un clic.
        const primero = GRUPOS_DETALLE.find((x) => recs.some((r) => r.veredicto === x));
        return (
          <GrupoVeredicto key={v} veredicto={v} cuenta={grupo.length} vistaPrevia={grupo.map((r) => r.titulo)} abierto={v === primero}>
            {grupo.map((r) => (
              <RecomendacionCard key={r.id} rec={r}>
                <DondeComprar id={r.id} veredicto={r.veredicto} />
              </RecomendacionCard>
            ))}
          </GrupoVeredicto>
        );
      })}
      {GRUPOS_COMPACTOS.map((v) => {
        const grupo = recs.filter((r) => r.veredicto === v);
        if (!grupo.length) return null;
        return (
          <GrupoVeredicto key={v} veredicto={v} cuenta={grupo.length} vistaPrevia={grupo.map((r) => r.titulo)}>
            <Card className="divide-y p-0">
              {grupo.map((r) => (
                <div key={r.id} className="flex flex-wrap items-start justify-between gap-x-4 gap-y-1 px-6 py-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-medium">{r.titulo}</h3>
                    <p className="mt-0.5 text-sm text-muted-foreground">{r.motivo}</p>
                  </div>
                  <VeredictoBadge veredicto={r.veredicto} />
                </div>
              ))}
            </Card>
          </GrupoVeredicto>
        );
      })}
    </div>
  );
}
