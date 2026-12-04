"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, Camera, ChevronRight, HeartHandshake } from "lucide-react";
import { misCitas, type Cita } from "@/lib/agenda";
import { misMedicos, type MedicoVinculado } from "@/lib/clinica";
import { useNube } from "@/lib/nube";
import { cn } from "@/lib/utils";

/**
 * Acceso visible en Inicio a "Mi especialista" (en el celular solo hay un ícono arriba): invita a elegir especialista,
 * o muestra la próxima cita / el botón para agendar con quien ya lo atiende.
 */
export function TarjetaEspecialistaInicio({ className }: { className?: string }) {
  const nube = useNube();
  const [estado, setEstado] = useState<{ medicos: MedicoVinculado[]; proxima: Cita | null } | null>(null);
  const conSesion = Boolean(nube.usuario);

  useEffect(() => {
    if (!conSesion) return;
    let vigente = true;
    void Promise.all([misMedicos(), misCitas()])
      .then(([medicos, citas]) => {
        const ahora = Date.now();
        const proxima = citas.find((c) => (c.estado === "agendada" || c.estado === "solicitada") && Date.parse(c.fin) > ahora) ?? null;
        if (vigente) setEstado({ medicos, proxima });
      })
      .catch(() => {});
    return () => {
      vigente = false;
    };
  }, [conSesion]);

  // La próxima cita ya se anuncia arriba de todas las pantallas (AvisoCita): aquí no se repite.
  if (!estado || estado.proxima) return null;
  const { medicos } = estado;

  let href = "/mi-medico";
  let Icono = HeartHandshake;
  let titulo = "Elige a tu especialista";
  let detalle = "Vincúlate con un especialista de Lovity para que vea tu información, te dé seguimiento y agendes tus citas.";
  if (medicos.length) {
    href = "/consultas";
    Icono = CalendarPlus;
    titulo = `Agenda tu cita con ${medicos[0].nombre}`;
    detalle = "Elige un horario libre, presencial o por videoconsulta. Te confirmamos por WhatsApp.";
  }

  return (
    <Link href={href} className={cn("group flex items-center gap-4 rounded-2xl border-2 border-primary/25 bg-card p-5 transition hover:border-primary/50", className)}>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
        <Icono className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{titulo}</span>
        <span className="block text-sm text-muted-foreground first-letter:uppercase">{detalle}</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-primary transition group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}

/** Acceso a "Mi evolución" desde Inicio (en el celular no está en la barra): fotos de seguimiento y avance. */
export function TarjetaFotosInicio({ className }: { className?: string }) {
  return (
    <Link href="/evolucion" className={cn("group flex items-center gap-4 rounded-2xl border bg-card p-5 transition hover:border-primary/40", className)}>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-gold/20 text-espresso">
        <Camera className="size-5" aria-hidden />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">Mi evolución y fotos de seguimiento</span>
        <span className="block text-sm text-muted-foreground">Tómate tus fotos de frente, perfil y espalda y compara tu antes y después.</span>
      </span>
      <ChevronRight className="size-5 shrink-0 text-primary transition group-hover:translate-x-0.5" aria-hidden />
    </Link>
  );
}
