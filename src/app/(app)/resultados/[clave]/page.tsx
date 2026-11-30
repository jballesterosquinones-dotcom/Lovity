"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, Cargando, Cifra, EstadoBadge, RecomendacionCard, SeccionTitulo, SinPerfil } from "@/components/kit";
import { GraficaHistorial } from "@/components/grafica-historial";
import { GuiaMedica } from "@/components/guia-medica";
import { BarraRangos } from "@/components/rango";
import { BIOMARCADOR_POR_CLAVE, CATEGORIAS } from "@/data/biomarcadores";
import { evaluarBiomarcador, fechaLarga, formatoNumero, guiaDe, valoresActuales } from "@/lib/calculos";
import { crearContexto, recomendacionesDescanso, recomendacionesEjercicio, recomendacionesNutricion, recomendacionesSuplementos } from "@/lib/motor";
import { useDatos } from "@/lib/store";

export default function BiomarcadorPage() {
  const { clave } = useParams<{ clave: string }>();
  const datos = useDatos();
  const b = BIOMARCADOR_POR_CLAVE[clave];
  if (!datos) return <Cargando />;
  if (!b) return <p>No encontramos ese análisis.</p>;
  if (!datos.perfil) return <SinPerfil mensaje="Completa tu perfil para ver tus resultados." />;

  const perfil = datos.perfil;
  const actual = valoresActuales(datos.mediciones, perfil)[clave];
  const historial = datos.mediciones.filter((m) => m.clave === clave).sort((a, c) => c.fecha.localeCompare(a.fecha));
  const tramo = actual ? evaluarBiomarcador(b, actual.valor, perfil.sexo) : null;
  const guia = actual ? guiaDe(b, actual.valor, perfil.sexo) : null;
  const categoria = CATEGORIAS.find((c) => c.id === b.categoria)!.nombre;

  // Recommendations whose triggering data mention this biomarker.
  const ctx = crearContexto(datos)!;
  const prefijo = b.nombre.split(" (")[0] + ":";
  const relacionadas = [...recomendacionesNutricion(ctx), ...recomendacionesEjercicio(ctx), ...recomendacionesDescanso(ctx), ...recomendacionesSuplementos(ctx)].filter(
    (r) => (r.veredicto === "recomendado" || r.veredicto === "no_recomendado" || r.veredicto === "precaucion") && r.datos.some((d) => d.startsWith(prefijo)),
  );

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/resultados#${b.categoria}`} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Mis resultados
      </Link>
      <p className="mt-6 text-xs font-semibold tracking-[0.14em] text-primary uppercase">{categoria}</p>
      <h1 className="mt-1 font-heading font-medium text-4xl leading-[1.05] tracking-tight md:text-5xl">{b.nombre}</h1>

      <Card className="mt-8">
        {actual && tramo ? (
          <>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <Cifra valor={formatoNumero(actual.valor, 2)} unidad={b.unidad} className="text-6xl" />
              <EstadoBadge estado={tramo.estado}>{tramo.etiqueta}</EstadoBadge>
            </div>
            <p className="mt-2 text-sm text-muted-foreground">{actual.calculado ? "Calculado con tu creatinina" : fechaLarga(actual.fecha)}</p>
            <BarraRangos b={b} sexo={perfil.sexo} valor={actual.valor} />
          </>
        ) : (
          <p className="text-muted-foreground">Aún no tienes este valor capturado.</p>
        )}
      </Card>

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card>
          <h2 className="font-semibold">¿Qué es?</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{b.queEs}</p>
        </Card>
        <Card>
          <h2 className="font-semibold">¿Por qué te importa?</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{b.porQueImporta}</p>
        </Card>
      </div>

      {(guia || relacionadas.length > 0) && (
        <section className="mt-14">
          <h2 className="mb-4 font-heading font-medium text-3xl">Qué puedes hacer</h2>
          {guia && (
            <div className="mb-3">
              <GuiaMedica guia={guia} />
            </div>
          )}
          <div className="space-y-3">
            {relacionadas.map((r) => (
              <RecomendacionCard key={r.id} rec={r} etiquetaRecomendado={r.modulo === "suplementos" ? undefined : "Recomendado"} />
            ))}
          </div>
        </section>
      )}

      {historial.length > 0 && (
        <section className="mt-14">
          <SeccionTitulo cuenta={historial.length}>Historial</SeccionTitulo>
          {historial.length >= 2 && (
            <Card className="mb-3">
              <GraficaHistorial b={b} sexo={perfil.sexo} historial={historial} />
            </Card>
          )}
          <Card className="divide-y p-0">
            {historial.map((m) => {
              const t = evaluarBiomarcador(b, m.valor, perfil.sexo);
              return (
                <div key={m.fecha} className="flex items-center justify-between gap-3 px-6 py-4 text-sm">
                  <span>{fechaLarga(m.fecha)}</span>
                  <span className="flex items-center gap-3 font-semibold tabular-nums">
                    {formatoNumero(m.valor, 2)} {b.unidad} <EstadoBadge estado={t.estado}>{t.etiqueta}</EstadoBadge>
                  </span>
                </div>
              );
            })}
          </Card>
        </section>
      )}

      <p className="mt-10 text-xs text-muted-foreground">
        Rangos de referencia: {b.fuente}. Código LOINC {b.loinc}.
      </p>
    </div>
  );
}
