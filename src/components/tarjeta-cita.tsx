"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { CalendarClock, Check, Hourglass, MapPin, MessageCircle, Video, X } from "lucide-react";
import { Badge, Boton, Card, Confirmar } from "@/components/kit";
import { avisarCita, cancelarCita, completarCita, fechaMx, horaMx, mensajeCita, responderCita, salaAbierta, type Cita, type ResultadoAviso } from "@/lib/agenda";
import { cn } from "@/lib/utils";

/** Texto corto de cómo salió el aviso por WhatsApp a la otra parte. */
export function textoAviso(r: ResultadoAviso, a: string): string {
  if (r.estado === "enviado") return `Avisamos a ${a} por WhatsApp.`;
  if (r.estado === "sin_telefono") return `${a} no tiene WhatsApp registrado: verá el aviso en su app.`;
  if (r.estado === "no_configurado") return `${a} verá el aviso en su app (el envío automático por WhatsApp aún no está activado).`;
  return `${a} verá el aviso en su app (el WhatsApp no se pudo enviar).`;
}

/**
 * Una cita con las acciones que le tocan a cada parte: videoconsulta (desde 15 minutos antes), aceptar o rechazar una
 * solicitud (especialista), marcar como completada y cancelar. Cada cambio avisa por WhatsApp a la otra parte.
 */
export type AvisoCita = { texto: string; manual?: string; error?: boolean };

export function TarjetaCita({ cita, con, esMedico, alCambiar, alAvisar }: { cita: Cita; con: string; esMedico: boolean; alCambiar: () => void; alAvisar?: (a: AvisoCita) => void }) {
  const [ahora, setAhora] = useState(() => Date.now());
  const [respondiendo, setRespondiendo] = useState<null | "rechazar">(null);
  const [nota, setNota] = useState("");
  const [ocupado, setOcupado] = useState(false);
  const [avisoLocal, setAviso] = useState<AvisoCita | null>(null);
  // Si la página muestra los avisos (la tarjeta puede desaparecer al cambiar de estado), se los pasa a ella.
  const mostrar = (a: AvisoCita | null) => (alAvisar && a ? alAvisar(a) : setAviso(a));
  const aviso = avisoLocal;
  useEffect(() => {
    const t = setInterval(() => setAhora(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  const abierta = salaAbierta(cita, ahora);
  const pasada = Date.parse(cita.fin) < ahora;
  const presencial = cita.modalidad === "presencial";
  const solicitada = cita.estado === "solicitada";
  const otraParte = esMedico ? con.split(" ")[0] : "tu especialista";

  const responder = async (aceptar: boolean) => {
    setOcupado(true);
    setAviso(null);
    try {
      await responderCita(cita.id, aceptar, nota.trim());
      const r = await avisarCita(cita.id, aceptar ? "confirmada" : "rechazada");
      mostrar({ texto: `${aceptar ? "Cita confirmada." : "Solicitud rechazada."} ${textoAviso(r, otraParte)}`, manual: r.manual });
      setRespondiendo(null);
      setNota("");
      alCambiar();
    } catch (e) {
      setAviso({ texto: mensajeCita(e), error: true });
    } finally {
      setOcupado(false);
    }
  };

  const cancelar = async () => {
    setAviso(null);
    await cancelarCita(cita.id);
    const r = await avisarCita(cita.id, "cancelada");
    mostrar({ texto: `Cita cancelada. ${textoAviso(r, otraParte)}`, manual: r.manual });
    alCambiar();
  };

  return (
    <Card className={cn("p-5", solicitada && "border-2 border-dashed border-gold")}>
      <div className="flex flex-wrap items-center gap-4">
        <span className={cn("grid size-11 shrink-0 place-items-center rounded-xl", solicitada ? "bg-gold/20 text-espresso" : presencial ? "bg-primary text-primary-foreground" : "bg-gold/25 text-espresso")}>
          {solicitada ? <Hourglass className="size-5" aria-hidden /> : presencial ? <MapPin className="size-5" aria-hidden /> : <CalendarClock className="size-5" aria-hidden />}
        </span>
        <div className="min-w-48 flex-1">
          <p className="font-semibold first-letter:uppercase">
            {fechaMx(cita.inicio)} · {horaMx(cita.inicio)}
          </p>
          <p className="text-sm text-muted-foreground">
            {presencial ? "Presencial" : "Telemedicina"} · {con}
            {cita.motivo ? ` · ${cita.motivo}` : ""}
          </p>
          {cita.estado === "rechazada" && cita.nota_respuesta && <p className="mt-1 text-sm">Nota: {cita.nota_respuesta}</p>}
          {cita.estado === "agendada" && cita.nota_respuesta && <p className="mt-1 text-sm">Nota de {esMedico ? "tu respuesta" : "tu especialista"}: {cita.nota_respuesta}</p>}
        </div>

        {solicitada ? (
          esMedico ? (
            pasada ? (
              <Badge tone="neutral">Sin respuesta</Badge>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <Boton disabled={ocupado} onClick={() => void responder(true)}>
                  <Check className="size-4" aria-hidden /> Aceptar
                </Boton>
                <Boton variant="secondary" disabled={ocupado} onClick={() => setRespondiendo(respondiendo ? null : "rechazar")}>
                  <X className="size-4" aria-hidden /> Rechazar
                </Boton>
              </div>
            )
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone="warn">{pasada ? "Sin respuesta" : "Por confirmar"}</Badge>
              {!pasada && (
                <Confirmar trigger={<Boton variant="ghost">Cancelar solicitud</Boton>} titulo="¿Cancelar tu solicitud?" descripcion="Se liberará el horario y avisaremos a tu especialista." accion="Cancelar solicitud" onConfirmar={() => void cancelar()} />
              )}
            </div>
          )
        ) : cita.estado !== "agendada" ? (
          <Badge tone={cita.estado === "completada" ? "ok" : cita.estado === "rechazada" ? "risk" : "neutral"}>{cita.estado === "rechazada" ? "No aceptada" : cita.estado}</Badge>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            {abierta ? (
              <Link href={`/consulta/${cita.id}`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90">
                <Video className="size-4" aria-hidden /> Entrar a la videoconsulta
              </Link>
            ) : (
              !pasada && <Badge tone="ok">{presencial ? "Confirmada · en consultorio" : "Confirmada · la sala abre 15 min antes"}</Badge>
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
                descripcion={`Se liberará el horario del ${fechaMx(cita.inicio)} a las ${horaMx(cita.inicio)} y avisaremos a ${otraParte}.`}
                accion="Cancelar cita"
                onConfirmar={() => void cancelar()}
              />
            )}
          </div>
        )}
      </div>

      {solicitada && esMedico && !pasada && (
        <p className="mt-3 text-xs text-muted-foreground">
          Solicitud de tu paciente{cita.telefono_paciente ? ` · WhatsApp ${cita.telefono_paciente}` : ""}. Al aceptar, le confirmamos por WhatsApp y en su app.
        </p>
      )}
      {respondiendo === "rechazar" && (
        <div className="mt-4 flex flex-wrap items-end gap-3 border-t pt-4">
          <label className="min-w-64 flex-1 text-sm">
            Mensaje para tu paciente (opcional)
            <input value={nota} maxLength={300} onChange={(e) => setNota(e.target.value)} placeholder="p. ej. Ese día estaré fuera, ¿te funciona el jueves?" className="mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
          </label>
          <Boton variant="secondary" disabled={ocupado} onClick={() => void responder(false)}>
            Rechazar solicitud
          </Boton>
        </div>
      )}
      {aviso && (
        <div className={cn("mt-4 flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm", aviso.error ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok")}>
          <span className="flex-1">{aviso.texto}</span>
          {aviso.manual && (
            <a href={aviso.manual} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#25D366] px-3 font-semibold text-white">
              <MessageCircle className="size-4" aria-hidden /> Enviar por mi WhatsApp
            </a>
          )}
        </div>
      )}
    </Card>
  );
}
