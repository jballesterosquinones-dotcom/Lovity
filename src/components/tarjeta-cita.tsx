"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarClock, MapPin, Video } from "lucide-react";
import { Badge, Boton, Card, Confirmar } from "@/components/kit";
import { cancelarCita, completarCita, fechaMx, horaMx, salaAbierta, type Cita } from "@/lib/agenda";

/** Una cita con su botón de videoconsulta (activo desde 15 minutos antes) y las acciones que le tocan a cada parte. */
export function TarjetaCita({ cita, con, esMedico, alCambiar }: { cita: Cita; con: string; esMedico: boolean; alCambiar: () => void }) {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const abierta = salaAbierta(cita, ahora);
  const pasada = Date.parse(cita.fin) < ahora;
  const presencial = cita.modalidad === "presencial";

  return (
    <Card className="flex flex-wrap items-center gap-4 p-5">
      <span className={`grid size-11 shrink-0 place-items-center rounded-xl ${presencial ? "bg-sidebar text-sidebar-accent" : "bg-primary-soft text-primary"}`}>
        {presencial ? <MapPin className="size-5" aria-hidden /> : <CalendarClock className="size-5" aria-hidden />}
      </span>
      <div className="min-w-48 flex-1">
        <p className="font-semibold first-letter:uppercase">
          {fechaMx(cita.inicio)} · {horaMx(cita.inicio)}
        </p>
        <p className="text-sm text-muted-foreground">
          {presencial ? "Presencial" : "Telemedicina"} · {con}
          {cita.motivo ? ` · ${cita.motivo}` : ""}
        </p>
      </div>
      {cita.estado !== "agendada" ? (
        <Badge tone={cita.estado === "completada" ? "ok" : "neutral"}>{cita.estado}</Badge>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          {abierta ? (
            <Link href={`/consulta/${cita.id}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
              <Video className="size-4" aria-hidden /> Entrar a la videoconsulta
            </Link>
          ) : (
            !pasada && <Badge tone="primary">{presencial ? "En consultorio" : "La sala abre 15 min antes"}</Badge>
          )}
          {esMedico && (pasada || abierta) && (
            <Boton variant="secondary" onClick={() => void completarCita(cita.id).then(alCambiar)}>
              Marcar como completada
            </Boton>
          )}
          {!pasada && (
            <Confirmar
              trigger={<Boton variant="ghost">Cancelar</Boton>}
              titulo="¿Cancelar esta cita?"
              descripcion={`Se liberará el horario del ${fechaMx(cita.inicio)} a las ${horaMx(cita.inicio)}.`}
              accion="Cancelar cita"
              onConfirmar={() => void cancelarCita(cita.id).then(alCambiar)}
            />
          )}
        </div>
      )}
    </Card>
  );
}
