"use client";

import { PlanAlimentacionPaciente } from "@/components/plan-alimentacion";
import { NOMBRE_TIPO } from "@/data/nutricion-clinica";
import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Check, ShieldCheck, Stethoscope } from "lucide-react";
import Link from "next/link";
import { Chat } from "@/components/chat";
import { Badge, Boton, Card, Cargando, Confirmar, PageHeader, SeccionTitulo } from "@/components/kit";
import { TarjetaHistoriaPaciente } from "@/components/historia-tarjetas";
import { hoyISO } from "@/lib/calculos";
import {
  desvincularMedico,
  mensajeVinculo,
  misIndicaciones,
  misMedicos,
  misNotasCompartidas,
  textoFrecuencia,
  vincularMedico,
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

  const cargar = useCallback(
    () =>
      Promise.all([misMedicos(), misIndicaciones(), misNotasCompartidas()]).then(([m, i, n]) => {
        setMedicos(m);
        setIndicaciones(i);
        setNotas(n);
      }),
    [],
  );

  useEffect(() => {
    let vigente = true;
    void Promise.all([misMedicos(), misIndicaciones(), misNotasCompartidas()]).then(([m, i, n]) => {
      if (!vigente) return;
      setMedicos(m);
      setIndicaciones(i);
      setNotas(n);
    });
    return () => {
      vigente = false;
    };
  }, []);

  if (!medicos) return <Cargando />;
  const nombreDe = (id: string) => medicos.find((m) => m.medico_id === id)?.nombre ?? "Tu médico";
  const activas = indicaciones.filter((i) => i.estado === "activa");

  return (
    <>
      <PageHeader
        eyebrow="Red EleviaMD"
        title="Mi médico"
        description="Autoriza a tu médico para que dé seguimiento a tu tratamiento. Verá tu expediente (perfil, estudios y registro) mientras tú lo permitas."
      />

      <TarjetaHistoriaPaciente className="mb-8" />
      <Vincular codigoInicial={params.get("codigo") ?? ""} alVincular={cargar} />

      <section className="mt-10">
        <SeccionTitulo cuenta={medicos.length}>Médicos con acceso a tu expediente</SeccionTitulo>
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
                    <Link href="/consultas" className="text-primary">
                      Agendar consulta
                    </Link>
                  <Confirmar
                    trigger={<button className="text-risk">Dejar de compartir</button>}
                    titulo={`¿Retirar el acceso a ${m.nombre}?`}
                    descripcion="Dejará de ver tu expediente de inmediato. Podrás volver a autorizarlo con su código."
                    accion="Retirar acceso"
                    onConfirmar={() => void desvincularMedico(m.medico_id).then(cargar)}
                  />
                  </div>
                </div>
              </Card>
            ))}
          </div>
        ) : (
          <Card className="text-sm text-muted-foreground">Aún no has autorizado a ningún médico.</Card>
        )}
      </section>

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
    <Card className={codigoInicial ? "border-primary/40" : undefined}>
      <div className="flex items-start gap-3">
        <ShieldCheck className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
        <div className="flex-1">
          <p className="font-semibold">{codigoInicial ? "Tu médico te invitó a compartir tu expediente" : "Vincular a mi médico"}</p>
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
    </Card>
  );
}

/** Indicación del médico; el paciente la agrega a su seguimiento y recibe los ajustes de dosis con un clic. */
function IndicacionCard({ i, medico }: { i: Indicacion; medico: string }) {
  const datos = useDatos();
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
      {i.instrucciones && <p className="mt-3 rounded-xl bg-muted px-4 py-3 text-sm">{i.instrucciones}</p>}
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
