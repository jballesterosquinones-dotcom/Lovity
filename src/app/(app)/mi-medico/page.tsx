"use client";

import { PlanAlimentacionPaciente } from "@/components/plan-alimentacion";
import { NOMBRE_AREA, NOMBRE_TIPO } from "@/data/nutricion-clinica";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CalendarPlus, Check, ChevronDown, ClipboardList, KeyRound, ShieldCheck, Stethoscope, Syringe, UserPlus } from "lucide-react";
import { FICHAS } from "@/data/fichas-peptidos";
import { FichaAplicacionBloque } from "@/components/ficha-aplicacion";
import Link from "next/link";
import { Chat } from "@/components/chat";
import { Badge, Boton, BotonLink, Card, Cargando, Confirmar, PageHeader, SeccionTitulo } from "@/components/kit";
import { TarjetaHistoriaPaciente } from "@/components/historia-tarjetas";
import { hoyISO } from "@/lib/calculos";
import {
  desvincularMedico,
  directorioEspecialistas,
  mensajeVinculo,
  misIndicaciones,
  misMedicos,
  misNotasCompartidas,
  textoFrecuencia,
  vincularEspecialista,
  vincularMedico,
  type EspecialistaDirectorio,
  type Indicacion,
  type MedicoVinculado,
  type Nota,
} from "@/lib/clinica";
import { nuevoId, type Tratamiento } from "@/lib/registro";
import { useNube } from "@/lib/nube";
import { guardarTratamiento, leerDatos, useDatos } from "@/lib/store";

export default function MiMedicoPage() {
  return (
    <Suspense fallback={<Cargando />}>
      <Contenido />
    </Suspense>
  );
}

const fechaCorta = (iso: string) => new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

function Contenido() {
  const params = useSearchParams();
  const nube = useNube();
  const [chatCon, setChatCon] = useState<string | null>(null);
  const [medicos, setMedicos] = useState<MedicoVinculado[] | null>(null);
  const [indicaciones, setIndicaciones] = useState<Indicacion[]>([]);
  const [notas, setNotas] = useState<Nota[]>([]);
  const [directorio, setDirectorio] = useState<EspecialistaDirectorio[]>([]);
  const [recien, setRecien] = useState<string | null>(null);

  const cargar = useCallback(
    () =>
      Promise.all([misMedicos(), misIndicaciones(), misNotasCompartidas(), directorioEspecialistas().catch(() => [])]).then(([m, i, n, d]) => {
        setMedicos(m);
        setIndicaciones(i);
        setNotas(n);
        setDirectorio(d);
      }),
    [],
  );

  useEffect(() => {
    let vigente = true;
    void Promise.all([misMedicos(), misIndicaciones(), misNotasCompartidas(), directorioEspecialistas().catch(() => [])]).then(([m, i, n, d]) => {
      if (!vigente) return;
      setMedicos(m);
      setIndicaciones(i);
      setNotas(n);
      setDirectorio(d);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!medicos) return <Cargando />;
  const nombreDe = (id: string) => medicos.find((m) => m.medico_id === id)?.nombre ?? "Tu especialista";
  const disponibles = directorio.filter((d) => !d.vinculado);
  const activas = indicaciones.filter((i) => i.estado === "activa");

  return (
    <>
      <PageHeader
        eyebrow="Equipo de salud Lovity"
        title="Mi especialista"
        description="Elige a tu especialista de Lovity para que vea tu información, te dé seguimiento y puedas agendar tus citas con él. Tú decides quién tiene acceso y lo puedes retirar cuando quieras."
      />

      <TarjetaHistoriaPaciente className="mb-8" />

      {recien && (
        <Card className="mb-8 border-2 border-ok/40 bg-ok-soft/40">
          <p className="flex items-center gap-2 font-semibold text-ok">
            <Check className="size-5" aria-hidden /> Listo: {recien} ya puede ver tu información y darte seguimiento.
          </p>
          <p className="mt-1 text-sm text-muted-foreground">Le avisamos que te vinculaste. El siguiente paso es agendar tu primera cita.</p>
          <BotonLink href="/consultas" className="mt-4">
            <CalendarPlus className="size-4" aria-hidden /> Agendar mi primera cita
          </BotonLink>
        </Card>
      )}

      <section>
        <SeccionTitulo cuenta={medicos.length}>Mis especialistas</SeccionTitulo>
        {medicos.length ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {medicos.map((m) => (
              <Card key={m.medico_id} className="flex items-start gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Stethoscope className="size-5" aria-hidden />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold">{m.nombre}</p>
                  <p className="text-sm text-muted-foreground">
                    {m.especialidad} · Céd. {m.cedula}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">Con acceso desde {fechaCorta(m.desde)}</p>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold">
                    <button type="button" className="text-primary" onClick={() => setChatCon(chatCon === m.medico_id ? null : m.medico_id)}>
                      {chatCon === m.medico_id ? "Cerrar mensajes" : "Mensajes"}
                    </button>
                    <Link href="/consultas" className="inline-flex items-center gap-1.5 text-primary">
                      <CalendarPlus className="size-4" aria-hidden /> Agendar cita
                    </Link>
                  <Confirmar
                    trigger={<button className="text-risk">Dejar de compartir</button>}
                    titulo={`¿Retirar el acceso a ${m.nombre}?`}
                    descripcion="Dejará de ver tu expediente de inmediato y ya no podrás agendar con él. Podrás volver a vincularte cuando quieras."
                    accion="Retirar acceso"
                    onConfirmar={() => void desvincularMedico(m.medico_id).then(cargar)}
                  />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="text-sm text-muted-foreground">Aún no te has vinculado con ningún especialista. Elige uno abajo para empezar tu tratamiento.</Card>
        )}
      </section>

      {disponibles.length > 0 && (
        <section className="mt-10">
          <SeccionTitulo cuenta={disponibles.length}>{medicos.length ? "Agrega a otro especialista" : "Elige a tu especialista"}</SeccionTitulo>
          <div className="grid gap-3 sm:grid-cols-2">
            {disponibles.map((d) => (
              <TarjetaDirectorio
                key={d.user_id}
                d={d}
                alVincular={async () => {
                  const m = await vincularEspecialista(d.user_id);
                  setRecien(m.nombre);
                  await cargar();
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            ))}
          </div>
        </section>
      )}

      <Vincular codigoInicial={params.get("codigo") ?? ""} alVincular={cargar} />

      {chatCon && nube.usuario && (
        <section className="mt-6">
          <SeccionTitulo>Mensajes con {nombreDe(chatCon)}</SeccionTitulo>
          <Chat medicoId={chatCon} pacienteId={nube.usuario.uid} yo={nube.usuario.uid} otro={nombreDe(chatCon)} />
        </section>
      )}

      <section className="mt-10">
        <PlanAlimentacionPaciente nombreDe={nombreDe} />
        <SeccionTitulo cuenta={activas.length}>Tratamientos e indicaciones</SeccionTitulo>
        {indicaciones.length ? (
          <div className="space-y-3">
            {indicaciones.map((i) => (
              <IndicacionCard key={i.id} i={i} medico={nombreDe(i.medico_id)} />
            ))}
          </div>
        ) : (
          <Card className="text-sm text-muted-foreground">Cuando tu especialista te indique un tratamiento, aparecerá aquí.</Card>
        )}
      </section>

      {notas.length > 0 && (
        <section className="mt-10">
          <SeccionTitulo cuenta={notas.length}>Notas de tu médico</SeccionTitulo>
          <div className="space-y-3">
            {notas.map((n) => (
              <Card key={n.id} className="p-5">
                <p className="text-xs text-muted-foreground">
                  {nombreDe(n.medico_id)} · {new Date(n.creado).toLocaleDateString("es-MX", { dateStyle: "medium" })}
                </p>
                <p className="mt-2 whitespace-pre-wrap text-sm">{n.texto}</p>
              </Card>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

function Vincular({ codigoInicial, alVincular }: { codigoInicial: string; alVincular: () => Promise<void> }) {
  const [codigo, setCodigo] = useState(codigoInicial.toUpperCase());
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  return (
    <details open={Boolean(codigoInicial)} className={`group mt-6 rounded-2xl border bg-card ${codigoInicial ? "border-primary/40" : ""}`}>
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5">
        <span className="flex items-center gap-3">
          <KeyRound className="size-5 shrink-0 text-primary" aria-hidden />
          <span className="font-semibold">{codigoInicial ? "Tu especialista te invitó a compartir tu expediente" : "¿Tu especialista te dio un código?"}</span>
        </span>
        <ChevronDown className="size-5 shrink-0 text-muted-foreground transition-transform group-open:rotate-180" aria-hidden />
      </summary>
      <div className="flex items-start gap-3 border-t p-5">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="flex-1">
          <p className="mt-1 text-sm text-muted-foreground">
            Al autorizar, tu médico podrá ver tu perfil, tus estudios, tus tratamientos y tu registro diario para darte seguimiento. No podrá
            modificar tus datos, y puedes retirar el acceso cuando quieras.
          </p>
          <form
            className="mt-4 flex flex-wrap gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              setExito(null);
              setCargando(true);
              try {
                const m = await vincularMedico(codigo);
                setExito(`Listo: ${m.nombre} (${m.especialidad}) ya puede darte seguimiento.`);
                setCodigo("");
                await alVincular();
              } catch (err) {
                setError(mensajeVinculo(err));
              } finally {
                setCargando(false);
              }
            }}
          >
            <input
              required
              minLength={4}
              maxLength={12}
              placeholder="Código del médico"
              aria-label="Código del médico"
              className="h-10 w-56 rounded-xl border border-input bg-card px-3.5 font-mono text-base tracking-[0.2em] uppercase outline-none placeholder:font-sans placeholder:tracking-normal placeholder:normal-case focus:border-primary focus:ring-2 focus:ring-primary/20"
              value={codigo}
              onChange={(e) => setCodigo(e.target.value.toUpperCase())}
            />
            <Boton type="submit" disabled={cargando}>
              {cargando ? "Un momento…" : "Autorizar a mi médico"}
            </Boton>
          </form>
          {error && <p className="mt-3 text-sm text-risk">{error}</p>}
          {exito && <p className="mt-3 text-sm text-ok">{exito}</p>}
        </div>
      </div>
    </details>
  );
}

/** Especialista del directorio de Lovity: el paciente se vincula con un clic (con su autorización explícita). */
function TarjetaDirectorio({ d, alVincular }: { d: EspecialistaDirectorio; alVincular: () => Promise<void> }) {
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const primerNombre = d.nombre.split(" ")[0];
  return (
    <Card className="flex items-start gap-4">
      <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft font-semibold text-primary">
        {d.nombre
          .split(" ")
          .slice(0, 2)
          .map((p) => p[0])
          .join("")}
      </span>
      <div className="min-w-0 flex-1">
        <p className="font-semibold">{d.nombre}</p>
        <p className="text-sm text-muted-foreground">{d.especialidad}</p>
        <div className="mt-2 flex flex-wrap gap-2">
          <Badge tone="neutral">{NOMBRE_AREA[d.area] ?? d.area}</Badge>
          <Badge tone={d.con_horario ? "ok" : "neutral"}>{d.con_horario ? "Agenda abierta" : "Agenda por confirmar"}</Badge>
        </div>
        <Confirmar
          trigger={
            <Boton className="mt-4" disabled={cargando}>
              <UserPlus className="size-4" aria-hidden /> {cargando ? "Vinculando…" : `Atenderme con ${primerNombre}`}
            </Boton>
          }
          titulo={`¿Autorizas a ${d.nombre} a ver tu información?`}
          descripcion={`Podrá ver tu perfil, tus estudios, tu composición corporal, tu historia clínica, tu registro diario y tu evolución para tratarte. También podrá dejarte planes, indicaciones y capturas de consulta, y podrás agendar citas con ${primerNombre}. Puedes retirar el acceso cuando quieras.`}
          accion="Sí, autorizo"
          onConfirmar={() => {
            setError(null);
            setCargando(true);
            void alVincular()
              .catch((e) => setError(mensajeVinculo(e)))
              .finally(() => setCargando(false));
          }}
        />
        {error && <p className="mt-2 text-sm text-risk">{error}</p>}
      </div>
    </Card>
  );
}

/** Indicación del médico; el paciente la agrega a su seguimiento y recibe los ajustes de dosis con un clic. */
function IndicacionCard({ i, medico }: { i: Indicacion; medico: string }) {
  const datos = useDatos();
  // Péptido del listado de Lovity: el paciente recibe su protocolo de aplicación.
  const ficha = i.tipo === "peptido" ? FICHAS[i.ref] : undefined;
  const [verProtocolo, setVerProtocolo] = useState(false);
  const enSeguimiento = datos?.registro?.tratamientos.find((t) => t.indicacionId === i.id);
  const dosisActual = enSeguimiento?.dosis.at(-1)?.cantidad;
  const ajustada = enSeguimiento && dosisActual !== i.dosis;

  // Solo péptidos y suplementos se registran en «Mi progreso» (dosis y aplicaciones).
  const seguible = i.tipo === "peptido" || i.tipo === "suplemento";
  const agregar = () => {
    if (i.tipo !== "peptido" && i.tipo !== "suplemento") return;
    const hoy = hoyISO();
    const t: Tratamiento = {
      id: nuevoId(),
      tipo: i.tipo,
      ref: i.ref,
      nombre: i.nombre,
      estado: i.inicio > hoy ? "planeado" : "activo",
      inicio: i.inicio,
      fin: i.fin ?? undefined,
      frecuencia: i.frecuencia,
      cadaDias: i.cada_dias ?? undefined,
      indicadoPorMedico: true,
      indicacionId: i.id,
      dosis: [{ desde: i.inicio, cantidad: i.dosis }],
      aplicaciones: [],
      efectos: [],
      pesoInicio: leerDatos().perfil?.pesoKg,
      creado: new Date().toISOString(),
    };
    guardarTratamiento(t);
  };

  const actualizarDosis = () => {
    if (!enSeguimiento) return;
    guardarTratamiento({ ...enSeguimiento, dosis: [...enSeguimiento.dosis, { desde: hoyISO(), cantidad: i.dosis }] });
  };

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">{i.nombre}</p>
        <span className="flex gap-2">
          <Badge tone="neutral">{NOMBRE_TIPO[i.tipo] ?? i.tipo}</Badge>
          <Badge tone={i.estado === "activa" ? "primary" : "neutral"}>{i.estado}</Badge>
        </span>
      </div>
      <p className="mt-1 text-sm">
        {i.dosis ? `${i.dosis} · ` : ""}
        {textoFrecuencia(i)} · desde {fechaCorta(i.inicio)}
        {i.fin ? ` hasta ${fechaCorta(i.fin)}` : ""}
      </p>
      <p className="mt-1 text-xs text-muted-foreground">Indicado por {medico}</p>
      {ficha && (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-primary-soft px-4 py-3 text-sm">
          <Syringe className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="flex-1">
            <b>Tu especialista te indicó:</b> {i.dosis || "dosis según protocolo"} · {textoFrecuencia(i).toLowerCase()}
          </span>
        </div>
      )}
      {i.instrucciones && (
        <p className="mt-3 rounded-xl bg-muted px-4 py-3 text-sm">
          {ficha && <b className="block text-xs text-muted-foreground">Indicaciones de tu especialista</b>}
          {i.instrucciones}
        </p>
      )}
      {ficha && (
        <div className="mt-3 rounded-xl border">
          <button type="button" aria-expanded={verProtocolo} onClick={() => setVerProtocolo(!verProtocolo)} className="flex w-full items-center gap-2 px-4 py-3 text-left text-sm font-semibold">
            <ClipboardList className="size-4 text-primary" aria-hidden />
            <span className="flex-1">{verProtocolo ? "Ocultar protocolo de aplicación" : "Ver protocolo de aplicación"}</span>
            <span className="hidden text-xs font-normal text-muted-foreground sm:inline">Reconstitución, jeringa, ciclo y señales de alerta</span>
            <ChevronDown className={`size-4 text-muted-foreground transition-transform ${verProtocolo ? "rotate-180" : ""}`} aria-hidden />
          </button>
          {verProtocolo && (
            <div className="border-t p-4 text-sm">
              <FichaAplicacionBloque f={ficha} />
            </div>
          )}
        </div>
      )}
      {i.estado === "activa" && datos && seguible && (
        <div className="mt-4">
          {!enSeguimiento ? (
            <Boton onClick={agregar}>Agregar a mi seguimiento</Boton>
          ) : ajustada ? (
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-warn">
                Tu médico ajustó la dosis de {dosisActual} a {i.dosis}.
              </p>
              <Boton onClick={actualizarDosis}>Actualizar mi dosis</Boton>
            </div>
          ) : (
            <p className="flex items-center gap-2 text-sm text-ok">
              <Check className="size-4" aria-hidden /> En tu seguimiento (Mi progreso)
            </p>
          )}
        </div>
      )}
    </Card>
  );
}
