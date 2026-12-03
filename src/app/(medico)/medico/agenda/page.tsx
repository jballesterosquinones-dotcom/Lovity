"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Ban, CalendarDays, ChevronDown, ChevronLeft, ChevronRight, Hourglass, List, MapPin, MessageCircle, Plus, Trash2, Video, X } from "lucide-react";
import { TarjetaCita, type AvisoCita } from "@/components/tarjeta-cita";
import { Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import {
  agendarCitaMedico,
  bloqueosEntre,
  borrarBloqueo,
  citasEntre,
  crearBloqueo,
  DIAS,
  diaMx,
  disponibilidadDe,
  guardarDisponibilidad,
  guardarWhatsappMedico,
  horaMx,
  isoMx,
  mensajeCita,
  ZONA,
  type Bloque,
  type BloqueoAgenda,
  type Cita,
  type Modalidad,
} from "@/lib/agenda";
import { cliente } from "@/lib/nube";
import { expedientesDe, misPacientes, useRol } from "@/lib/clinica";
import { cn } from "@/lib/utils";

const CAMPO = "h-11 w-full rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
const CAMPO_CHICO = "h-10 rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
// Lunes a domingo, como se lee una agenda en México.
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];
const HORA_PX = 56;

/** Fechas AAAA-MM-DD en hora de México: suma días sin problemas de horario. */
const sumarDias = (fecha: string, n: number) => new Date(Date.parse(`${fecha}T12:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
const lunesDe = (fecha: string) => {
  const dow = new Date(`${fecha}T12:00:00Z`).getUTCDay();
  return sumarDias(fecha, dow === 0 ? -6 : 1 - dow);
};
const etiquetaDia = (fecha: string, formato: Intl.DateTimeFormatOptions) => new Date(`${fecha}T12:00:00-06:00`).toLocaleDateString("es-MX", { timeZone: ZONA, ...formato });
/** Minutos desde medianoche (hora de México) de un instante. */
const minutosMx = (iso: string) => {
  const [h, m] = new Date(iso).toLocaleTimeString("en-GB", { timeZone: ZONA, hour: "2-digit", minute: "2-digit", hour12: false }).split(":").map(Number);
  return (h % 24) * 60 + m;
};

type Paciente = { id: string; nombre: string };
type Nueva = { modo: "cita" | "bloqueo"; pacienteId: string; fecha: string; hora: string; duracion: number; modalidad: Modalidad; motivo: string; fechaFin: string; horaFin: string; todoDia: boolean };
const VISIBLES = (c: Cita) => c.estado === "agendada" || c.estado === "solicitada" || c.estado === "completada";
const sumarHora = (hora: string, min: number) => {
  const t = Math.min(23 * 60 + 59, Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5)) + min);
  return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
};

export default function AgendaPage() {
  const { medico } = useRol();
  // Instante de referencia fijo durante el render (la regla de pureza de React no permite leer el reloj al dibujar).
  const [ahora] = useState(() => Date.now());
  const hoy = diaMx(new Date(ahora));
  const [vista, setVista] = useState<"semana" | "lista">("semana");
  const [lunes, setLunes] = useState(() => lunesDe(diaMx(new Date())));
  const [citas, setCitas] = useState<Cita[] | null>(null);
  const [pacientes, setPacientes] = useState<Paciente[]>([]);
  const [nueva, setNueva] = useState<Nueva | null>(null);
  const [seleccion, setSeleccion] = useState<Cita | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [bloqueos, setBloqueos] = useState<BloqueoAgenda[]>([]);
  const [bloqueoSel, setBloqueoSel] = useState<BloqueoAgenda | null>(null);
  const [pendientes, setPendientes] = useState<Cita[]>([]);
  const [avisoCita, setAvisoCita] = useState<AvisoCita | null>(null);
  const [horario, setHorario] = useState<Bloque[]>([]);
  // Solicitud que llegó por el enlace del WhatsApp (?cita=…), para resaltarla.
  const [destacada, setDestacada] = useState<string | null>(null);

  const nombres = useMemo(() => Object.fromEntries(pacientes.map((p) => [p.id, p.nombre])), [pacientes]);

  const cargar = useCallback(async () => {
    const desde = new Date(`${lunes}T00:00:00-06:00`);
    const hasta = new Date(`${sumarDias(lunes, 7)}T00:00:00-06:00`);
    if (!medico) return;
    const [c, b, p] = await Promise.all([citasEntre(desde, hasta), bloqueosEntre(medico.user_id, desde, hasta), solicitudesPendientes(medico.user_id)]);
    setCitas(c.filter((x) => x.medico_id === medico.user_id && VISIBLES(x)));
    setBloqueos(b);
    setPendientes(p);
  }, [lunes, medico]);

  useEffect(() => {
    if (!medico) return;
    let vigente = true;
    void Promise.all([solicitudesPendientes(medico.user_id), disponibilidadDe(medico.user_id)]).then(([p, h]) => {
      if (!vigente) return;
      setPendientes(p);
      setHorario(h);
      const id = new URLSearchParams(window.location.search).get("cita");
      if (id) setDestacada(id);
    });
    void (async () => {
      const lista = await misPacientes();
      const exp = await expedientesDe(lista.map((p) => p.paciente_id));
      if (vigente) setPacientes(lista.map((p) => ({ id: p.paciente_id, nombre: exp[p.paciente_id]?.perfil?.nombre || p.nombre || p.correo })).sort((a, b) => a.nombre.localeCompare(b.nombre)));
    })();
    return () => {
      vigente = false;
    };
  }, [medico]);

  // Citas de la semana visible (se vuelve a pedir al cambiar de semana).
  useEffect(() => {
    if (!medico) return;
    let vigente = true;
    const desde = new Date(`${lunes}T00:00:00-06:00`);
    const hasta = new Date(`${sumarDias(lunes, 7)}T00:00:00-06:00`);
    void Promise.all([citasEntre(desde, hasta), bloqueosEntre(medico.user_id, desde, hasta)]).then(([c, b]) => {
      if (!vigente) return;
      setCitas(c.filter((x) => x.medico_id === medico.user_id && VISIBLES(x)));
      setBloqueos(b);
    });
    return () => {
      vigente = false;
    };
  }, [medico, lunes]);

  if (!medico || !citas) return <Cargando />;

  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const delDia = (fecha: string) => citas.filter((c) => diaMx(new Date(c.inicio)) === fecha).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const vigentes = citas.filter((c) => c.estado === "agendada" || c.estado === "solicitada");
  const deHoy = citas.filter((c) => diaMx(new Date(c.inicio)) === hoy && c.estado === "agendada");
  const presenciales = vigentes.filter((c) => c.modalidad === "presencial").length;
  const abrirNueva = (fecha = hoy >= lunes && hoy < sumarDias(lunes, 7) ? hoy : lunes, hora = "09:00", modo: Nueva["modo"] = "cita") => {
    setSeleccion(null);
    setBloqueoSel(null);
    setAviso(null);
    setNueva({ modo, pacienteId: "", fecha, hora, duracion: 30, modalidad: "telemedicina", motivo: "", fechaFin: fecha, horaFin: sumarHora(hora, 60), todoDia: false });
  };
  /** Tramos de un bloqueo dentro de un día (en minutos desde medianoche), para dibujarlo en la semana. */
  const bloqueosDelDia = (fecha: string) => {
    const ini = Date.parse(`${fecha}T00:00:00-06:00`);
    const fin = ini + 86_400_000;
    return bloqueos
      .filter((b) => Date.parse(b.inicio) < fin && Date.parse(b.fin) > ini)
      .map((b) => ({ b, desde: (Math.max(ini, Date.parse(b.inicio)) - ini) / 60_000, hasta: (Math.min(fin, Date.parse(b.fin)) - ini) / 60_000 }));
  };
  const horarioDelDia = (fecha: string) => {
    const dow = new Date(`${fecha}T12:00:00Z`).getUTCDay();
    const m = (t: string) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
    return horario.filter((h) => h.dia_semana === dow).map((h) => ({ desde: m(h.hora_inicio), hasta: m(h.hora_fin) }));
  };

  // Rango de horas visible: 7 a 21 h, ampliado si hay citas fuera.
  const minutosCitas = [...citas.flatMap((c) => [minutosMx(c.inicio), minutosMx(c.fin)]), ...dias.flatMap(horarioDelDia).flatMap((h) => [h.desde, h.hasta])];
  const horaIni = Math.min(7, ...minutosCitas.map((m) => Math.floor(m / 60)));
  const horaFin = Math.max(21, ...minutosCitas.map((m) => Math.ceil(m / 60)));
  const horas = Array.from({ length: horaFin - horaIni }, (_, i) => horaIni + i);

  return (
    <>
      <PageHeader eyebrow="Portal de especialistas" title="Agenda" description="Tus citas presenciales y por telemedicina. Agenda con tus pacientes en segundos (hora del centro de México).">
        <div className="flex flex-wrap gap-2">
          <Boton variant="secondary" onClick={() => abrirNueva(undefined, undefined, "bloqueo")}>
            <Ban className="size-4" aria-hidden /> Bloquear horario
          </Boton>
          <Boton onClick={() => abrirNueva()}>
            <Plus className="size-4" aria-hidden /> Nueva cita
          </Boton>
        </div>
      </PageHeader>

      {!medico.telefono_whatsapp && <WhatsappMedico />}

      {/* Solicitudes de pacientes por confirmar */}
      {pendientes.length > 0 && (
        <section className="mb-8">
          <SeccionTitulo cuenta={pendientes.length}>Solicitudes por confirmar</SeccionTitulo>
          <p className="-mt-2 mb-3 text-sm text-muted-foreground">Tus pacientes eligieron estos horarios. El espacio queda apartado hasta que respondas; al aceptar o rechazar le avisamos por WhatsApp.</p>
          <div className="space-y-3">
            {[...pendientes]
              .sort((a, b) => Number(b.id === destacada) - Number(a.id === destacada) || a.inicio.localeCompare(b.inicio))
              .map((c) => (
                <div key={c.id} className={cn(c.id === destacada && "rounded-2xl ring-2 ring-gold ring-offset-2")}>
                  <TarjetaCita cita={c} con={nombres[c.paciente_id] ?? "Paciente"} esMedico alCambiar={() => void cargar()} alAvisar={setAvisoCita} />
                </div>
              ))}
          </div>
        </section>
      )}
      {avisoCita && (
        <div className={cn("mb-6 flex flex-wrap items-center gap-3 rounded-xl px-4 py-3 text-sm", avisoCita.error ? "bg-warn-soft text-warn" : "bg-ok-soft text-ok")}>
          <span className="flex-1">{avisoCita.texto}</span>
          {avisoCita.manual && (
            <a href={avisoCita.manual} target="_blank" rel="noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#25D366] px-3 font-semibold text-white">
              <MessageCircle className="size-4" aria-hidden /> Enviar por mi WhatsApp
            </a>
          )}
          <button type="button" aria-label="Cerrar aviso" onClick={() => setAvisoCita(null)}>
            <X className="size-4" aria-hidden />
          </button>
        </div>
      )}

      {/* Resumen */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Resumen etiqueta="Hoy" valor={`${deHoy.length} ${deHoy.length === 1 ? "cita" : "citas"}`} detalle={deHoy[0] ? `Siguiente: ${horaMx(deHoy.find((c) => Date.parse(c.fin) > ahora)?.inicio ?? deHoy[0].inicio)}` : "Día libre"} />
        <Resumen etiqueta="Esta semana" valor={`${vigentes.length} ${vigentes.length === 1 ? "cita" : "citas"}`} detalle={`${vigentes.length - presenciales} telemedicina · ${presenciales} presenciales${pendientes.length ? ` · ${pendientes.length} por confirmar` : ""}`} />
        <Resumen etiqueta="Pacientes vinculados" valor={String(pacientes.length)} detalle={<Link href="/medico/invitar" className="font-semibold text-primary hover:underline">Dar de alta paciente</Link>} />
      </div>

      {/* Nueva cita */}
      {nueva && (
        <Card className="mt-6 border-2 border-primary/30">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="inline-flex rounded-xl border bg-card p-1" role="group" aria-label="Qué quieres hacer">
              {(
                [
                  ["cita", "Nueva cita", Plus],
                  ["bloqueo", "Bloquear horario", Ban],
                ] as const
              ).map(([m, nombre, Icono]) => (
                <button key={m} type="button" aria-pressed={nueva.modo === m} onClick={() => setNueva({ ...nueva, modo: m })} className={cn("flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold", nueva.modo === m ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
                  <Icono className="size-4" aria-hidden /> {nombre}
                </button>
              ))}
            </div>
            <button type="button" aria-label="Cerrar" onClick={() => setNueva(null)} className="text-muted-foreground hover:text-foreground">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {nueva.modo === "bloqueo" ? (
            <FormBloqueo
              nueva={nueva}
              hoy={hoy}
              cambiar={setNueva}
              alGuardar={async (texto) => {
                setLunes(lunesDe(nueva.fecha));
                setNueva(null);
                setAviso(texto);
                await cargar();
              }}
              medicoId={medico.user_id}
            />
          ) : pacientes.length === 0 ? (
            <p className="mt-4 text-sm text-muted-foreground">
              Aún no tienes pacientes vinculados.{" "}
              <Link href="/medico/invitar" className="font-semibold text-primary hover:underline">
                Da de alta a tu primer paciente
              </Link>
              .
            </p>
          ) : (
            <form
              className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
              onSubmit={async (e) => {
                e.preventDefault();
                setAviso(null);
                if (!nueva.pacienteId) return setAviso("Elige con qué paciente es la cita.");
                try {
                  await agendarCitaMedico({ pacienteId: nueva.pacienteId, inicio: isoMx(nueva.fecha, nueva.hora), duracion: nueva.duracion, modalidad: nueva.modalidad, motivo: nueva.motivo.trim() });
                  setLunes(lunesDe(nueva.fecha));
                  setNueva(null);
                  setAviso(`Cita agendada con ${nombres[nueva.pacienteId]} el ${etiquetaDia(nueva.fecha, { weekday: "long", day: "numeric", month: "long" })} a las ${nueva.hora}.`);
                  await cargar();
                } catch (err) {
                  setAviso(mensajeCita(err));
                }
              }}
            >
              <label className="text-sm font-medium sm:col-span-2">
                Paciente
                <select required className={cn(CAMPO, "mt-1")} value={nueva.pacienteId} onChange={(e) => setNueva({ ...nueva, pacienteId: e.target.value })}>
                  <option value="">Elige un paciente…</option>
                  {pacientes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.nombre}
                    </option>
                  ))}
                </select>
              </label>
              <div className="text-sm font-medium sm:col-span-2">
                Modalidad
                <div className="mt-1 grid grid-cols-2 gap-2">
                  {(
                    [
                      ["telemedicina", "Telemedicina", Video],
                      ["presencial", "Presencial", MapPin],
                    ] as const
                  ).map(([m, nombre, Icono]) => (
                    <button
                      key={m}
                      type="button"
                      aria-pressed={nueva.modalidad === m}
                      onClick={() => setNueva({ ...nueva, modalidad: m })}
                      className={cn("flex h-11 items-center justify-center gap-2 rounded-xl border-2 font-semibold transition", nueva.modalidad === m ? (m === "presencial" ? "border-primary bg-primary text-primary-foreground" : "border-gold bg-gold text-espresso") : "bg-card hover:border-primary/40")}
                    >
                      <Icono className="size-4" aria-hidden /> {nombre}
                    </button>
                  ))}
                </div>
              </div>
              <label className="text-sm font-medium">
                Fecha
                <input required type="date" min={hoy} className={cn(CAMPO, "mt-1")} value={nueva.fecha} onChange={(e) => setNueva({ ...nueva, fecha: e.target.value })} />
              </label>
              <label className="text-sm font-medium">
                Hora
                <input required type="time" step={300} className={cn(CAMPO, "mt-1")} value={nueva.hora} onChange={(e) => setNueva({ ...nueva, hora: e.target.value })} />
              </label>
              <label className="text-sm font-medium">
                Duración
                <select className={cn(CAMPO, "mt-1")} value={nueva.duracion} onChange={(e) => setNueva({ ...nueva, duracion: Number(e.target.value) })}>
                  {[15, 20, 30, 45, 60, 90].map((m) => (
                    <option key={m} value={m}>
                      {m} minutos
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-sm font-medium">
                Motivo (opcional)
                <input maxLength={300} placeholder="Seguimiento, primera vez…" className={cn(CAMPO, "mt-1")} value={nueva.motivo} onChange={(e) => setNueva({ ...nueva, motivo: e.target.value })} />
              </label>
              <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
                <Boton type="submit">Agendar cita</Boton>
                <span className="text-xs text-muted-foreground">
                  {nueva.modalidad === "telemedicina" ? "Tu paciente verá la cita en su app y podrá entrar a la videoconsulta 15 minutos antes." : "Tu paciente verá la cita en su app como consulta en consultorio."}
                </span>
              </div>
            </form>
          )}
        </Card>
      )}
      {aviso && <p className={cn("mt-4 rounded-xl px-4 py-3 text-sm", aviso.startsWith("Cita agendada") || aviso.startsWith("Horario bloqueado") ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn")}>{aviso}</p>}

      {/* Barra de semana */}
      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button type="button" aria-label="Semana anterior" onClick={() => setLunes(sumarDias(lunes, -7))} className="grid size-10 place-items-center rounded-xl border bg-card hover:bg-muted">
            <ChevronLeft className="size-4" aria-hidden />
          </button>
          <button type="button" onClick={() => setLunes(lunesDe(hoy))} className="h-10 rounded-xl border bg-card px-4 text-sm font-semibold hover:bg-muted">
            Hoy
          </button>
          <button type="button" aria-label="Semana siguiente" onClick={() => setLunes(sumarDias(lunes, 7))} className="grid size-10 place-items-center rounded-xl border bg-card hover:bg-muted">
            <ChevronRight className="size-4" aria-hidden />
          </button>
          <p className="ml-2 font-semibold first-letter:uppercase">
            {etiquetaDia(lunes, { day: "numeric", month: "short" })} – {etiquetaDia(sumarDias(lunes, 6), { day: "numeric", month: "short", year: "numeric" })}
          </p>
        </div>
        <div className="inline-flex rounded-xl border bg-card p-1" role="group" aria-label="Vista">
          {(
            [
              ["semana", "Semana", CalendarDays],
              ["lista", "Lista", List],
            ] as const
          ).map(([v, nombre, Icono]) => (
            <button key={v} type="button" aria-pressed={vista === v} onClick={() => setVista(v)} className={cn("flex h-8 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold", vista === v ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground")}>
              <Icono className="size-4" aria-hidden /> {nombre}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-3 flex flex-wrap gap-4 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-gold" aria-hidden /> Telemedicina
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-primary" aria-hidden /> Presencial
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded border border-dashed border-espresso/60 bg-gold/30" aria-hidden /> Por confirmar
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-[repeating-linear-gradient(135deg,var(--color-muted-foreground)_0_2px,transparent_2px_5px)] opacity-60" aria-hidden /> Bloqueado
        </span>
        <span className="flex items-center gap-1.5">
          <span className="size-3 rounded bg-ok-soft" aria-hidden /> Abierto a reservas
        </span>
        {vista === "semana" && <span>Toca un espacio para agendar o bloquear ahí.</span>}
      </div>

      {vista === "semana" ? (
        <Card className="mt-3 overflow-x-auto p-0">
          <div className="min-w-[760px]">
            <div className="grid grid-cols-[3.5rem_repeat(7,1fr)] border-b">
              <span />
              {dias.map((d) => (
                <div key={d} className={cn("px-2 py-3 text-center", d === hoy && "bg-primary-soft/50")}>
                  <p className="text-xs text-muted-foreground uppercase">{etiquetaDia(d, { weekday: "short" })}</p>
                  <p className={cn("mx-auto mt-0.5 grid size-8 place-items-center rounded-full text-lg font-semibold", d === hoy && "bg-primary text-primary-foreground")}>{Number(d.slice(8))}</p>
                </div>
              ))}
            </div>
            <div className="relative grid grid-cols-[3.5rem_repeat(7,1fr)]">
              <div>
                {horas.map((h) => (
                  <div key={h} className="relative border-b border-transparent text-right" style={{ height: HORA_PX }}>
                    <span className="absolute -top-2 right-2 text-[11px] text-muted-foreground">{h}:00</span>
                  </div>
                ))}
              </div>
              {dias.map((d) => (
                <div key={d} className={cn("relative border-l", d === hoy && "bg-primary-soft/20")}>
                  {horarioDelDia(d).map((h, i) => (
                    <span key={i} aria-hidden className="pointer-events-none absolute inset-x-0 bg-ok-soft/60" style={{ top: ((h.desde - horaIni * 60) / 60) * HORA_PX, height: ((h.hasta - h.desde) / 60) * HORA_PX }} />
                  ))}
                  {horas.map((h) => (
                    <button
                      key={h}
                      type="button"
                      aria-label={`Agendar el ${etiquetaDia(d, { weekday: "long", day: "numeric" })} a las ${h}:00`}
                      disabled={d < hoy}
                      onClick={() => abrirNueva(d, `${String(h).padStart(2, "0")}:00`)}
                      className="relative block w-full border-b border-border/60 transition hover:bg-primary-soft/40 disabled:hover:bg-transparent"
                      style={{ height: HORA_PX }}
                    />
                  ))}
                  {bloqueosDelDia(d).map(({ b, desde, hasta }) => {
                    const top = Math.max(0, ((desde - horaIni * 60) / 60) * HORA_PX);
                    const alto = Math.min(horas.length * HORA_PX, ((hasta - horaIni * 60) / 60) * HORA_PX) - top;
                    if (alto <= 0) return null;
                    return (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => {
                          setNueva(null);
                          setSeleccion(null);
                          setBloqueoSel(b);
                        }}
                        className={cn("absolute inset-x-1 overflow-hidden rounded-lg border border-muted-foreground/30 bg-muted px-2 py-1 text-left text-xs text-muted-foreground", "bg-[repeating-linear-gradient(135deg,transparent_0_6px,color-mix(in_oklab,var(--color-muted-foreground)_14%,transparent)_6px_9px)]", bloqueoSel?.id === b.id && "ring-2 ring-espresso ring-offset-1")}
                        style={{ top: top + 1, height: alto - 2 }}
                      >
                        <span className="flex items-center gap-1 font-semibold">
                          <Ban className="size-3 shrink-0" aria-hidden /> Bloqueado
                        </span>
                        {b.motivo && alto > 36 && <span className="block truncate">{b.motivo}</span>}
                      </button>
                    );
                  })}
                  {delDia(d).map((c) => {
                    const ini = minutosMx(c.inicio);
                    const dur = Math.max(20, (Date.parse(c.fin) - Date.parse(c.inicio)) / 60_000);
                    const presencial = c.modalidad === "presencial";
                    const porConfirmar = c.estado === "solicitada";
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => {
                          setNueva(null);
                          setSeleccion(c);
                        }}
                        className={cn(
                          "absolute inset-x-1 overflow-hidden rounded-lg px-2 py-1 text-left text-xs shadow-sm transition hover:brightness-110",
                          porConfirmar ? "border-2 border-dashed border-espresso/50 bg-gold/30 text-espresso" : presencial ? "bg-primary text-primary-foreground" : "bg-gold text-espresso",
                          c.estado === "completada" && "opacity-60",
                          seleccion?.id === c.id && "ring-2 ring-espresso ring-offset-1",
                        )}
                        style={{ top: ((ini - horaIni * 60) / 60) * HORA_PX + 1, height: (dur / 60) * HORA_PX - 2 }}
                      >
                        {dur < 45 ? (
                          <span className="flex items-center gap-1 truncate">
                            {porConfirmar ? <Hourglass className="size-3 shrink-0" aria-hidden /> : presencial ? <MapPin className="size-3 shrink-0" aria-hidden /> : <Video className="size-3 shrink-0" aria-hidden />}
                            <b className="shrink-0">{horaMx(c.inicio)}</b>
                            <span className="truncate">{nombres[c.paciente_id] ?? "Paciente"}</span>
                          </span>
                        ) : (
                          <>
                            <span className="flex items-center gap-1 font-semibold">
                              {porConfirmar ? <Hourglass className="size-3 shrink-0" aria-hidden /> : presencial ? <MapPin className="size-3 shrink-0" aria-hidden /> : <Video className="size-3 shrink-0" aria-hidden />}
                              {horaMx(c.inicio)}
                              {porConfirmar && <span className="font-normal">· por confirmar</span>}
                            </span>
                            <span className="block truncate">{nombres[c.paciente_id] ?? "Paciente"}</span>
                            {c.motivo && dur >= 60 && <span className="block truncate opacity-80">{c.motivo}</span>}
                          </>
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </Card>
      ) : (
        <div className="mt-3 space-y-6">
          {dias.map((d) => {
            const lista = delDia(d);
            const bloq = bloqueosDelDia(d);
            return (
              <section key={d}>
                <p className={cn("mb-2 text-sm font-semibold first-letter:uppercase", d === hoy && "text-primary")}>
                  {etiquetaDia(d, { weekday: "long", day: "numeric", month: "long" })}
                  {d === hoy ? " · Hoy" : ""}
                </p>
                {bloq.map(({ b }) => (
                  <FichaBloqueo key={b.id} b={b} alBorrar={() => void cargar()} className="mb-3" />
                ))}
                {lista.length ? (
                  <div className="space-y-3">
                    {lista.map((c) => (
                      <TarjetaCita key={c.id} cita={c} con={nombres[c.paciente_id] ?? "Paciente"} esMedico alCambiar={() => void cargar()} alAvisar={setAvisoCita} />
                    ))}
                  </div>
                ) : bloq.length ? null : (
                  <button type="button" disabled={d < hoy} onClick={() => abrirNueva(d)} className="w-full rounded-xl border border-dashed px-4 py-3 text-left text-sm text-muted-foreground hover:border-primary/40 hover:text-foreground disabled:hover:border-border disabled:hover:text-muted-foreground">
                    {d < hoy ? "Sin citas" : "Sin citas · toca para agendar"}
                  </button>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Detalle de la cita elegida */}
      {seleccion && vista === "semana" && (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <SeccionTitulo className="mb-0">Cita seleccionada</SeccionTitulo>
            <div className="flex items-center gap-3">
              <Link href={`/medico/pacientes/${seleccion.paciente_id}`} className="text-sm font-semibold text-primary hover:underline">
                Ver expediente
              </Link>
              <button type="button" aria-label="Cerrar" onClick={() => setSeleccion(null)} className="text-muted-foreground hover:text-foreground">
                <X className="size-5" aria-hidden />
              </button>
            </div>
          </div>
          <TarjetaCita
            cita={seleccion}
            con={nombres[seleccion.paciente_id] ?? "Paciente"}
            esMedico
            alCambiar={() => {
              setSeleccion(null);
              void cargar();
            }}
            alAvisar={setAvisoCita}
          />
        </div>
      )}
      {bloqueoSel && vista === "semana" && (
        <div className="mt-6">
          <div className="mb-2 flex items-center justify-between">
            <SeccionTitulo className="mb-0">Horario bloqueado</SeccionTitulo>
            <button type="button" aria-label="Cerrar" onClick={() => setBloqueoSel(null)} className="text-muted-foreground hover:text-foreground">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          <FichaBloqueo
            b={bloqueoSel}
            alBorrar={() => {
              setBloqueoSel(null);
              void cargar();
            }}
          />
        </div>
      )}

      <HorariosReserva medicoId={medico.user_id} alGuardar={setHorario} />
      {medico.telefono_whatsapp && <WhatsappMedico actual={medico.telefono_whatsapp} plegado />}
    </>
  );
}

function Resumen({ etiqueta, valor, detalle }: { etiqueta: string; valor: string; detalle: React.ReactNode }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-muted-foreground">{etiqueta}</p>
      <p className="mt-1 font-heading text-2xl font-medium">{valor}</p>
      <p className="mt-1 text-xs text-muted-foreground">{detalle}</p>
    </Card>
  );
}

/** Horarios en los que los pacientes pueden reservar videoconsulta por su cuenta. */
function HorariosReserva({ medicoId, alGuardar }: { medicoId: string; alGuardar: (b: Bloque[]) => void }) {
  const [bloques, setBloques] = useState<Bloque[] | null>(null);
  const [estado, setEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  useEffect(() => {
    let vigente = true;
    void disponibilidadDe(medicoId).then((b) => vigente && setBloques(b.map((x) => ({ ...x, hora_inicio: x.hora_inicio.slice(0, 5), hora_fin: x.hora_fin.slice(0, 5) }))));
    return () => {
      vigente = false;
    };
  }, [medicoId]);
  if (!bloques) return null;
  const cambiar = (i: number, cambios: Partial<Bloque>) => setBloques(bloques.map((b, j) => (j === i ? { ...b, ...cambios } : b)));

  return (
    <details className="group mt-10 rounded-2xl border bg-card">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">
        <span>
          <span className="block font-semibold">Tu horario de atención</span>
          <span className="block text-sm text-muted-foreground">Tus pacientes vinculados ven estos espacios (menos tus citas y bloqueos) y te solicitan cita presencial o por videoconsulta.</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="border-t p-5">
        <div className="space-y-6">
          {ORDEN_DIAS.map((dia) => {
            const delDia = bloques.map((b, i) => ({ b, i })).filter(({ b }) => b.dia_semana === dia);
            return (
              <div key={dia} className="grid gap-3 border-b pb-5 last:border-0 last:pb-0 sm:grid-cols-[8rem_1fr]">
                <p className="pt-2 font-medium">{DIAS[dia]}</p>
                <div className="space-y-2">
                  {delDia.length === 0 && <p className="pt-2 text-sm text-muted-foreground">Sin reservas</p>}
                  {delDia.map(({ b, i }) => (
                    <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                      <input type="time" step={900} className={CAMPO_CHICO} value={b.hora_inicio} onChange={(e) => cambiar(i, { hora_inicio: e.target.value })} aria-label="Desde" />
                      <span>a</span>
                      <input type="time" step={900} className={CAMPO_CHICO} value={b.hora_fin} onChange={(e) => cambiar(i, { hora_fin: e.target.value })} aria-label="Hasta" />
                      <select className={CAMPO_CHICO} value={b.duracion_min} onChange={(e) => cambiar(i, { duracion_min: Number(e.target.value) })} aria-label="Duración de cada consulta">
                        {[15, 20, 30, 45, 60].map((m) => (
                          <option key={m} value={m}>
                            {m} min por consulta
                          </option>
                        ))}
                      </select>
                      <button type="button" aria-label="Quitar horario" className="grid size-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-risk" onClick={() => setBloques(bloques.filter((_, j) => j !== i))}>
                        <Trash2 className="size-4" aria-hidden />
                      </button>
                    </div>
                  ))}
                  <button type="button" className="flex items-center gap-1.5 text-sm font-semibold text-primary" onClick={() => setBloques([...bloques, { dia_semana: dia, hora_inicio: "09:00", hora_fin: "13:00", duracion_min: 30 }])}>
                    <Plus className="size-4" aria-hidden /> Agregar horario
                  </button>
                </div>
              </div>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <Boton
            disabled={guardando}
            onClick={async () => {
              setEstado(null);
              if (bloques.some((b) => b.hora_fin <= b.hora_inicio)) return setEstado({ tipo: "error", texto: "Revisa los horarios: la hora final debe ser después de la inicial." });
              setGuardando(true);
              try {
                await guardarDisponibilidad(medicoId, bloques);
                alGuardar(bloques);
                setEstado({ tipo: "ok", texto: "Horarios guardados. Tus pacientes ya ven estos espacios para solicitar cita." });
              } catch {
                setEstado({ tipo: "error", texto: "No se pudieron guardar los horarios." });
              } finally {
                setGuardando(false);
              }
            }}
          >
            {guardando ? "Guardando…" : "Guardar horarios"}
          </Boton>
          {estado && <p className={estado.tipo === "ok" ? "text-sm text-ok" : "text-sm text-risk"}>{estado.texto}</p>}
        </div>
      </div>
    </details>
  );
}

/** Solicitudes de pacientes que esperan respuesta (de hoy en adelante, de cualquier semana). */
async function solicitudesPendientes(medicoId: string): Promise<Cita[]> {
  const { data } = await cliente().from("citas").select("*").eq("medico_id", medicoId).eq("estado", "solicitada").gte("fin", new Date().toISOString()).order("inicio");
  return (data ?? []) as Cita[];
}

const rango = (b: BloqueoAgenda) => {
  const mismoDia = diaMx(new Date(b.inicio)) === diaMx(new Date(Date.parse(b.fin) - 1));
  const dia = (iso: string) => etiquetaDia(diaMx(new Date(iso)), { weekday: "long", day: "numeric", month: "long" });
  const todoElDia = minutosMx(b.inicio) === 0 && minutosMx(b.fin) === 0;
  if (todoElDia) return mismoDia ? `${dia(b.inicio)} · todo el día` : `Del ${dia(b.inicio)} al ${dia(new Date(Date.parse(b.fin) - 1).toISOString())}`;
  return mismoDia ? `${dia(b.inicio)} · ${horaMx(b.inicio)} a ${horaMx(b.fin)}` : `Del ${dia(b.inicio)} ${horaMx(b.inicio)} al ${dia(b.fin)} ${horaMx(b.fin)}`;
};

function FichaBloqueo({ b, alBorrar, className }: { b: BloqueoAgenda; alBorrar: () => void; className?: string }) {
  const [borrando, setBorrando] = useState(false);
  return (
    <Card className={cn("flex flex-wrap items-center gap-4 p-5", className)}>
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-muted text-muted-foreground">
        <Ban className="size-5" aria-hidden />
      </span>
      <div className="min-w-48 flex-1">
        <p className="font-semibold first-letter:uppercase">{rango(b)}</p>
        <p className="text-sm text-muted-foreground">Bloqueado{b.motivo ? ` · ${b.motivo}` : ""} · tus pacientes no pueden solicitar cita aquí</p>
      </div>
      <Boton
        variant="ghost"
        disabled={borrando}
        onClick={async () => {
          setBorrando(true);
          await borrarBloqueo(b.id).finally(() => setBorrando(false));
          alBorrar();
        }}
      >
        <Trash2 className="size-4" aria-hidden /> Quitar bloqueo
      </Boton>
    </Card>
  );
}

/** Bloquear un horario: unas horas, un día completo o varios días (vacaciones, congreso, comida). */
function FormBloqueo({ nueva, hoy, cambiar, alGuardar, medicoId }: { nueva: Nueva; hoy: string; cambiar: (n: Nueva) => void; alGuardar: (texto: string) => Promise<void>; medicoId: string }) {
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  return (
    <form
      className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setError(null);
        const fin = nueva.fechaFin < nueva.fecha ? nueva.fecha : nueva.fechaFin;
        const inicio = nueva.todoDia ? isoMx(nueva.fecha, "00:00") : isoMx(nueva.fecha, nueva.hora);
        const termino = nueva.todoDia ? isoMx(sumarDias(fin, 1), "00:00") : isoMx(fin, nueva.horaFin);
        if (Date.parse(termino) <= Date.parse(inicio)) return setError("La hora final debe ser después de la inicial.");
        if (Date.parse(termino) - Date.parse(inicio) > 62 * 86_400_000) return setError("Bloquea como máximo dos meses a la vez.");
        setGuardando(true);
        try {
          await crearBloqueo({ medicoId, inicio, fin: termino, motivo: nueva.motivo.trim() });
          await alGuardar(`Horario bloqueado: ${rango({ id: "", medico_id: medicoId, inicio, fin: termino, motivo: "" })}. Tus pacientes ya no verán esos espacios.`);
        } catch {
          setError("No se pudo bloquear. Intenta de nuevo.");
        } finally {
          setGuardando(false);
        }
      }}
    >
      <label className="flex items-center gap-2 text-sm font-medium sm:col-span-2 lg:col-span-4">
        <input type="checkbox" className="size-4 accent-primary" checked={nueva.todoDia} onChange={(e) => cambiar({ ...nueva, todoDia: e.target.checked })} /> Todo el día (o varios días completos, p. ej. vacaciones)
      </label>
      <label className="text-sm font-medium">
        Desde el día
        <input required type="date" min={hoy} className={cn(CAMPO, "mt-1")} value={nueva.fecha} onChange={(e) => cambiar({ ...nueva, fecha: e.target.value, fechaFin: e.target.value > nueva.fechaFin ? e.target.value : nueva.fechaFin })} />
      </label>
      {!nueva.todoDia && (
        <label className="text-sm font-medium">
          A las
          <input required type="time" step={300} className={cn(CAMPO, "mt-1")} value={nueva.hora} onChange={(e) => cambiar({ ...nueva, hora: e.target.value })} />
        </label>
      )}
      <label className="text-sm font-medium">
        Hasta el día
        <input required type="date" min={nueva.fecha} className={cn(CAMPO, "mt-1")} value={nueva.fechaFin} onChange={(e) => cambiar({ ...nueva, fechaFin: e.target.value })} />
      </label>
      {!nueva.todoDia && (
        <label className="text-sm font-medium">
          A las
          <input required type="time" step={300} className={cn(CAMPO, "mt-1")} value={nueva.horaFin} onChange={(e) => cambiar({ ...nueva, horaFin: e.target.value })} />
        </label>
      )}
      <label className="text-sm font-medium sm:col-span-2">
        Motivo (solo lo ves tú)
        <input maxLength={120} placeholder="Comida, congreso, vacaciones…" className={cn(CAMPO, "mt-1")} value={nueva.motivo} onChange={(e) => cambiar({ ...nueva, motivo: e.target.value })} />
      </label>
      <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
        <Boton type="submit" disabled={guardando}>
          <Ban className="size-4" aria-hidden /> {guardando ? "Bloqueando…" : "Bloquear horario"}
        </Boton>
        <span className="text-xs text-muted-foreground">No cancela citas que ya tengas en ese horario; solo evita que te soliciten nuevas.</span>
      </div>
      {error && <p className="text-sm text-risk sm:col-span-2 lg:col-span-4">{error}</p>}
    </form>
  );
}

/** El WhatsApp donde el especialista recibe las solicitudes de cita. */
function WhatsappMedico({ actual, plegado }: { actual?: string; plegado?: boolean }) {
  const [valor, setValor] = useState(actual ?? "");
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const formulario = (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setEstado(null);
        const limpio = valor.replace(/\D/g, "");
        if (limpio && limpio.length !== 10) return setEstado({ ok: false, texto: "Escribe tu número a 10 dígitos." });
        setGuardando(true);
        try {
          await guardarWhatsappMedico(limpio);
          setEstado({ ok: true, texto: limpio ? "Listo: aquí te llegarán las solicitudes de cita." : "Número quitado." });
        } catch (err) {
          setEstado({ ok: false, texto: mensajeCita(err) });
        } finally {
          setGuardando(false);
        }
      }}
    >
      <label className="min-w-56 text-sm font-medium">
        Tu WhatsApp
        <input inputMode="tel" maxLength={14} value={valor} onChange={(e) => setValor(e.target.value)} placeholder="33 1234 5678" className={cn(CAMPO, "mt-1")} />
      </label>
      <Boton type="submit" disabled={guardando}>
        {guardando ? "Guardando…" : "Guardar"}
      </Boton>
      {estado && <p className={cn("w-full text-sm", estado.ok ? "text-ok" : "text-risk")}>{estado.texto}</p>}
    </form>
  );
  if (plegado)
    return (
      <details className="group mt-4 rounded-2xl border bg-card">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">
          <span>
            <span className="block font-semibold">Avisos por WhatsApp</span>
            <span className="block text-sm text-muted-foreground">Las solicitudes de cita te llegan al {actual}.</span>
          </span>
          <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
        </summary>
        <div className="border-t p-5">{formulario}</div>
      </details>
    );
  return (
    <Card className="mb-6 border-2 border-[#25D366]/40">
      <p className="flex items-center gap-2 font-semibold">
        <MessageCircle className="size-5 text-[#1da851]" aria-hidden /> Recibe las solicitudes de cita en tu WhatsApp
      </p>
      <p className="mb-4 mt-1 text-sm text-muted-foreground">Cuando un paciente elija un horario te avisaremos ahí, con un enlace para aceptarla o rechazarla.</p>
      {formulario}
    </Card>
  );
}
