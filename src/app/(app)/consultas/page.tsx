"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { MapPin, Video } from "lucide-react";
import { TarjetaCita } from "@/components/tarjeta-cita";
import { Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { TarjetaHistoriaPaciente } from "@/components/historia-tarjetas";
import { avisarCita, fechaMx, guardarMiTelefono, horaMx, horariosLibres, mensajeCita, miTelefono, misCitas, solicitarCita, type Cita, type Modalidad } from "@/lib/agenda";
import { misMedicos, type MedicoVinculado } from "@/lib/clinica";
import { cn } from "@/lib/utils";

/**
 * Consultas del paciente: ve la disponibilidad real de sus especialistas vinculados (sin citas ni horarios
 * bloqueados), solicita una cita presencial o por telemedicina y la sigue hasta que el especialista la confirma.
 */
export default function ConsultasPage() {
  const [medicos, setMedicos] = useState<MedicoVinculado[] | null>(null);
  const [citas, setCitas] = useState<Cita[]>([]);
  // WhatsApp guardado en la cuenta del paciente (Perfil): se usa en todas sus citas sin volver a pedirlo.
  const [telGuardado, setTelGuardado] = useState("");
  const [ahora] = useState(() => Date.now());

  const cargarCitas = useCallback(() => void misCitas().then(setCitas), []);

  useEffect(() => {
    let vigente = true;
    void Promise.all([misMedicos(), misCitas(), miTelefono().catch(() => "")]).then(([m, c, t]) => {
      if (!vigente) return;
      setMedicos(m);
      setCitas(c);
      setTelGuardado(t);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!medicos) return <Cargando />;
  const nombreDe = (id: string) => medicos.find((m) => m.medico_id === id)?.nombre ?? "Tu médico";
  const proximas = citas.filter((c) => (c.estado === "agendada" || c.estado === "solicitada") && Date.parse(c.fin) + 30 * 60_000 > ahora);
  // Solicitudes que el especialista no pudo aceptar (de la última semana), para que el paciente elija otro horario.
  const rechazadas = citas.filter((c) => c.estado === "rechazada" && Date.parse(c.inicio) > ahora - 7 * 86_400_000);


  return (
    <>
      <PageHeader eyebrow="Mi especialista" title="Consultas" description="Elige un horario libre de tu especialista, presencial o por videoconsulta. Te confirmamos por WhatsApp en cuanto lo acepte." />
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
        {rechazadas.length > 0 && (
          <div className="mt-3 space-y-3">
            {rechazadas.map((c) => (
              <TarjetaCita key={c.id} cita={c} con={nombreDe(c.medico_id)} esMedico={false} alCambiar={cargarCitas} />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10">
        <SeccionTitulo>Agendar una cita</SeccionTitulo>
        {medicos.length ? (
          <div className="space-y-5">
            {medicos.map((m) => (
              <Reservar key={m.medico_id} medico={m} telefonoGuardado={telGuardado} alGuardarTelefono={setTelGuardado} alAgendar={cargarCitas} />
            ))}
          </div>
        ) : (
          <Card className="text-sm text-muted-foreground">
            Para agendar, primero elige a tu especialista en{" "}
            <Link href="/mi-medico" className="font-semibold text-primary">
              Mi especialista
            </Link>
            .
          </Card>
        )}
      </section>
    </>
  );
}

type Dia = { fecha: string; horarios: { inicio: string; duracion: number }[] };

function Reservar({ medico, telefonoGuardado, alGuardarTelefono, alAgendar }: { medico: MedicoVinculado; telefonoGuardado: string; alGuardarTelefono: (t: string) => void; alAgendar: () => void }) {
  const [dias, setDias] = useState<Dia[] | null>(null);
  const [fecha, setFecha] = useState<string | null>(null);
  const [hora, setHora] = useState<string | null>(null);
  const [modalidad, setModalidad] = useState<Modalidad>("presencial");
  const [motivo, setMotivo] = useState("");
  const [telefono, setTelefono] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const tieneTelefono = telefonoGuardado.length === 10;
  const tel = tieneTelefono ? telefonoGuardado : telefono;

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
  const elegido = delDia.find((h) => h.inicio === hora);
  const primerNombre = medico.nombre.split(" ")[0];

  return (
    <Card>
      <p className="font-semibold">{medico.nombre}</p>
      <p className="text-sm text-muted-foreground">{medico.especialidad}</p>
      {dias === null ? (
        <p className="mt-4 text-sm text-muted-foreground">Buscando horarios…</p>
      ) : dias.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">{primerNombre} no tiene horarios libres en las próximas 3 semanas. Escríbele desde Mi especialista.</p>
      ) : (
        <>
          <p className="mt-4 text-sm text-muted-foreground">Horarios libres de {primerNombre} (hora del centro de México):</p>
          <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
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
                <span className="block text-[11px] opacity-75">
                  {d.horarios.length} {d.horarios.length === 1 ? "libre" : "libres"}
                </span>
              </button>
            ))}
          </div>
          <div className="mt-4 flex flex-wrap gap-2">
            {delDia.map((h) => (
              <button key={h.inicio} type="button" onClick={() => setHora(h.inicio)} className={cn("rounded-lg border px-3 py-1.5 text-sm tabular-nums", hora === h.inicio ? "border-primary bg-primary-soft font-semibold text-primary" : "hover:border-primary/40")}>
                {horaMx(h.inicio)}
              </button>
            ))}
          </div>
          {hora && elegido && (
            <form
              className="mt-5 grid gap-4 border-t pt-5 sm:grid-cols-2"
              onSubmit={async (e) => {
                e.preventDefault();
                setError(null);
                setExito(null);
                if (tel.replace(/\D/g, "").length !== 10) return setError("Escribe tu WhatsApp a 10 dígitos para avisarte cuando se confirme.");
                setCargando(true);
                try {
                  // La primera vez se guarda en su cuenta: ya no se le vuelve a preguntar.
                  if (!tieneTelefono) {
                    await guardarMiTelefono(tel).catch(() => {});
                    alGuardarTelefono(tel.replace(/\D/g, ""));
                  }
                  const id = await solicitarCita({ medicoId: medico.medico_id, inicio: hora, modalidad, motivo: motivo.trim(), telefono: tel });
                  const r = await avisarCita(id, "solicitada");
                  setExito(
                    `Solicitud enviada: ${modalidad === "presencial" ? "consulta presencial" : "videoconsulta"} el ${fechaMx(hora)} a las ${horaMx(hora)}. ${r.estado === "enviado" ? `Avisamos a ${primerNombre} por WhatsApp; ` : `${primerNombre} la verá en su agenda; `}te confirmaremos por WhatsApp en cuanto la acepte.`,
                  );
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
              <div className="text-sm font-medium sm:col-span-2">
                ¿Cómo quieres tu consulta?
                <div className="mt-1 grid grid-cols-2 gap-2 sm:max-w-md">
                  {(
                    [
                      ["presencial", "Presencial", MapPin],
                      ["telemedicina", "Videoconsulta", Video],
                    ] as const
                  ).map(([m, nombre, Icono]) => (
                    <button key={m} type="button" aria-pressed={modalidad === m} onClick={() => setModalidad(m)} className={cn("flex h-11 items-center justify-center gap-2 rounded-xl border-2 font-semibold transition", modalidad === m ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary/40")}>
                      <Icono className="size-4" aria-hidden /> {nombre}
                    </button>
                  ))}
                </div>
              </div>
              {tieneTelefono ? (
                <div className="text-sm font-medium">
                  Tu WhatsApp
                  <p className="mt-1 flex h-10 items-center gap-2 font-normal text-muted-foreground">
                    {telefonoGuardado.replace(/(\d{2})(\d{4})(\d{4})/, "$1 $2 $3")} ·{" "}
                    <Link href="/cuenta" className="font-semibold text-primary">
                      Cambiar
                    </Link>
                  </p>
                </div>
              ) : (
                <label className="text-sm font-medium">
                  Tu WhatsApp
                  <input inputMode="tel" required value={tel} maxLength={14} onChange={(e) => setTelefono(e.target.value)} placeholder="33 1234 5678" className="mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
                  <span className="mt-1 block text-xs font-normal text-muted-foreground">Lo guardamos en tu cuenta para tus próximas citas.</span>
                </label>
              )}
              <label className="text-sm font-medium">
                Motivo (opcional)
                <input value={motivo} maxLength={300} onChange={(e) => setMotivo(e.target.value)} placeholder="p. ej. seguimiento de mi plan" className="mt-1 h-10 w-full rounded-xl border border-input bg-card px-3 font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/20" />
              </label>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
                <Boton type="submit" disabled={cargando}>
                  {cargando ? "Enviando…" : `Solicitar ${horaMx(hora)} · ${elegido.duracion} min`}
                </Boton>
                <span className="text-xs text-muted-foreground">{primerNombre} recibirá tu solicitud y la confirmará. El horario queda apartado mientras tanto.</span>
              </div>
            </form>
          )}
        </>
      )}
      {error && <p className="mt-3 text-sm text-risk">{error}</p>}
      {exito && <p className="mt-3 rounded-xl bg-ok-soft px-4 py-3 text-sm text-ok">{exito}</p>}
    </Card>
  );
}
