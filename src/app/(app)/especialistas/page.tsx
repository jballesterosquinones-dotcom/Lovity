"use client";

import { useState } from "react";
import Link from "next/link";
import { Activity, Apple, ArrowRight, Bone, Dumbbell, FileText, HeartPulse, ShieldCheck, Stethoscope, type LucideIcon } from "lucide-react";
import { TarjetaEspecialista } from "@/components/especialistas/tarjeta";
import { Badge, BotonLink, Card, Cargando, PageHeader, SeccionTitulo, SinPerfil } from "@/components/kit";
import {
  ENFOQUE_POR_ID,
  ESPECIALIDADES,
  ESPECIALISTAS,
  GRUPOS,
  type EnfoqueId,
  type EspecialidadId,
  type GrupoEspecialidad,
} from "@/data/especialistas";
import { especialistasPara, iniciales, sugerirEspecialistas } from "@/lib/especialistas";
import { crearContexto } from "@/lib/motor";
import { useDatos } from "@/lib/store";
import { cn } from "@/lib/utils";

const ICONO: Record<EspecialidadId, LucideIcon> = {
  endocrinologia: Activity,
  medicina_interna: Stethoscope,
  medicina_deporte: HeartPulse,
  nutricion: Apple,
  fisioterapia: Bone,
  entrenamiento: Dumbbell,
};

export default function EspecialistasPage() {
  const datos = useDatos();
  const [grupo, setGrupo] = useState<GrupoEspecialidad | "todos">("todos");
  if (!datos) return <Cargando />;
  const ctx = crearContexto(datos);
  const header = (
    <PageHeader
      eyebrow="Tu equipo de salud · Guadalajara"
      title="Especialistas"
      description="A quién acudir según tus propios datos, y cómo llegar a la consulta con toda tu información a la mano."
    />
  );
  if (!ctx)
    return (
      <>
        {header}
        <SinPerfil mensaje="Completa tu perfil para saber qué especialista te conviene según tus datos." />
      </>
    );

  const sugerencias = sugerirEspecialistas(ctx, datos);
  // Enfoques que la persona necesita, por especialidad: resaltan en cada perfil y ordenan el directorio.
  const necesita = new Map(sugerencias.map((s) => [s.especialidad, s]));
  const coincidenCon = (id: EspecialidadId, enfoques: EnfoqueId[]) => enfoques.filter((x) => necesita.get(id)?.enfoques.includes(x));
  const lista = ESPECIALISTAS.filter((e) => grupo === "todos" || ESPECIALIDADES[e.especialidad].grupo === grupo).sort(
    (a, b) =>
      (necesita.get(b.especialidad)?.prioridad ?? 0) +
      coincidenCon(b.especialidad, b.enfoques).length * 5 -
      ((necesita.get(a.especialidad)?.prioridad ?? 0) + coincidenCon(a.especialidad, a.enfoques).length * 5),
  );

  return (
    <>
      {header}
      <div className="space-y-12">
        <section aria-labelledby="para-ti">
          <SeccionTitulo id="para-ti">A quién te conviene ver</SeccionTitulo>
          <div className="grid gap-3 md:grid-cols-2">
            {sugerencias.slice(0, 4).map((s) => {
              const esp = ESPECIALIDADES[s.especialidad];
              const Icono = ICONO[s.especialidad];
              const prioridad = s.prioridad >= 85;
              return (
                <Card key={s.especialidad} className={cn("flex flex-col", prioridad && "border-primary/40 ring-1 ring-primary/15")}>
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "grid size-11 shrink-0 place-items-center rounded-xl",
                        prioridad ? "bg-primary text-primary-foreground" : "bg-primary-soft text-primary",
                      )}
                    >
                      <Icono className="size-5" aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-semibold">{esp.nombre}</h3>
                        {prioridad && <Badge tone="primary">Prioridad</Badge>}
                      </div>
                      <p className="mt-0.5 text-sm text-muted-foreground">{esp.queHace}</p>
                    </div>
                  </div>
                  <ul className="mt-4 space-y-1.5 text-sm">
                    {s.motivos.map((m) => (
                      <li key={m} className="flex gap-2">
                        <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                        {m}
                      </li>
                    ))}
                  </ul>
                  {s.preguntas.length > 0 && (
                    <div className="mt-4 rounded-xl bg-muted/60 p-3 text-sm">
                      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Qué preguntarle</p>
                      <ul className="mt-1.5 space-y-1">
                        {s.preguntas.map((p) => (
                          <li key={p}>“{p}”</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {s.enfoques.length > 0 && (
                    <p className="mt-3 text-xs text-muted-foreground">
                      Busca que atienda: {s.enfoques.map((id) => ENFOQUE_POR_ID[id].corto.toLowerCase()).join(", ")}.
                    </p>
                  )}
                  <Recomendados s={s} />
                </Card>
              );
            })}
          </div>
        </section>

        <section aria-labelledby="resumen-consulta">
          <SeccionTitulo id="resumen-consulta">Lleva tu resumen a la consulta</SeccionTitulo>
          <Card className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sidebar text-sidebar-accent">
              <FileText className="size-5" aria-hidden />
            </span>
            <p className="min-w-0 flex-1 text-sm leading-relaxed text-muted-foreground">
              Tus datos, tus análisis, tus tratamientos con dosis y síntomas, y tu plan, en una hoja que puedes descargar como PDF o imprimir. Tú
              decides a quién se la das: EleviaMD no le envía nada a nadie.
            </p>
            <BotonLink href="/especialistas/resumen">
              Ver mi resumen <ArrowRight className="size-4" aria-hidden />
            </BotonLink>
          </Card>
        </section>

        <section aria-labelledby="directorio">
          <SeccionTitulo id="directorio" cuenta={ESPECIALISTAS.length || undefined}>
            Especialistas verificados en Guadalajara
          </SeccionTitulo>
          {ESPECIALISTAS.length > 0 ? (
            <>
              <div role="group" aria-label="Tipo de especialista" className="mb-4 flex flex-wrap gap-2">
                {[{ id: "todos" as const, nombre: "Todos" }, ...GRUPOS].map((g) => (
                  <button
                    key={g.id}
                    type="button"
                    aria-pressed={grupo === g.id}
                    onClick={() => setGrupo(g.id)}
                    className={cn(
                      "rounded-xl border px-4 py-2 text-sm font-semibold",
                      grupo === g.id ? "border-sidebar bg-sidebar text-white" : "bg-card text-muted-foreground",
                    )}
                  >
                    {g.nombre}
                  </button>
                ))}
              </div>
              <div className="grid gap-4 lg:grid-cols-2">
                {lista.map((e) => (
                  <TarjetaEspecialista key={e.id} e={e} coinciden={coincidenCon(e.especialidad, e.enfoques)} />
                ))}
              </div>
            </>
          ) : (
            <Card className="flex gap-4">
              <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
              <p className="text-sm leading-relaxed text-muted-foreground">
                Estamos sumando especialistas de Guadalajara, uno por uno: solo aparece quien verificamos con su cédula profesional en el registro de
                la SEP. Mientras, usa las recomendaciones de arriba para saber qué tipo de especialista buscar y qué preguntarle.
              </p>
            </Card>
          )}
        </section>

        <p className="text-sm text-muted-foreground">
          ¿Eres médico, nutriólogo, fisioterapeuta o entrenador en Guadalajara?{" "}
          <Link href="/profesionales" className="font-semibold text-primary hover:underline">
            Solicita aparecer en EleviaMD
          </Link>
          .
        </p>

        <p className="text-xs leading-relaxed text-muted-foreground">
          EleviaMD no presta servicios médicos ni cobra comisiones por las consultas: la relación es directamente entre tú y el especialista. Revisa
          siempre su cédula y sus costos antes de agendar.
        </p>
      </div>
    </>
  );
}

/** Dentro de una recomendación: los especialistas verificados de esa especialidad que mejor coinciden. */
function Recomendados({ s }: { s: Parameters<typeof especialistasPara>[0] }) {
  const lista = especialistasPara(s, ESPECIALISTAS).slice(0, 2);
  if (!lista.length) return null;
  return (
    <div className="mt-4 border-t pt-3">
      <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">Verificados para ti</p>
      <ul className="mt-2 space-y-2">
        {lista.map(({ e, coinciden }) => (
          <li key={e.id}>
            <a href={`#esp-${e.id}`} className="flex items-center gap-3 rounded-xl p-1.5 hover:bg-muted">
              <span
                className="grid size-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-sidebar to-primary text-xs font-semibold text-white"
                aria-hidden
              >
                {iniciales(e.nombre)}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{e.nombre}</span>
                <span className="block truncate text-xs text-muted-foreground">
                  {coinciden.length ? `Atiende ${coinciden.map((id) => ENFOQUE_POR_ID[id].corto.toLowerCase()).join(" y ")}` : e.municipio}
                </span>
              </span>
              <ArrowRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
