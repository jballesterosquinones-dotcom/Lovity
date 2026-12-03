"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarCheck, Hourglass, MapPin, Navigation, Video } from "lucide-react";
import { diaMx, fechaMx, horaMx, misCitas, salaAbierta, type Cita } from "@/lib/agenda";
import { misMedicos } from "@/lib/clinica";
import { cn } from "@/lib/utils";

export type ProximaCita = { cita: Cita; con: string };

const MAPA = "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent("Callejón de las Magnolias 2673, Ciudad Bugambilias, Zapopan, Jalisco");

/**
 * Próxima cita del paciente (confirmada o por confirmar). Se vuelve a consultar cada 5 minutos y al regresar a la app,
 * y el reloj avanza cada 30 segundos para que el aviso cambie a "Entrar a la videoconsulta" a tiempo.
 */
export function useProximaCita(activo: boolean): { proxima: ProximaCita | null; ahora: number } {
  const [proxima, setProxima] = useState<ProximaCita | null>(null);
  const [ahora, setAhora] = useState(() => Date.now());

  useEffect(() => {
    if (!activo) return;
    let vigente = true;
    const cargar = () =>
      void Promise.all([misCitas(), misMedicos()])
        .then(([citas, medicos]) => {
          if (!vigente) return;
          const t = Date.now();
          const c = citas.filter((x) => (x.estado === "agendada" || x.estado === "solicitada") && Date.parse(x.fin) + 30 * 60_000 > t).sort((a, b) => a.inicio.localeCompare(b.inicio))[0];
          setProxima(c ? { cita: c, con: medicos.find((m) => m.medico_id === c.medico_id)?.nombre ?? "tu especialista" } : null);
          setAhora(t);
        })
        .catch(() => {});
    cargar();
    const consulta = setInterval(cargar, 5 * 60_000);
    const reloj = setInterval(() => setAhora(Date.now()), 30_000);
    const alVolver = () => document.visibilityState === "visible" && cargar();
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      vigente = false;
      clearInterval(consulta);
      clearInterval(reloj);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [activo]);

  return { proxima: activo ? proxima : null, ahora };
}

/** "Hoy", "Mañana" o la fecha, en hora de México. */
export function cuandoEs(iso: string, ahora: number): { etiqueta: string; pronto: boolean } {
  const dia = diaMx(new Date(iso));
  if (dia === diaMx(new Date(ahora))) return { etiqueta: "Hoy", pronto: true };
  if (dia === diaMx(new Date(ahora + 86_400_000))) return { etiqueta: "Mañana", pronto: true };
  return { etiqueta: fechaMx(iso), pronto: false };
}

/** Aviso destacado de la próxima cita, arriba de todas las pantallas del paciente. */
export function AvisoCita({ proxima, ahora }: { proxima: ProximaCita; ahora: number }) {
  const { cita, con } = proxima;
  const presencial = cita.modalidad === "presencial";
  const porConfirmar = cita.estado === "solicitada";
  const abierta = salaAbierta(cita, ahora);
  const enCurso = Date.parse(cita.inicio) <= ahora;
  const { etiqueta, pronto } = cuandoEs(cita.inicio, ahora);
  const Icono = porConfirmar ? Hourglass : presencial ? MapPin : Video;

  return (
    <section
      aria-label="Tu próxima cita"
      className={cn(
        "relative mb-8 overflow-hidden rounded-2xl p-5 shadow-elevated md:p-6",
        porConfirmar ? "border-2 border-dashed border-gold bg-card" : "bg-primary text-primary-foreground",
      )}
    >
      {!porConfirmar && <span aria-hidden className="pointer-events-none absolute -top-16 -right-10 size-48 rounded-full bg-gold/25 blur-2xl" />}
      <div className="relative flex flex-wrap items-center gap-4">
        <span className={cn("relative grid size-12 shrink-0 place-items-center rounded-2xl", porConfirmar ? "bg-gold/20 text-espresso" : "bg-gold text-espresso")}>
          <Icono className="size-6" aria-hidden />
          {pronto && !porConfirmar && (
            <span aria-hidden className="absolute -top-1 -right-1 flex size-3.5">
              <span className="absolute inline-flex size-full animate-ping rounded-full bg-gold opacity-75" />
              <span className="relative inline-flex size-3.5 rounded-full border-2 border-primary bg-gold" />
            </span>
          )}
        </span>
        <div className="min-w-56 flex-1">
          <p className="text-xs font-semibold tracking-[0.14em] text-gold uppercase">
            {porConfirmar ? "Cita por confirmar" : enCurso ? "Tu cita es ahora" : "Tienes una cita"}
          </p>
          <p className="mt-1 font-heading text-2xl leading-tight font-medium first-letter:uppercase md:text-3xl">
            {etiqueta} · {horaMx(cita.inicio)}
          </p>
          <p className={cn("mt-1 text-sm", porConfirmar ? "text-muted-foreground" : "text-primary-foreground/85")}>
            {presencial ? "Consulta presencial" : "Videoconsulta"} con {con}
            {porConfirmar ? ` · te avisaremos por WhatsApp cuando ${con.split(" ")[0]} la confirme` : presencial ? " · Callejón de las Magnolias 2673, Zapopan" : " · la sala abre 15 minutos antes"}
          </p>
        </div>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          {abierta ? (
            <Link href={`/consulta/${cita.id}`} className="inline-flex h-11 items-center gap-2 rounded-xl bg-gold px-5 text-sm font-semibold text-espresso hover:brightness-105">
              <Video className="size-4" aria-hidden /> Entrar a la videoconsulta
            </Link>
          ) : (
            <Link
              href="/consultas"
              className={cn("inline-flex h-11 items-center gap-2 rounded-xl px-5 text-sm font-semibold", porConfirmar ? "bg-primary text-primary-foreground hover:bg-primary/90" : "bg-white text-primary hover:bg-white/90")}
            >
              <CalendarCheck className="size-4" aria-hidden /> Ver mi cita
            </Link>
          )}
          {presencial && !porConfirmar && (
            <a href={MAPA} target="_blank" rel="noreferrer" className="inline-flex h-11 items-center gap-2 rounded-xl px-4 text-sm font-semibold ring-1 ring-white/40 hover:bg-white/10">
              <Navigation className="size-4" aria-hidden /> Cómo llegar
            </a>
          )}
        </div>
      </div>
    </section>
  );
}
