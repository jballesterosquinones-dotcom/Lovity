"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarPlus, ChevronRight, HeartHandshake, Hourglass } from "lucide-react";
import { fechaMx, horaMx, misCitas, type Cita } from "@/lib/agenda";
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

  if (!estado) return null;
  const { medicos, proxima } = estado;
  const nombre = (id: string) => medicos.find((m) => m.medico_id === id)?.nombre ?? "tu especialista";

  let href = "/mi-medico";
  let Icono = HeartHandshake;
  let titulo = "Elige a tu especialista";
  let detalle = "Vincúlate con un especialista de Lovity para que vea tu información, te dé seguimiento y agendes tus citas.";
  if (proxima) {
    href = "/consultas";
    Icono = proxima.estado === "solicitada" ? Hourglass : CalendarPlus;
    titulo = `${proxima.estado === "solicitada" ? "Cita por confirmar" : "Tu próxima cita"} con ${nombre(proxima.medico_id)}`;
    detalle = `${fechaMx(proxima.inicio)} a las ${horaMx(proxima.inicio)} · ${proxima.modalidad === "presencial" ? "presencial" : "videoconsulta"}`;
  } else if (medicos.length) {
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
