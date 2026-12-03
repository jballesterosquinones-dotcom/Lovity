"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight, List, MapPin, Plus, Trash2, Video, X } from "lucide-react";
import { TarjetaCita } from "@/components/tarjeta-cita";
import { Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { agendarCitaMedico, citasEntre, DIAS, diaMx, disponibilidadDe, guardarDisponibilidad, horaMx, isoMx, mensajeCita, ZONA, type Bloque, type Cita, type Modalidad } from "@/lib/agenda";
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
type Nueva = { pacienteId: string; fecha: string; hora: string; duracion: number; modalidad: Modalidad; motivo: string };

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

  const nombres = useMemo(() => Object.fromEntries(pacientes.map((p) => [p.id, p.nombre])), [pacientes]);

  const cargar = useCallback(async () => {
    const desde = new Date(`${lunes}T00:00:00-06:00`);
    const hasta = new Date(`${sumarDias(lunes, 7)}T00:00:00-06:00`);
    const c = await citasEntre(desde, hasta);
    setCitas(c.filter((x) => x.medico_id === medico?.user_id && x.estado !== "cancelada"));
  }, [lunes, medico?.user_id]);

  useEffect(() => {
    if (!medico) return;
    let vigente = true;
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
    void citasEntre(desde, hasta).then((c) => {
      if (vigente) setCitas(c.filter((x) => x.medico_id === medico.user_id && x.estado !== "cancelada"));
    });
    return () => {
      vigente = false;
    };
  }, [medico, lunes]);

  if (!medico || !citas) return <Cargando />;

  const dias = Array.from({ length: 7 }, (_, i) => sumarDias(lunes, i));
  const delDia = (fecha: string) => citas.filter((c) => diaMx(new Date(c.inicio)) === fecha).sort((a, b) => a.inicio.localeCompare(b.inicio));
  const vigentes = citas.filter((c) => c.estado === "agendada");
  const deHoy = citas.filter((c) => diaMx(new Date(c.inicio)) === hoy && c.estado === "agendada");
  const presenciales = vigentes.filter((c) => c.modalidad === "presencial").length;
  const abrirNueva = (fecha = hoy >= lunes && hoy < sumarDias(lunes, 7) ? hoy : lunes, hora = "09:00") => {
    setSeleccion(null);
    setAviso(null);
    setNueva({ pacienteId: "", fecha, hora, duracion: 30, modalidad: "telemedicina", motivo: "" });
  };

  // Rango de horas visible: 7 a 21 h, ampliado si hay citas fuera.
  const minutosCitas = citas.flatMap((c) => [minutosMx(c.inicio), minutosMx(c.fin)]);
  const horaIni = Math.min(7, ...minutosCitas.map((m) => Math.floor(m / 60)));
  const horaFin = Math.max(21, ...minutosCitas.map((m) => Math.ceil(m / 60)));
  const horas = Array.from({ length: horaFin - horaIni }, (_, i) => horaIni + i);

  return (
    <>
      <PageHeader eyebrow="Portal de especialistas" title="Agenda" description="Tus citas presenciales y por telemedicina. Agenda con tus pacientes en segundos (hora del centro de México).">
        <Boton onClick={() => abrirNueva()}>
          <Plus className="size-4" aria-hidden /> Nueva cita
        </Boton>
      </PageHeader>

      {/* Resumen */}
      <div className="grid gap-3 sm:grid-cols-3">
        <Resumen etiqueta="Hoy" valor={`${deHoy.length} ${deHoy.length === 1 ? "cita" : "citas"}`} detalle={deHoy[0] ? `Siguiente: ${horaMx(deHoy.find((c) => Date.parse(c.fin) > ahora)?.inicio ?? deHoy[0].inicio)}` : "Día libre"} />
        <Resumen etiqueta="Esta semana" valor={`${vigentes.length} ${vigentes.length === 1 ? "cita" : "citas"}`} detalle={`${vigentes.length - presenciales} telemedicina · ${presenciales} presenciales`} />
        <Resumen etiqueta="Pacientes vinculados" valor={String(pacientes.length)} detalle={<Link href="/medico/invitar" className="font-semibold text-primary hover:underline">Dar de alta paciente</Link>} />
      </div>

      {/* Nueva cita */}
      {nueva && (
        <Card className="mt-6 border-2 border-primary/30">
          <div className="flex items-center justify-between">
            <p className="font-heading text-xl font-medium">Nueva cita</p>
            <button type="button" aria-label="Cerrar" onClick={() => setNueva(null)} className="text-muted-foreground hover:text-foreground">
              <X className="size-5" aria-hidden />
            </button>
          </div>
          {pacientes.length === 0 ? (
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
      {aviso && <p className={cn("mt-4 rounded-xl px-4 py-3 text-sm", aviso.startsWith("Cita agendada") ? "bg-ok-soft text-ok" : "bg-warn-soft text-warn")}>{aviso}</p>}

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
        {vista === "semana" && <span>Toca un espacio libre para agendar ahí.</span>}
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
                  {horas.map((h) => (
                    <button
                      key={h}
                      type="button"
                      aria-label={`Agendar el ${etiquetaDia(d, { weekday: "long", day: "numeric" })} a las ${h}:00`}
                      disabled={d < hoy}
                      onClick={() => abrirNueva(d, `${String(h).padStart(2, "0")}:00`)}
                      className="block w-full border-b border-border/60 transition hover:bg-primary-soft/40 disabled:hover:bg-transparent"
                      style={{ height: HORA_PX }}
                    />
                  ))}
                  {delDia(d).map((c) => {
                    const ini = minutosMx(c.inicio);
                    const dur = Math.max(20, (Date.parse(c.fin) - Date.parse(c.inicio)) / 60_000);
                    const presencial = c.modalidad === "presencial";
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
                          presencial ? "bg-primary text-primary-foreground" : "bg-gold text-espresso",
                          c.estado === "completada" && "opacity-60",
                          seleccion?.id === c.id && "ring-2 ring-espresso ring-offset-1",
                        )}
                        style={{ top: ((ini - horaIni * 60) / 60) * HORA_PX + 1, height: (dur / 60) * HORA_PX - 2 }}
                      >
                        {dur < 45 ? (
                          <span className="flex items-center gap-1 truncate">
                            {presencial ? <MapPin className="size-3 shrink-0" aria-hidden /> : <Video className="size-3 shrink-0" aria-hidden />}
                            <b className="shrink-0">{horaMx(c.inicio)}</b>
                            <span className="truncate">{nombres[c.paciente_id] ?? "Paciente"}</span>
                          </span>
                        ) : (
                          <>
                            <span className="flex items-center gap-1 font-semibold">
                              {presencial ? <MapPin className="size-3 shrink-0" aria-hidden /> : <Video className="size-3 shrink-0" aria-hidden />}
                              {horaMx(c.inicio)}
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
            return (
              <section key={d}>
                <p className={cn("mb-2 text-sm font-semibold first-letter:uppercase", d === hoy && "text-primary")}>
                  {etiquetaDia(d, { weekday: "long", day: "numeric", month: "long" })}
                  {d === hoy ? " · Hoy" : ""}
                </p>
                {lista.length ? (
                  <div className="space-y-3">
                    {lista.map((c) => (
                      <TarjetaCita key={c.id} cita={c} con={nombres[c.paciente_id] ?? "Paciente"} esMedico alCambiar={() => void cargar()} />
                    ))}
                  </div>
                ) : (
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
          />
        </div>
      )}

      <HorariosReserva medicoId={medico.user_id} />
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
function HorariosReserva({ medicoId }: { medicoId: string }) {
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
          <span className="block font-semibold">Horarios para que tus pacientes reserven</span>
          <span className="block text-sm text-muted-foreground">Tus pacientes vinculados pueden reservar videoconsulta por su cuenta en estos espacios.</span>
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
                setEstado({ tipo: "ok", texto: "Horarios guardados. Tus pacientes ya pueden reservar." });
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
