"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { TarjetaCita } from "@/components/tarjeta-cita";
import { Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { TarjetaHistoriaPaciente } from "@/components/historia-tarjetas";
import { agendarCita, fechaMx, horaMx, horariosLibres, mensajeCita, misCitas, type Cita } from "@/lib/agenda";
import { misMedicos, type MedicoVinculado } from "@/lib/clinica";
import { cn } from "@/lib/utils";

/** Telemedicina para el paciente: reserva de videoconsultas con sus médicos vinculados y sus citas. */
export default function ConsultasPage() {
  const [medicos, setMedicos] = useState<MedicoVinculado[] | null>(null);
  const [citas, setCitas] = useState<Cita[]>([]);
  const [ahora] = useState(() => Date.now());

  const cargarCitas = useCallback(() => void misCitas().then(setCitas), []);

  useEffect(() => {
    let vigente = true;
    void Promise.all([misMedicos(), misCitas()]).then(([m, c]) => {
      if (!vigente) return;
      setMedicos(m);
      setCitas(c);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!medicos) return <Cargando />;
  const nombreDe = (id: string) => medicos.find((m) => m.medico_id === id)?.nombre ?? "Tu médico";
  const proximas = citas.filter((c) => c.estado === "agendada" && Date.parse(c.fin) + 30 * 60_000 > ahora);

  return (
    <>
      <PageHeader eyebrow="Telemedicina" title="Consultas" description="Agenda tu videoconsulta con tu médico y entra desde aquí a la hora de tu cita. Sin traslados ni salas de espera." />
      <TarjetaHistoriaPaciente className="mb-8" />

      <section>
        <SeccionTitulo cuenta={proximas.length}>Tus próximas consultas</SeccionTitulo>
        {proximas.length ? (
          <div className="space-y-3">
            {proximas.map((c) => (
              <TarjetaCita key={c.id} cita={c} con={nombreDe(c.medico_id)} esMedico={false} alCambiar={cargarCitas} />
            ))}
          </div>
        ) : (
          <Card className="text-sm text-muted-foreground">No tienes consultas agendadas.</Card>
        )}
      </section>

      <section className="mt-10">
        <SeccionTitulo>Agendar una videoconsulta</SeccionTitulo>
        {medicos.length ? (
          <div className="space-y-5">
            {medicos.map((m) => (
              <Reservar key={m.medico_id} medico={m} alAgendar={cargarCitas} />
            ))}
          </div>
        ) : (
          <Card className="text-sm text-muted-foreground">
            Para agendar, primero vincula a tu médico en{" "}
            <Link href="/mi-medico" className="font-semibold text-primary">
              Mi médico
            </Link>
            .
          </Card>
        )}
      </section>
    </>
  );
}

function Reservar({ medico, alAgendar }: { medico: MedicoVinculado; alAgendar: () => void }) {
  const [dias, setDias] = useState<{ fecha: string; horarios: string[] }[] | null>(null);
  const [fecha, setFecha] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  const cargar = useCallback(
    () =>
      horariosLibres(medico.medico_id).then((d) => {
        setDias(d);
        setFecha((f) => (f && d.some((x) => x.fecha === f) ? f : (d[0]?.fecha ?? null)));
      }),
    [medico.medico_id],
  );

  useEffect(() => {
    let vigente = true;
    void horariosLibres(medico.medico_id).then((d) => {
      if (!vigente) return;
      setDias(d);
      setFecha(d[0]?.fecha ?? null);
    });
    return () => {
      vigente = false;
    };
  }, [medico.medico_id]);

  const delDia = dias?.find((d) => d.fecha === fecha)?.horarios ?? [];

  return (
    <Card>
      <p className="font-semibold">{medico.nombre}</p>
      <p className="text-sm text-muted-foreground">{medico.especialidad}</p>
      {dias === null ? (
        <p className="mt-4 text-sm text-muted-foreground">Buscando horarios…</p>
      ) : dias.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Tu médico no tiene horarios libres en los próximos 14 días. Escríbele en Mi médico.</p>
      ) : (
        <>
          <div className="mt-5 flex gap-2 overflow-x-auto pb-1">
            {dias.map((d) => (
              <button
                key={d.fecha}
                type="button"
                onClick={() => {
                  setFecha(d.fecha);
                  setHora(null);
                }}
                className={cn("shrink-0 rounded-xl border px-4 py-2 text-sm first-letter:uppercase", fecha === d.fecha ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40")}
              >
                {new Date(`${d.fecha}T12:00:00-06:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" })}
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {delDia.map((h) => (
              <button key={h} type="button" onClick={() => setHora(h)} className={cn("rounded-lg border px-3 py-1.5 text-sm tabular-nums", hora === h ? "border-primary bg-primary-soft font-semibold text-primary" : "hover:border-primary/40")}>
                {horaMx(h)}
              </button>
            ))}
          </div>
          {hora && (
            <form
              className="mt-5 flex flex-wrap items-end gap-3 border-t pt-5"
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                setExito(null);
                setCargando(true);
                try {
                  await agendarCita(medico.medico_id, hora, motivo.trim());
                  setExito(`Listo: tu consulta es el ${fechaMx(hora)} a las ${horaMx(hora)}.`);
                  setHora(null);
                  setMotivo("");
                  alAgendar();
                  await cargar();
                } catch (err) {
                  setError(mensajeCita(err));
                  await cargar();
                } finally {
                  setCargando(false);
                }
              }}
            >
              <label className="min-w-64 flex-1 text-sm">
                Motivo (opcional)
                <input value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} placeholder="p. ej. revisión de dosis" className="mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
              </label>
              <Boton type="submit" disabled={cargando}>
                {cargando ? "Agendando…" : `Agendar ${horaMx(hora)}`}
              </Boton>
            </form>
          )}
        </>
      )}
      {error && <p className="mt-3 text-sm text-risk">{error}</p>}
      {exito && <p className="mt-3 text-sm text-ok">{exito}</p>}
    </Card>
  );
}
