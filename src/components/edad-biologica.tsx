"use client";

import Link from "next/link";
import { ArrowRight, Leaf } from "lucide-react";
import { Card, Cifra } from "@/components/kit";
import { formatoNumero, phenoAge, type ValorActual } from "@/lib/calculos";
import { cn } from "@/lib/utils";
import type { Perfil } from "@/lib/tipos";

/** Diferencia en años enteros, la misma que se ve en los números redondeados (36 contra 40 = 4 años). */
export const diferenciaRedondeada = (biologica: number, real: number) => Math.round(biologica) - real;

function textoDiferencia(dif: number) {
  if (dif === 0) return "Va a la par de tu edad";
  const n = Math.abs(dif);
  return dif < 0 ? `${n} ${n === 1 ? "año" : "años"} más joven que tu edad` : `${n} ${n === 1 ? "año" : "años"} mayor que tu edad`;
}

const COMO_SE_CALCULA =
  "Es lo que en medicina se llama edad biológica: qué tan joven o desgastado está tu cuerpo según tus análisis de sangre, sin importar los años que tienes. Se calcula con el modelo PhenoAge (Levine et al., Aging 2018), que combina 9 análisis comunes y tu edad, y compara tu resultado con el de la población. Es una estimación, no un diagnóstico.";

/** Compact card for the results screen. */
export function EdadBiologicaCard({ valores, perfil }: { valores: Record<string, ValorActual>; perfil: Perfil }) {
  const r = phenoAge(valores, perfil);
  return (
    <Card className="h-full">
      <div className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
        <Leaf className="size-4 text-primary" aria-hidden /> La edad de tu cuerpo
      </div>
      {r.ok ? (
        <>
          <Cifra valor={formatoNumero(r.edadBiologica, 0)} unidad="años" className="mt-4" />
          <p
            className={cn(
              "mt-2 text-sm font-semibold",
              diferenciaRedondeada(r.edadBiologica, r.edadCronologica) < 0
                ? "text-ok"
                : diferenciaRedondeada(r.edadBiologica, r.edadCronologica) > 0
                  ? "text-warn"
                  : "text-muted-foreground",
            )}
          >
            {textoDiferencia(diferenciaRedondeada(r.edadBiologica, r.edadCronologica))}
          </p>
          <details className="mt-4 text-sm text-muted-foreground">
            <summary className="cursor-pointer font-medium text-foreground">¿Qué es y cómo se calcula?</summary>
            <p className="mt-2 leading-relaxed">{COMO_SE_CALCULA}</p>
          </details>
        </>
      ) : (
        <Faltan faltan={r.faltan} />
      )}
    </Card>
  );
}

function Faltan({ faltan, oscuro = false }: { faltan: string[]; oscuro?: boolean }) {
  return (
    <>
      <p className={cn("mt-3 text-sm leading-relaxed", oscuro ? "text-sidebar-foreground" : "text-muted-foreground")}>
        Se calcula con 9 análisis de sangre comunes. Te {faltan.length === 1 ? "falta 1" : `faltan ${faltan.length}`}: {faltan.join(", ")}.
      </p>
      <Link href="/resultados/capturar" className={cn("mt-4 inline-flex items-center gap-1 text-sm font-semibold", oscuro ? "text-sidebar-accent" : "text-primary")}>
        Agregar resultados <ArrowRight className="size-4" aria-hidden />
      </Link>
    </>
  );
}

/** Featured navy card for the home screen: biological vs. chronological age. */
export function EdadBiologicaHero({ valores, perfil }: { valores: Record<string, ValorActual>; perfil: Perfil }) {
  const r = phenoAge(valores, perfil);
  return (
    <section className="relative overflow-hidden rounded-3xl bg-sidebar p-7 text-white shadow-elevated md:p-9">
      {/* Soft accent glow */}
      <div className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-sidebar-accent/20 blur-3xl" aria-hidden />
      <p className="relative flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-sidebar-accent uppercase">
        <Leaf className="size-4" aria-hidden /> La edad de tu cuerpo
      </p>
      {r.ok ? (
        <div className="relative mt-5 grid gap-8 md:grid-cols-[auto_1fr] md:items-end">
          <div>
            <p className="font-heading font-medium text-7xl leading-none md:text-8xl">
              {formatoNumero(r.edadBiologica, 0)}
              <span className="ml-2 font-sans text-lg text-sidebar-foreground">años</span>
            </p>
            <p className="mt-3 max-w-xs text-sm text-sidebar-foreground">Tu cuerpo funciona como el de alguien de {formatoNumero(r.edadBiologica, 0)} años.</p>
            <p className="mt-1 font-medium text-sidebar-accent">{textoDiferencia(diferenciaRedondeada(r.edadBiologica, r.edadCronologica))}</p>
          </div>
          <Comparativo biologica={r.edadBiologica} real={r.edadCronologica} />
        </div>
      ) : (
        <div className="relative">
          <p className="mt-4 font-heading font-medium text-3xl">Descubre la edad de tu cuerpo</p>
          <Faltan faltan={r.faltan} oscuro />
        </div>
      )}
    </section>
  );
}

function Comparativo({ biologica, real }: { biologica: number; real: number }) {
  const max = Math.max(biologica, real) * 1.15;
  const filas = [
    { etiqueta: "Tu edad", valor: real, clase: "bg-white/30" },
    { etiqueta: "Tu cuerpo, según tus análisis", valor: biologica, clase: "bg-sidebar-accent" },
  ];
  return (
    <div className="space-y-3 md:w-full md:max-w-md md:justify-self-end">
      {filas.map((f) => (
        <div key={f.etiqueta}>
          <div className="flex justify-between text-xs text-sidebar-foreground">
            <span>{f.etiqueta}</span>
            <span className="tabular-nums">{formatoNumero(f.valor, 0)} años</span>
          </div>
          <div className="mt-1.5 h-1.5 rounded-full bg-white/10">
            <div className={cn("h-full rounded-full", f.clase)} style={{ width: `${(f.valor / max) * 100}%` }} />
          </div>
        </div>
      ))}
      <details className="text-xs text-sidebar-foreground">
        <summary className="cursor-pointer font-medium text-white/80">¿Qué es y cómo se calcula?</summary>
        <p className="mt-2 leading-relaxed">{COMO_SE_CALCULA}</p>
      </details>
    </div>
  );
}
