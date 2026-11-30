"use client";

import { Suspense, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Plus } from "lucide-react";
import { Boton, Cargando, PageHeader, SeccionTitulo, SinPerfil } from "@/components/kit";
import { Dispositivos } from "@/components/progreso/dispositivos";
import { TuEvolucion } from "@/components/progreso/evolucion";
import { PesoYCintura } from "@/components/progreso/medidas";
import { TuSemana } from "@/components/progreso/semana";
import { TarjetaTratamiento } from "@/components/progreso/tarjeta-tratamiento";
import { AgregarTratamiento } from "@/components/progreso/tratamientos";
import { TuDia } from "@/components/progreso/tu-dia";
import { fechaLarga, hoyISO } from "@/lib/calculos";
import { crearContexto } from "@/lib/motor";
import { ouraDisponible } from "@/lib/oura-cliente";
import { REGISTRO_VACIO, sumarDias } from "@/lib/registro";
import { useDatos } from "@/lib/store";
import { cn } from "@/lib/utils";

const DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

/** Barra fija con las secciones de la página: lleva directo a cada una y marca en cuál vas. */
function NavSecciones({ secciones }: { secciones: { id: string; texto: string }[] }) {
  const [actual, setActual] = useState(secciones[0].id);
  // Solo cambia si cambian las secciones (no en cada render).
  const ids = secciones.map((s) => s.id).join(",");
  useEffect(() => {
    const observador = new IntersectionObserver(
      (entradas) => {
        const visible = entradas.filter((e) => e.isIntersecting).sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)[0];
        if (visible) setActual(visible.target.id);
      },
      { rootMargin: "-140px 0px -55% 0px" },
    );
    for (const id of ids.split(",")) {
      const el = document.getElementById(id);
      if (el) observador.observe(el);
    }
    return () => observador.disconnect();
  }, [ids]);
  return (
    <nav
      aria-label="Secciones de Mi progreso"
      className="sticky top-[60px] z-10 -mx-5 mb-8 border-b bg-background/95 px-5 py-2 backdrop-blur md:top-0 md:-mx-10 md:px-10 print:hidden"
    >
      <ul className="flex gap-1 overflow-x-auto">
        {secciones.map((s) => (
          <li key={s.id} className="shrink-0">
            <a
              href={`#${s.id}`}
              aria-current={actual === s.id ? "location" : undefined}
              className={cn(
                "inline-flex rounded-lg px-3 py-1.5 text-sm font-semibold transition-colors",
                actual === s.id ? "bg-sidebar text-white" : "text-muted-foreground hover:bg-muted hover:text-foreground",
              )}
            >
              {s.texto}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/** Pestañas de días en orden cronológico; en celular arranca con "Hoy" a la vista. */
function PestanasDias({
  dias,
  fecha,
  etiqueta,
  onElegir,
}: {
  dias: string[];
  fecha: string;
  etiqueta: (f: string) => string;
  onElegir: (f: string) => void;
}) {
  const activa = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    activa.current?.scrollIntoView({ block: "nearest", inline: "center" });
  }, [fecha]);
  // Una fecha elegida a mano que no está entre las pestañas se muestra como pestaña extra al inicio.
  const lista = dias.includes(fecha) ? dias : [fecha, ...dias];
  return (
    <div role="tablist" aria-label="Día a revisar" className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
      {lista.map((f) => (
        <button
          key={f}
          ref={f === fecha ? activa : undefined}
          type="button"
          role="tab"
          aria-selected={f === fecha}
          onClick={() => onElegir(f)}
          className={cn(
            "shrink-0 rounded-xl border px-4 py-2 text-sm font-semibold transition",
            f === fecha ? "border-sidebar bg-sidebar text-white" : "bg-card text-muted-foreground hover:text-foreground",
            !dias.includes(f) && "border-dashed",
          )}
        >
          {dias.includes(f) ? etiqueta(f) : `${DIAS_CORTOS[new Date(f + "T12:00:00").getDay()]} ${Number(f.slice(8))}/${Number(f.slice(5, 7))}`}
        </button>
      ))}
    </div>
  );
}
const ORDEN_ESTADO = { activo: 0, planeado: 1, pausado: 2, terminado: 3 };

/** Si se llega desde la ficha de un péptido (?agregar=peptido:semaglutida), abre el formulario ya elegido. */
function leerAgregar(valor: string | null): { tipo: "peptido" | "suplemento"; ref: string } | undefined {
  const [tipo, ref] = (valor ?? "").split(":");
  return (tipo === "peptido" || tipo === "suplemento") && ref ? { tipo, ref } : undefined;
}

export default function ProgresoPage() {
  // useSearchParams necesita un Suspense para que la página se pueda prerenderizar.
  return (
    <Suspense fallback={<Cargando />}>
      <Progreso />
    </Suspense>
  );
}

function Progreso() {
  const datos = useDatos();
  const hoy = hoyISO();
  const params = useSearchParams();
  const agregar = params.get("agregar");
  const inicial = useMemo(() => leerAgregar(agregar), [agregar]);
  const [fecha, setFecha] = useState(hoy);
  const [agregando, setAgregando] = useState(!!inicial);
  const listo = !!datos;

  useEffect(() => {
    if (listo && inicial) document.getElementById("tratamientos")?.scrollIntoView();
  }, [listo, inicial]);

  if (!datos) return <Cargando />;
  const ctx = crearContexto(datos);
  const header = (
    <PageHeader
      eyebrow="Tu seguimiento"
      title="Mi progreso"
      description="Registra lo que haces de tu plan, tus tratamientos y tus medidas, y mira cómo avanzas."
    />
  );
  if (!ctx)
    return (
      <>
        {header}
        <SinPerfil mensaje="Para dar seguimiento necesitamos tu perfil. Empieza por ahí." />
      </>
    );

  const registro = { ...REGISTRO_VACIO, ...(datos.registro ?? {}) };
  const tratamientos = [...registro.tratamientos].sort((a, b) => ORDEN_ESTADO[a.estado] - ORDEN_ESTADO[b.estado]);
  // En orden cronológico: los últimos 6 días, hoy y mañana (mañana solo se consulta, no se registra).
  const manana = sumarDias(hoy, 1);
  const dias = [...Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6)), manana];
  const etiqueta = (f: string) =>
    f === hoy
      ? "Hoy"
      : f === sumarDias(hoy, -1)
        ? "Ayer"
        : f === manana
          ? "Mañana"
          : `${DIAS_CORTOS[new Date(f + "T12:00:00").getDay()]} ${Number(f.slice(8))}`;

  return (
    <>
      {header}
      <NavSecciones
        secciones={[
          { id: "hoy", texto: "Hoy" },
          { id: "semana", texto: "Semana" },
          { id: "evolucion", texto: "Evolución" },
          { id: "tratamientos", texto: `Tratamientos${tratamientos.length ? ` · ${tratamientos.length}` : ""}` },
          { id: "peso", texto: "Peso" },
        ]}
      />
      <div className="space-y-12">
        <section id="hoy" aria-labelledby="tu-dia" className="scroll-mt-32 md:scroll-mt-20">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <SeccionTitulo id="tu-dia" className="mb-0">
              {fecha === hoy ? "Tu día de hoy" : fecha > hoy ? "Mañana: lo que te toca" : `Tu día: ${fechaLarga(fecha)}`}
            </SeccionTitulo>
            <label className="flex items-center gap-2 text-xs text-muted-foreground">
              Otra fecha
              <input
                type="date"
                max={hoy}
                value={fecha <= hoy ? fecha : ""}
                onChange={(e) => e.target.value && e.target.value <= hoy && setFecha(e.target.value)}
                className="h-8 rounded-lg border bg-surface px-2 text-xs text-foreground"
                aria-label="Elegir otra fecha para revisar"
              />
            </label>
          </div>
          <PestanasDias dias={dias} fecha={fecha} etiqueta={etiqueta} onElegir={setFecha} />
          <div role="tabpanel" aria-label={etiqueta(fecha)}>
            <TuDia datos={datos} fecha={fecha} />
          </div>
        </section>

        {ouraDisponible && (
          <section id="dispositivos" aria-labelledby="tus-dispositivos" className="scroll-mt-24">
            <SeccionTitulo id="tus-dispositivos">Tus dispositivos</SeccionTitulo>
            <Dispositivos oura={registro.dispositivos?.oura} />
          </section>
        )}

        <section id="semana" aria-labelledby="tu-semana" className="scroll-mt-32 md:scroll-mt-20">
          <SeccionTitulo id="tu-semana">Tu semana</SeccionTitulo>
          <TuSemana datos={datos} ctx={ctx} />
        </section>

        <section id="evolucion" aria-labelledby="tu-evolucion" className="scroll-mt-32 md:scroll-mt-20">
          <SeccionTitulo id="tu-evolucion">Tu evolución</SeccionTitulo>
          <TuEvolucion datos={datos} />
        </section>

        <section id="tratamientos" aria-labelledby="mis-tratamientos" className="scroll-mt-32 md:scroll-mt-20">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <SeccionTitulo id="mis-tratamientos" cuenta={tratamientos.length || undefined} className="mb-0">
              Mis tratamientos
            </SeccionTitulo>
            {!agregando && (
              <Boton variant="secondary" onClick={() => setAgregando(true)}>
                <Plus className="size-4" aria-hidden /> Registrar un tratamiento
              </Boton>
            )}
          </div>
          <p className="mb-4 max-w-2xl text-sm text-muted-foreground">
            Péptidos y suplementos que ya usas o que vas a empezar: dosis, aplicaciones, efectos y cómo vas desde que empezaste.
          </p>
          <div className="space-y-3">
            {agregando && <AgregarTratamiento ctx={ctx} inicial={inicial} onListo={() => setAgregando(false)} />}
            {tratamientos.map((t) => (
              <TarjetaTratamiento key={t.id} t={t} registro={registro} />
            ))}
            {!tratamientos.length && !agregando && (
              <p className="rounded-2xl border border-dashed px-5 py-6 text-center text-sm text-muted-foreground">
                Aún no registras ningún tratamiento.
              </p>
            )}
          </div>
        </section>

        <section id="peso" aria-labelledby="medidas" className="scroll-mt-32 md:scroll-mt-20">
          <SeccionTitulo id="medidas">Peso y cintura</SeccionTitulo>
          <PesoYCintura medidas={registro.medidas} />
        </section>
      </div>
    </>
  );
}
