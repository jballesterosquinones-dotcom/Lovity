"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight, BedDouble, Dumbbell, HeartPulse, Salad } from "lucide-react";
import { Card, Cargando, Cifra, PageHeader, SeccionTitulo, SinPerfil } from "@/components/kit";
import { formatoNumero } from "@/lib/calculos";
import { calcularLongevidad, VERSION_LONGEVIDAD, type AreaPlan, type Factor, type Longevidad } from "@/lib/longevidad";
import { useDatos } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function LongevidadPage() {
  const datos = useDatos();
  if (!datos) return <Cargando />;
  const l = calcularLongevidad(datos);

  return (
    <>
      <PageHeader
        eyebrow="Longevidad"
        title="Tu esperanza de vida"
        description="Cuántos años podrías vivir y cuántos de ellos con buena salud, según tus datos. Y, sobre todo, qué puedes hacer para sumar más."
      />
      {!l ? <SinPerfil mensaje="Para estimar tu esperanza de vida necesitamos tu edad, sexo, peso y hábitos." /> : <Contenido l={l} />}
    </>
  );
}

function Contenido({ l }: { l: Longevidad }) {
  const ganancia = l.maximo - l.vida;
  return (
    <>
      <div className="grid gap-4 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <p className="flex items-center gap-2 text-sm font-medium text-muted-foreground">
            <HeartPulse className="size-4 text-primary" aria-hidden /> Esperanza de vida estimada
          </p>
          <p className="mt-4 font-heading text-7xl leading-none font-medium tracking-tight md:text-8xl">
            {formatoNumero(l.vida, 0)}
            <span className="ml-2 font-sans text-lg font-medium tracking-normal text-muted-foreground">años</span>
          </p>
          {ganancia >= 0.5 && (
            <p className="mt-3 font-medium text-ok">
              Podrías llegar a {formatoNumero(l.maximo, 0)} años: {formatoNumero(ganancia)} años más con cambios en tus hábitos.
            </p>
          )}
          <Recorrido l={l} />
        </Card>
        <div className="grid gap-4">
          <Card>
            <p className="text-sm font-medium text-muted-foreground">Vida saludable estimada</p>
            <Cifra valor={formatoNumero(l.vidaSaludable, 0)} unidad="años" className="mt-3 text-4xl" />
            <p className="mt-2 text-sm text-muted-foreground">
              Años sin enfermedad ni discapacidad importante. Máximo alcanzable: {formatoNumero(l.maximoSaludable, 0)}.
            </p>
          </Card>
          <Card>
            <p className="text-sm font-medium text-muted-foreground">Promedio en México para tu edad y sexo</p>
            <Cifra valor={formatoNumero(l.base, 0)} unidad="años" className="mt-3 text-4xl" />
            <p className="mt-2 text-sm text-muted-foreground">Es el punto de partida; tus datos lo ajustan hacia arriba o hacia abajo.</p>
          </Card>
        </div>
      </div>

      <section className="mt-14">
        <h2 className="font-heading text-3xl font-medium">Qué te suma y qué te resta años</h2>
        <p className="mt-2 mb-5 max-w-2xl text-sm text-muted-foreground">Comparado con el promedio de México. Toca cualquier factor para ver el estudio en que se basa.</p>
        <Factores factores={l.factores} />
        {l.faltantes.length > 0 && (
          <p className="mt-4 rounded-xl border border-dashed px-5 py-3 text-sm text-muted-foreground">
            Para una estimación más precisa agrega: {l.faltantes.join(", ")}.{" "}
            <Link href={l.faltantes.some((f) => f.includes("sangre") || f.includes("LDL")) ? "/resultados/capturar" : "/perfil/cuestionario"} className="font-semibold text-primary">
              Completar ahora
            </Link>
          </p>
        )}
      </section>

      {ganancia >= 0.5 && (
        <section className="mt-14">
          <h2 className="font-heading text-3xl font-medium">Cómo sumar más años</h2>
          <p className="mt-2 mb-5 max-w-2xl text-sm text-muted-foreground">Lo que podrías ganar si llevas cada área a su mejor nivel. Tu plan te dice exactamente cómo.</p>
          <div className="grid gap-3 sm:grid-cols-3">
            {(Object.entries(l.gananciaPorArea) as [AreaPlan, number][])
              .filter(([, g]) => g > 0)
              .sort((a, b) => b[1] - a[1])
              .map(([area, g]) => (
                <AreaGanancia key={area} area={area} anios={g} />
              ))}
          </div>
        </section>
      )}

      <section className="mt-14">
        <SeccionTitulo>Cómo se calcula</SeccionTitulo>
        <Card className="text-sm leading-relaxed text-muted-foreground">
          <p>
            Partimos de la esperanza de vida en México para tu edad y sexo (modelo de mortalidad de Gompertz-Makeham calibrado con tablas de vida del
            INEGI y la OMS). Después sumamos o restamos años por cada factor usando el efecto medido en estudios grandes y meta-análisis, ajustado a tu
            edad. La vida saludable descuenta los años que en promedio se viven con enfermedad o discapacidad en México, según la OMS.
          </p>
          <p className="mt-3">
            <strong className="text-foreground">Es una estimación orientativa, no una predicción.</strong> Sirve para ver qué pesa más en tu caso y dónde
            enfocar tus esfuerzos. Modelo versión {VERSION_LONGEVIDAD}.
          </p>
        </Card>
      </section>
    </>
  );
}

/** Track from the Mexico baseline to the person's estimate and the achievable maximum. */
function Recorrido({ l }: { l: Longevidad }) {
  const min = Math.min(l.base, l.vida) - 5;
  const max = Math.max(l.maximo, l.base) + 3;
  const pos = (v: number) => `${((v - min) / (max - min)) * 100}%`;
  const marcas = [
    { v: l.base, etiqueta: "Promedio México", clase: "bg-muted-foreground" },
    { v: l.vida, etiqueta: "Tú hoy", clase: "bg-foreground" },
    ...(l.maximo - l.vida >= 0.5 ? [{ v: l.maximo, etiqueta: "Tu máximo", clase: "bg-gana" }] : []),
  ];
  return (
    <div className="mt-14 pb-10">
      <div className="relative h-2 rounded-full bg-muted">
        {l.maximo > l.vida && <div className="absolute inset-y-0 rounded-full bg-gana/25" style={{ left: pos(l.vida), right: `calc(100% - ${pos(l.maximo)})` }} />}
        {marcas.map((m, i) => (
          <div key={m.etiqueta} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: pos(m.v) }}>
            <span className={cn("block size-3.5 rounded-full ring-2 ring-card", m.clase)} />
            <span
              className={cn(
                "absolute left-1/2 -translate-x-1/2 text-center text-xs whitespace-nowrap",
                i === 0 ? "bottom-full mb-2 text-muted-foreground" : "top-full mt-2",
                i === 1 ? "font-semibold text-foreground" : i === 2 && "text-ok",
              )}
            >
              {m.etiqueta}
              <span className="block">{formatoNumero(m.v, 0)}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/** Diverging bars: years gained to the right (teal), lost to the left (terracotta), from a shared zero line. */
function Factores({ factores }: { factores: Factor[] }) {
  const escala = Math.max(3, ...factores.map((f) => Math.abs(f.anios)));
  return (
    <Card className="divide-y p-0">
      {factores.map((f) => {
        const ancho = `${(Math.abs(f.anios) / escala) * 100}%`;
        const cero = Math.abs(f.anios) < 0.05;
        const texto = cero ? "0" : `${f.anios > 0 ? "+" : "−"}${formatoNumero(Math.abs(f.anios))}`;
        return (
          <details key={f.id} className="group">
            <summary className="grid cursor-pointer list-none grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] items-center gap-4 px-5 py-4 transition-colors hover:bg-muted/50 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:px-6">
              <span className="min-w-0">
                <span className="block font-medium">{f.nombre}</span>
                <span className="block text-xs leading-snug text-muted-foreground">{f.detalle}</span>
              </span>
              <span className="grid grid-cols-2 items-center" aria-label={`${f.nombre}: ${texto} años`}>
                {/* Left half: years lost */}
                <span className="flex h-6 items-center justify-end gap-1.5 border-r border-foreground/20 pr-0">
                  {f.anios < 0 && !cero && (
                    <>
                      <span className="text-xs font-semibold whitespace-nowrap tabular-nums">{texto}</span>
                      <span className="h-3 rounded-l-[4px] bg-pierde" style={{ width: ancho }} />
                    </>
                  )}
                </span>
                {/* Right half: years gained */}
                <span className="flex h-6 items-center gap-1.5">
                  {f.anios > 0 && !cero && (
                    <>
                      <span className="h-3 rounded-r-[4px] bg-gana" style={{ width: ancho }} />
                      <span className="text-xs font-semibold whitespace-nowrap tabular-nums">{texto}</span>
                    </>
                  )}
                  {cero && <span className="pl-2 text-xs text-muted-foreground">sin efecto</span>}
                </span>
              </span>
            </summary>
            <p className="px-5 pb-4 text-xs leading-relaxed text-muted-foreground sm:px-6">{f.fuente}</p>
          </details>
        );
      })}
      <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] gap-4 px-5 py-2.5 text-[11px] text-muted-foreground sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] sm:px-6">
        <span />
        <span className="grid grid-cols-2">
          <span className="flex items-center justify-end gap-1.5 pr-2">
            <span className="size-2 rounded-sm bg-pierde" aria-hidden /> Te resta años
          </span>
          <span className="flex items-center gap-1.5 pl-2">
            <span className="size-2 rounded-sm bg-gana" aria-hidden /> Te suma años
          </span>
        </span>
      </div>
    </Card>
  );
}

const AREAS: Record<AreaPlan, { nombre: string; icon: typeof Salad }> = {
  nutricion: { nombre: "Alimentación y peso", icon: Salad },
  ejercicio: { nombre: "Actividad física", icon: Dumbbell },
  descanso: { nombre: "Sueño, estrés y tabaco", icon: BedDouble },
};

function AreaGanancia({ area, anios }: { area: AreaPlan; anios: number }) {
  const { nombre, icon: Icon } = AREAS[area];
  return (
    <Link href="/plan" className="group block">
      <Card className="h-full transition-all group-hover:-translate-y-0.5 group-hover:shadow-elevated">
        <div className="flex items-center justify-between">
          <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
            <Icon className="size-5" aria-hidden />
          </span>
          <ArrowUpRight className="size-4 text-muted-foreground transition-colors group-hover:text-primary" aria-hidden />
        </div>
        <p className="mt-5 text-sm text-muted-foreground">{nombre}</p>
        <p className="mt-1 font-heading text-4xl leading-none font-medium text-ok">+{formatoNumero(anios)}</p>
        <p className="mt-1 text-xs text-muted-foreground">años posibles</p>
        <p className="mt-4 inline-flex items-center gap-1 text-sm font-semibold text-primary">
          Ver cómo <ArrowRight className="size-4" aria-hidden />
        </p>
      </Card>
    </Link>
  );
}
