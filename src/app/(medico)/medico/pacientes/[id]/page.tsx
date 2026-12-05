"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, Eye, EyeOff, Pause, Play, Plus, Square, Syringe, Trash2 } from "lucide-react";
import { Chat } from "@/components/chat";
import { ControlGlucemicoMedico } from "@/components/diabetes-medico";
import { ResumenHistoriaMedico } from "@/components/historia-tarjetas";
import { ComposicionMedico } from "@/components/composicion-medico";
import { EvolucionPaciente } from "@/components/evolucion";
import { AsistenteClinico, PlanAlimentacionMedico } from "@/components/practica-clinica";
import { NOMBRE_TIPO, TIPOS_INDICACION, tiposPermitidos, type Area, type Dieta, type NuevaDieta, type TipoIndicacion } from "@/data/nutricion-clinica";
import { Badge, Boton, Card, Cargando, Confirmar, EstadoBadge, PageHeader, SeccionTitulo } from "@/components/kit";
import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { CONDICIONES, MEDICAMENTOS } from "@/data/cuestionario";
import { PEPTIDOS } from "@/data/peptidos";
import { dosisSugerida, FICHAS, frecuenciaSugerida } from "@/data/fichas-peptidos";
import { FichaAplicacionBloque } from "@/components/ficha-aplicacion";
import { calcularAlertas, ultimaActividad, type Severidad } from "@/lib/alertas";
import { edadEnAnios, estadoImc, evaluarBiomarcador, formatoNumero, hoyISO, imc, phenoAge, valoresActuales } from "@/lib/calculos";
import {
  actualizarIndicacion,
  borrarNota,
  crearIndicacion,
  crearNota,
  dietaActivaDe,
  expedientesDe,
  indicacionesDe,
  misPacientes,
  notasDe,
  textoFrecuencia,
  useRol,
  ETIQUETA_FRECUENCIA,
  type Indicacion,
  type NuevaIndicacion,
  type Nota,
  type PacienteVinculado,
} from "@/lib/clinica";
import { SUPLEMENTOS } from "@/lib/motor";
import { cumplimientoAplicaciones, diasEntre, proximaAplicacion, resumenSemanal, type Frecuencia } from "@/lib/registro";
import type { Datos } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const TONO: Record<Severidad, "risk" | "warn" | "neutral"> = { risk: "risk", warn: "warn", info: "neutral" };
const fechaCorta = (iso: string) => new Date(iso.length === 10 ? iso + "T12:00:00" : iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

export default function ExpedientePacientePage() {
  const { id } = useParams<{ id: string }>();
  const { medico } = useRol();
  const [paciente, setPaciente] = useState<PacienteVinculado | null | undefined>(undefined);
  const [datos, setDatos] = useState<(Datos & { actualizado: string }) | null>(null);
  const [notas, setNotas] = useState<Nota[]>([]);
  const [indicaciones, setIndicaciones] = useState<Indicacion[]>([]);
  const [dieta, setDieta] = useState<Dieta | null>(null);
  const [borrador, setBorrador] = useState<NuevaDieta | null>(null);
  const [prefill, setPrefill] = useState<Partial<NuevaIndicacion> | null>(null);
  // Atajo "Recetar péptido": abre el formulario con el tipo Péptido y lleva la pantalla hasta él.
  const recetarPeptido = () => {
    setPrefill({ tipo: "peptido", nombre: "", ref: "", dosis: "", frecuencia: "semanal" });
    setTimeout(() => document.getElementById("tratamientos")?.scrollIntoView({ behavior: "smooth", block: "start" }), 50);
  };

  const recargarClinica = useCallback(async () => {
    const [n, i, d] = await Promise.all([notasDe(id), indicacionesDe(id), dietaActivaDe(id).catch(() => null)]);
    setNotas(n);
    setIndicaciones(i.filter((x) => x.medico_id === medico?.user_id));
    setDieta(d);
  }, [id, medico?.user_id]);

  useEffect(() => {
    void (async () => {
      const lista = await misPacientes();
      const p = lista.find((x) => x.paciente_id === id) ?? null;
      setPaciente(p);
      if (!p) return;
      setDatos((await expedientesDe([id]))[id] ?? null);
      await recargarClinica();
    })();
  }, [id, recargarClinica]);

  if (paciente === undefined) return <Cargando />;
  if (paciente === null)
    return (
      <Card className="text-center">
        <p className="font-heading text-2xl font-medium">Este paciente no está vinculado contigo</p>
        <p className="mt-2 text-sm text-muted-foreground">Es posible que haya retirado su autorización.</p>
        <Link href="/medico" className="mt-6 inline-block text-sm font-semibold text-primary">
          Volver a tus pacientes
        </Link>
      </Card>
    );

  const perfil = datos?.perfil ?? null;

  return (
    <>
      <Link href="/medico" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Tus pacientes
      </Link>
      <PageHeader
        eyebrow={`Paciente desde ${fechaCorta(paciente.desde)}`}
        title={perfil?.nombre || paciente.correo}
        description={
          perfil
            ? `${edadEnAnios(perfil.fechaNacimiento)} años · ${perfil.sexo === "F" ? "Mujer" : "Hombre"} · ${perfil.estaturaCm} cm · ${paciente.correo}`
            : `${paciente.correo} · aún no completa su perfil`
        }
      />
      {medico && tiposPermitidos(medico.area).includes("peptido") && (
        <button
          type="button"
          onClick={recetarPeptido}
          className="group mb-6 flex w-full items-center gap-4 rounded-2xl bg-primary p-5 text-left text-primary-foreground shadow-elevated transition hover:bg-primary/95"
        >
          <span className="grid size-12 shrink-0 place-items-center rounded-xl bg-gold text-espresso">
            <Syringe className="size-6" aria-hidden />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block font-heading text-xl font-medium">Recetar péptido</span>
            <span className="block text-sm text-primary-foreground/80">Elige del listado de Lovity; tu paciente recibe la dosis que indiques y el protocolo de aplicación completo.</span>
          </span>
          <span className="hidden items-center gap-1 rounded-xl bg-white/15 px-4 py-2 text-sm font-semibold sm:inline-flex">
            Nuevo tratamiento <ChevronRight className="size-4 transition group-hover:translate-x-0.5" aria-hidden />
          </span>
        </button>
      )}
      <ResumenHistoriaMedico pacienteId={id} />
      <div className="mt-10" />
      {datos ? <Clinico datos={datos} /> : <Card className="text-sm text-muted-foreground">El paciente aún no tiene datos guardados en su expediente.</Card>}
      {medico && <ControlGlucemicoMedico pacienteId={id} medicoId={medico.user_id} />}
      {medico && <ComposicionMedico pacienteId={id} datos={datos} />}
      {medico && (
        <section className="mt-10">
          <h2 className="mb-6 font-heading text-2xl font-medium">Evolución y seguimiento</h2>
          <EvolucionPaciente pacienteId={id} datos={datos} esMedico yo={medico.user_id} />
        </section>
      )}
      {medico && (
        <div className="mt-10 space-y-10">
          <AsistenteClinico
            pacienteId={id}
            datos={datos}
            area={medico.area}
            alUsarDieta={(d) => {
              setBorrador({ ...d });
              document.getElementById("plan-alimentacion")?.scrollIntoView({ behavior: "smooth" });
            }}
            alUsarSugerencia={(s) => {
              setPrefill({ tipo: s.tipo, nombre: s.nombre, dosis: s.dosis, instrucciones: [s.frecuencia, s.motivo].filter(Boolean).join(". ") });
              document.getElementById("indicaciones")?.scrollIntoView({ behavior: "smooth" });
            }}
          />
          <div id="plan-alimentacion" className="scroll-mt-24">
            <PlanAlimentacionMedico pacienteId={id} medicoId={medico.user_id} datos={datos} actual={dieta} borrador={borrador} alCambiar={recargarClinica} />
          </div>
        </div>
      )}
      {medico && (
        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <div id="indicaciones" className="scroll-mt-24">
            <Indicaciones pacienteId={id} medicoId={medico.user_id} area={medico.area} lista={indicaciones} alCambiar={recargarClinica} prefill={prefill} alRecetarPeptido={recetarPeptido} />
          </div>
          <Notas pacienteId={id} medicoId={medico.user_id} lista={notas} alCambiar={recargarClinica} />
        </div>
      )}
      {medico && (
        <section className="mt-10">
          <SeccionTitulo>Mensajes</SeccionTitulo>
          <Chat medicoId={medico.user_id} pacienteId={id} yo={medico.user_id} otro={perfil?.nombre?.split(" ")[0] || "tu paciente"} />
        </section>
      )}
    </>
  );
}

// ---------------------------------------------------------------- Datos clínicos (solo lectura)

function Clinico({ datos }: { datos: Datos & { actualizado: string } }) {
  const hoy = hoyISO();
  const perfil = datos.perfil;
  const alertas = useMemo(() => calcularAlertas(datos, hoy), [datos, hoy]);
  const valores = useMemo(() => valoresActuales(datos.mediciones, perfil), [datos.mediciones, perfil]);
  const edadBio = perfil ? phenoAge(valores, perfil) : null;
  const registro = datos.registro;
  const semana = registro ? resumenSemanal(registro, datos.menu, datos.entrenamiento, hoy) : null;
  const pesos = (registro?.medidas ?? []).filter((m) => m.pesoKg);
  const ultima = ultimaActividad(datos);

  const laboratorios = Object.values(valores)
    .map((v) => {
      const b = BIOMARCADOR_POR_CLAVE[v.clave];
      return b && perfil ? { v, b, tramo: evaluarBiomarcador(b, v.valor, perfil.sexo) } : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null)
    .sort((a, b) => ({ risk: 0, warn: 1, ok: 2 })[a.tramo.estado] - ({ risk: 0, warn: 1, ok: 2 })[b.tramo.estado]);

  return (
    <div className="space-y-10">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Dato etiqueta="Peso actual" valor={perfil ? `${formatoNumero(perfil.pesoKg)} kg` : "—"} nota={pesos.length >= 2 ? `${formatoNumero(pesos.at(-1)!.pesoKg! - pesos[0].pesoKg!)} kg desde ${fechaCorta(pesos[0].fecha)}` : undefined} />
        <Dato etiqueta="IMC" valor={perfil ? formatoNumero(imc(perfil)) : "—"} nota={perfil ? estadoImc(imc(perfil)).etiqueta : undefined} />
        <Dato
          etiqueta="Edad biológica"
          valor={edadBio?.ok ? `${formatoNumero(edadBio.edadBiologica, 0)} años` : "—"}
          nota={edadBio?.ok ? `${edadBio.diferencia > 0 ? "+" : ""}${formatoNumero(edadBio.diferencia)} vs. cronológica` : "Faltan estudios"}
        />
        <Dato etiqueta="Último registro" valor={ultima ? (diasEntre(ultima, hoy) === 0 ? "Hoy" : `Hace ${diasEntre(ultima, hoy)} d`) : "Nunca"} nota={`Expediente actualizado ${fechaCorta(datos.actualizado)}`} />
      </div>

      <section>
        <SeccionTitulo cuenta={alertas.length}>Alertas de seguimiento</SeccionTitulo>
        {alertas.length ? (
          <Card className="divide-y p-0">
            {alertas.map((a) => (
              <div key={a.id} className="flex flex-wrap items-center justify-between gap-3 px-6 py-4">
                <div>
                  <p className="font-medium">{a.titulo}</p>
                  <p className="text-sm text-muted-foreground">{a.detalle}</p>
                </div>
                <Badge tone={TONO[a.severidad]}>{a.severidad === "risk" ? "Atención" : a.severidad === "warn" ? "Seguimiento" : "Recordatorio"}</Badge>
              </div>
            ))}
          </Card>
        ) : (
          <Card className="text-sm text-ok">Sin alertas: el paciente va al día.</Card>
        )}
      </section>

      <div className="grid gap-8 lg:grid-cols-2">
        <section className="min-w-0">
          <SeccionTitulo cuenta={laboratorios.length}>Laboratorios (último valor)</SeccionTitulo>
          {laboratorios.length ? (
            <Card className="max-h-[28rem] divide-y overflow-y-auto p-0">
              {laboratorios.map(({ v, b, tramo }) => (
                <div key={v.clave} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div className="min-w-0">
                    <p className="font-medium">{b.nombre}</p>
                    <p className="text-xs text-muted-foreground">{fechaCorta(v.fecha)}{v.calculado ? " · calculado" : ""}</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <span className="tabular-nums">
                      {formatoNumero(v.valor, v.valor < 10 ? 2 : 0)} <span className="text-muted-foreground">{b.unidad}</span>
                    </span>
                    <EstadoBadge estado={tramo.estado}>{tramo.etiqueta}</EstadoBadge>
                  </div>
                </div>
              ))}
            </Card>
          ) : (
            <Card className="text-sm text-muted-foreground">Sin estudios capturados.</Card>
          )}
        </section>

        <section className="space-y-8">
          <div>
            <SeccionTitulo>Tratamientos que registra el paciente</SeccionTitulo>
            {(registro?.tratamientos ?? []).length ? (
              <div className="space-y-3">
                {registro!.tratamientos.map((t) => {
                  const apego = cumplimientoAplicaciones(t, hoy);
                  const proxima = proximaAplicacion(t);
                  const efectos = t.efectos.slice(-3);
                  return (
                    <Card key={t.id} className="p-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="font-semibold">{t.nombre}</p>
                        <Badge tone={t.estado === "activo" ? "primary" : "neutral"}>{mayuscula(t.estado)}</Badge>
                      </div>
                      <p className="mt-1 text-sm text-muted-foreground">
                        Dosis actual: {t.dosis.at(-1)?.cantidad ?? "—"} · {t.frecuencia} · desde {fechaCorta(t.inicio)}
                        {t.indicadoPorMedico ? " · indicado por médico" : ""}
                      </p>
                      <div className="mt-3 grid grid-cols-3 gap-3 text-sm">
                        <p>
                          <span className="block text-xs text-muted-foreground">Apego</span>
                          {apego.porcentaje === null ? "—" : `${apego.porcentaje}%`} <span className="text-xs text-muted-foreground">({apego.hechas}/{apego.esperadas || "—"})</span>
                        </p>
                        <p>
                          <span className="block text-xs text-muted-foreground">Próxima</span>
                          {proxima ? fechaCorta(proxima) : "—"}
                        </p>
                        <p>
                          <span className="block text-xs text-muted-foreground">Efectos</span>
                          {efectos.length ? efectos.map((e) => `${e.lista.join(", ")} (${e.intensidad})`).join("; ") : "Ninguno"}
                        </p>
                      </div>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card className="text-sm text-muted-foreground">No registra tratamientos.</Card>
            )}
          </div>

          {semana && (
            <div>
              <SeccionTitulo>Esta semana</SeccionTitulo>
              <Card className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
                <p>
                  <span className="block text-xs text-muted-foreground">Días registrados</span>
                  {semana.diasRegistrados} / 7
                </p>
                <p>
                  <span className="block text-xs text-muted-foreground">Apego al menú</span>
                  {semana.comidas.cumplimiento === null ? "—" : `${semana.comidas.cumplimiento}%`}
                </p>
                <p>
                  <span className="block text-xs text-muted-foreground">Ejercicio</span>
                  {semana.ejercicio.minutos} min
                </p>
                <p>
                  <span className="block text-xs text-muted-foreground">Sueño promedio</span>
                  {semana.sueno === null ? "—" : `${semana.sueno} h`}
                </p>
              </Card>
            </div>
          )}

          {pesos.length >= 2 && (
            <div>
              <SeccionTitulo>Evolución del peso</SeccionTitulo>
              <Card>
                <GraficaPeso puntos={pesos.map((m) => ({ fecha: m.fecha, valor: m.pesoKg! }))} />
              </Card>
            </div>
          )}
        </section>
      </div>

      {perfil && (perfil.condiciones.length > 0 || perfil.medicamentos.length > 0) && (
        <section>
          <SeccionTitulo>Antecedentes</SeccionTitulo>
          <Card className="grid gap-4 text-sm sm:grid-cols-2">
            <p>
              <span className="block text-xs text-muted-foreground">Condiciones</span>
              {perfil.condiciones.map((id) => CONDICIONES.find((c) => c.id === id)?.texto ?? id).join(", ") || "Ninguna"}
            </p>
            <p>
              <span className="block text-xs text-muted-foreground">Medicamentos</span>
              {perfil.medicamentos.map((id) => MEDICAMENTOS.find((m) => m.id === id)?.texto ?? id).join(", ") || "Ninguno"}
            </p>
          </Card>
        </section>
      )}
    </div>
  );
}

function Dato({ etiqueta, valor, nota }: { etiqueta: string; valor: string; nota?: string }) {
  return (
    <Card className="p-5">
      <p className="text-sm text-muted-foreground">{etiqueta}</p>
      <p className="mt-2 font-heading text-3xl font-medium leading-none">{valor}</p>
      {nota && <p className="mt-2 text-xs text-muted-foreground">{nota}</p>}
    </Card>
  );
}

function GraficaPeso({ puntos }: { puntos: { fecha: string; valor: number }[] }) {
  const min = Math.min(...puntos.map((p) => p.valor));
  const max = Math.max(...puntos.map((p) => p.valor));
  const rango = max - min || 1;
  const x = (i: number) => (i / (puntos.length - 1)) * 300;
  const y = (v: number) => 90 - ((v - min) / rango) * 80;
  const linea = puntos.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(p.valor).toFixed(1)}`).join(" ");
  return (
    <figure>
      <svg viewBox="0 0 300 100" className="h-32 w-full" role="img" aria-label={`Peso de ${formatoNumero(puntos[0].valor)} a ${formatoNumero(puntos.at(-1)!.valor)} kg`}>
        <path d={`${linea} L300 100 L0 100 Z`} fill="var(--primary)" opacity="0.07" />
        <path d={linea} fill="none" stroke="var(--primary)" strokeWidth="2" vectorEffect="non-scaling-stroke" />
      </svg>
      <figcaption className="mt-2 flex justify-between text-xs text-muted-foreground">
        <span>
          {fechaCorta(puntos[0].fecha)} · {formatoNumero(puntos[0].valor)} kg
        </span>
        <span>
          {fechaCorta(puntos.at(-1)!.fecha)} · {formatoNumero(puntos.at(-1)!.valor)} kg
        </span>
      </figcaption>
    </figure>
  );
}

// ---------------------------------------------------------------- Indicaciones del médico

const CATALOGO = [
  ...PEPTIDOS.filter((p) => !p.noEsPeptido).map((p) => ({ tipo: "peptido" as const, ref: p.id, nombre: p.nombre })),
  ...SUPLEMENTOS.map((s) => ({ tipo: "suplemento" as const, ref: s.id, nombre: s.nombre })),
];

const VACIA: NuevaIndicacion = { tipo: "peptido", ref: "", nombre: "", dosis: "", frecuencia: "semanal", cada_dias: null, inicio: "", fin: null, instrucciones: "" };
const CAMPO = "mt-1 w-full rounded-xl border border-input bg-card px-3 py-2 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

function Indicaciones({
  pacienteId,
  medicoId,
  area,
  lista,
  alCambiar,
  prefill,
  alRecetarPeptido,
}: {
  alRecetarPeptido?: () => void;
  pacienteId: string;
  medicoId: string;
  area: Area;
  lista: Indicacion[];
  alCambiar: () => Promise<void>;
  prefill: Partial<NuevaIndicacion> | null;
}) {
  const permitidos = tiposPermitidos(area);
  const [abierto, setAbierto] = useState(false);
  const [form, setForm] = useState<NuevaIndicacion>({ ...VACIA, tipo: permitidos.includes("suplemento") ? "suplemento" : permitidos[0], frecuencia: "diaria", inicio: hoyISO() });
  // Una sugerencia nueva del asistente abre el formulario ya lleno (se recuerda la última para no repetirla).
  const [ultimoPrefill, setUltimoPrefill] = useState<Partial<NuevaIndicacion> | null>(null);
  if (prefill && prefill !== ultimoPrefill) {
    setUltimoPrefill(prefill);
    setForm({ ...VACIA, frecuencia: prefill.tipo === "estudio" ? "ocasional" : "diaria", inicio: hoyISO(), ...prefill, tipo: (prefill.tipo && permitidos.includes(prefill.tipo) ? prefill.tipo : "otro") as TipoIndicacion });
    setAbierto(true);
  }
  const tipoActual = TIPOS_INDICACION.find((t) => t.id === form.tipo);
  const conCatalogo = form.tipo === "peptido" || form.tipo === "suplemento";
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [ajuste, setAjuste] = useState<{ id: string; dosis: string } | null>(null);

  const correr = async (fn: () => Promise<void>) => {
    setError(null);
    setGuardando(true);
    try {
      await fn();
      await alCambiar();
    } catch {
      setError("No se pudo guardar. Intenta de nuevo.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section id="tratamientos" className="scroll-mt-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <SeccionTitulo cuenta={lista.length} className="mb-0">
          Tratamientos e indicaciones
        </SeccionTitulo>
        <div className="flex flex-wrap gap-2">
          {permitidos.includes("peptido") && alRecetarPeptido && (
            <Boton onClick={alRecetarPeptido}>
              <Syringe className="size-4" aria-hidden /> Recetar péptido de Lovity
            </Boton>
          )}
          <Boton variant="secondary" onClick={() => setAbierto(!abierto)}>
            <Plus className="size-4" aria-hidden /> {permitidos.includes("peptido") ? "Otro tratamiento" : "Nuevo tratamiento"}
          </Boton>
        </div>
      </div>

      {abierto && (
        <Card className="mb-4">
          <form
            className="grid gap-3 sm:grid-cols-2"
            onSubmit={(e) => {
              e.preventDefault();
              if (form.tipo === "peptido" && !FICHAS[form.ref]) return setError("Elige el péptido del listado de Lovity para enviar su protocolo al paciente.");
              void correr(async () => {
                await crearIndicacion(pacienteId, medicoId, { ...form, cada_dias: form.frecuencia === "personalizada" ? form.cada_dias : null, fin: form.fin || null });
                setForm({ ...VACIA, inicio: hoyISO() });
                setAbierto(false);
              });
            }}
          >
            <label className="text-sm sm:col-span-2">
              Tipo
              <select className={CAMPO} value={form.tipo} onChange={(e) => setForm({ ...form, tipo: e.target.value as TipoIndicacion, ref: "" })}>
                {TIPOS_INDICACION.filter((t) => permitidos.includes(t.id)).map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.nombre}
                  </option>
                ))}
              </select>
              {area === "nutricion" && <span className="mt-1 block text-xs text-muted-foreground">Medicamentos y péptidos los indica personal médico.</span>}
            </label>
            {form.tipo === "peptido" ? (
              <SelectorPeptido
                elegido={form.ref}
                alElegir={(id) => {
                  const f = FICHAS[id];
                  const p = PEPTIDOS.find((x) => x.id === id);
                  if (!f || !p) return;
                  setForm({ ...form, ref: id, nombre: p.nombre, dosis: dosisSugerida(f), frecuencia: frecuenciaSugerida(f), cada_dias: frecuenciaSugerida(f) === "personalizada" ? (form.cada_dias ?? 2) : null });
                }}
              />
            ) : (
            <label className="text-sm sm:col-span-2">
              {tipoActual?.nombre ?? "Nombre"} <span className="text-muted-foreground">· {tipoActual?.ayuda}</span>
              <input
                list={conCatalogo ? "catalogo" : undefined}
                required
                minLength={2}
                maxLength={120}
                className={CAMPO}
                value={form.nombre}
                onChange={(e) => {
                  const del = conCatalogo ? CATALOGO.find((c) => c.nombre === e.target.value && c.tipo === form.tipo) : undefined;
                  setForm({ ...form, nombre: e.target.value, ref: del?.ref ?? "" });
                }}
              />
              {conCatalogo && (
                <datalist id="catalogo">
                  {CATALOGO.filter((c) => c.tipo === form.tipo).map((c) => (
                    <option key={`${c.tipo}-${c.ref}`} value={c.nombre} />
                  ))}
                </datalist>
              )}
            </label>
            )}
            <label className="text-sm">
              {tipoActual?.conDosis ? "Dosis" : "Detalle (opcional)"}
              <input required={tipoActual?.conDosis} maxLength={80} placeholder={tipoActual?.conDosis ? "p. ej. 500 mg" : "p. ej. 30 min de caminata"} className={CAMPO} value={form.dosis} onChange={(e) => setForm({ ...form, dosis: e.target.value })} />
            </label>
            <label className="text-sm">
              Frecuencia
              <select className={CAMPO} value={form.frecuencia} onChange={(e) => setForm({ ...form, frecuencia: e.target.value as Frecuencia })}>
                {Object.entries(ETIQUETA_FRECUENCIA).map(([v, t]) => (
                  <option key={v} value={v}>
                    {t}
                  </option>
                ))}
              </select>
            </label>
            {form.frecuencia === "personalizada" && (
              <label className="text-sm">
                Cada cuántos días
                <input type="number" min={1} max={90} required className={CAMPO} value={form.cada_dias ?? ""} onChange={(e) => setForm({ ...form, cada_dias: Number(e.target.value) || null })} />
              </label>
            )}
            <label className="text-sm">
              Inicio
              <input type="date" required className={CAMPO} value={form.inicio} onChange={(e) => setForm({ ...form, inicio: e.target.value })} />
            </label>
            <label className="text-sm">
              Fin (opcional)
              <input type="date" className={CAMPO} value={form.fin ?? ""} onChange={(e) => setForm({ ...form, fin: e.target.value || null })} />
            </label>
            <label className="text-sm sm:col-span-2">
              {form.tipo === "peptido" ? "Indicaciones adicionales (opcional) · el paciente recibe el protocolo completo de Lovity" : "Instrucciones para el paciente"}
              <textarea rows={3} placeholder={form.tipo === "peptido" ? "p. ej. Aplicar por la noche; avísame si la náusea dura más de 3 días" : undefined} maxLength={1000} className={CAMPO} value={form.instrucciones} onChange={(e) => setForm({ ...form, instrucciones: e.target.value })} />
            </label>
            {error && <p className="text-sm text-risk sm:col-span-2">{error}</p>}
            <div className="flex gap-3 sm:col-span-2">
              <Boton type="submit" disabled={guardando}>
                {guardando ? "Guardando…" : "Guardar y enviar al paciente"}
              </Boton>
              <Boton variant="ghost" onClick={() => setAbierto(false)}>
                Cancelar
              </Boton>
            </div>
          </form>
        </Card>
      )}

      {lista.length === 0 && !abierto ? (
        <Card className="text-sm text-muted-foreground">Aún no hay tratamientos. El paciente verá en su app los que agregues aquí.</Card>
      ) : (
        <div className="space-y-3">
          {lista.map((i) => (
            <Card key={i.id} className={cn("p-5", i.estado !== "activa" && "opacity-70")}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold">{i.nombre}</p>
                <span className="flex gap-2">
                  <Badge tone="neutral">{NOMBRE_TIPO[i.tipo] ?? i.tipo}</Badge>
                  {i.tipo === "peptido" && FICHAS[i.ref] && <Badge tone="ok">Protocolo Lovity enviado</Badge>}
                  <Badge tone={i.estado === "activa" ? "primary" : "neutral"}>{mayuscula(i.estado)}</Badge>
                </span>
              </div>
              <p className="mt-1 text-sm">
                {i.dosis ? `${i.dosis} · ` : ""}
                {textoFrecuencia(i)} · desde {fechaCorta(i.inicio)}
                {i.fin ? ` hasta ${fechaCorta(i.fin)}` : ""}
              </p>
              {i.instrucciones && <p className="mt-2 text-sm text-muted-foreground">{i.instrucciones}</p>}
              {ajuste?.id === i.id ? (
                <form
                  className="mt-4 flex flex-wrap gap-2"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void correr(async () => {
                      await actualizarIndicacion(i.id, { dosis: ajuste.dosis });
                      setAjuste(null);
                    });
                  }}
                >
                  <input autoFocus required className={cn(CAMPO, "mt-0 w-40")} value={ajuste.dosis} onChange={(e) => setAjuste({ ...ajuste, dosis: e.target.value })} aria-label="Nueva dosis" />
                  <Boton type="submit" disabled={guardando}>
                    Guardar dosis
                  </Boton>
                  <Boton variant="ghost" onClick={() => setAjuste(null)}>
                    Cancelar
                  </Boton>
                </form>
              ) : (
                <div className="mt-4 flex flex-wrap gap-2">
                  {i.estado === "activa" && TIPOS_INDICACION.find((t) => t.id === i.tipo)?.conDosis && (
                    <Boton variant="secondary" onClick={() => setAjuste({ id: i.id, dosis: i.dosis })}>
                      Ajustar dosis
                    </Boton>
                  )}
                  {i.estado === "activa" ? (
                    <Boton variant="ghost" disabled={guardando} onClick={() => void correr(() => actualizarIndicacion(i.id, { estado: "suspendida" }))}>
                      <Pause className="size-4" aria-hidden /> Suspender
                    </Boton>
                  ) : i.estado === "suspendida" ? (
                    <Boton variant="ghost" disabled={guardando} onClick={() => void correr(() => actualizarIndicacion(i.id, { estado: "activa" }))}>
                      <Play className="size-4" aria-hidden /> Reactivar
                    </Boton>
                  ) : null}
                  {i.estado !== "terminada" && (
                    <Boton variant="ghost" disabled={guardando} onClick={() => void correr(() => actualizarIndicacion(i.id, { estado: "terminada", fin: hoyISO() }))}>
                      <Square className="size-4" aria-hidden /> Terminar
                    </Boton>
                  )}
                </div>
              )}
            </Card>
          ))}
          {error && !abierto && <p className="text-sm text-risk">{error}</p>}
        </div>
      )}
    </section>
  );
}

// ---------------------------------------------------------------- Notas clínicas

function Notas({ pacienteId, medicoId, lista, alCambiar }: { pacienteId: string; medicoId: string; lista: Nota[]; alCambiar: () => Promise<void> }) {
  const [texto, setTexto] = useState("");
  const [visible, setVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);
  const propias = lista.filter((n) => n.medico_id === medicoId);

  return (
    <section>
      <SeccionTitulo cuenta={propias.length}>Notas clínicas</SeccionTitulo>
      <Card className="mb-4">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setError(null);
            setGuardando(true);
            try {
              await crearNota(pacienteId, medicoId, texto.trim(), visible);
              setTexto("");
              setVisible(false);
              await alCambiar();
            } catch {
              setError("No se pudo guardar la nota.");
            } finally {
              setGuardando(false);
            }
          }}
        >
          <textarea required rows={4} maxLength={5000} placeholder="Evolución, hallazgos, plan…" className={cn(CAMPO, "mt-0")} value={texto} onChange={(e) => setTexto(e.target.value)} aria-label="Nueva nota clínica" />
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={visible} onChange={(e) => setVisible(e.target.checked)} className="size-4 accent-[var(--primary)]" />
              Compartir con el paciente
            </label>
            <Boton type="submit" disabled={guardando || !texto.trim()}>
              {guardando ? "Guardando…" : "Guardar nota"}
            </Boton>
          </div>
          {error && <p className="mt-2 text-sm text-risk">{error}</p>}
        </form>
      </Card>
      <div className="space-y-3">
        {propias.map((n) => (
          <Card key={n.id} className="p-5">
            <div className="flex items-center justify-between gap-3 text-xs text-muted-foreground">
              <span>{new Date(n.creado).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" })}</span>
              <span className="flex items-center gap-3">
                {n.visible_paciente ? (
                  <span className="flex items-center gap-1 text-primary">
                    <Eye className="size-3.5" aria-hidden /> Compartida
                  </span>
                ) : (
                  <span className="flex items-center gap-1">
                    <EyeOff className="size-3.5" aria-hidden /> Privada
                  </span>
                )}
                <Confirmar
                  trigger={
                    <button type="button" aria-label="Borrar nota" className="hover:text-risk">
                      <Trash2 className="size-3.5" aria-hidden />
                    </button>
                  }
                  titulo="¿Borrar esta nota?"
                  descripcion="La nota se eliminará del expediente. Esta acción no se puede deshacer."
                  accion="Borrar"
                  onConfirmar={() => void borrarNota(n.id).then(alCambiar)}
                />
              </span>
            </div>
            <p className="mt-2 whitespace-pre-wrap text-sm">{n.texto}</p>
          </Card>
        ))}
      </div>
    </section>
  );
}

const mayuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

/** Péptidos del listado de Lovity con protocolo de aplicación cargado. */
const PEPTIDOS_CON_FICHA = PEPTIDOS.filter((p) => FICHAS[p.id]);

/** Elección del péptido: tarjetas del listado de Lovity y vista previa del protocolo que recibirá el paciente. */
function SelectorPeptido({ elegido, alElegir }: { elegido: string; alElegir: (id: string) => void }) {
  const [completa, setCompleta] = useState(false);
  const f = FICHAS[elegido];
  return (
    <div className="text-sm sm:col-span-2">
      <p>
        Péptido <span className="text-muted-foreground">· del listado de Lovity, con su protocolo de aplicación</span>
      </p>
      <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {PEPTIDOS_CON_FICHA.map((p) => (
          <button
            key={p.id}
            type="button"
            aria-pressed={elegido === p.id}
            onClick={() => {
              alElegir(p.id);
              setCompleta(false);
            }}
            className={cn("rounded-xl border p-3 text-left transition", elegido === p.id ? "border-primary bg-primary-soft ring-2 ring-primary/30" : "bg-card hover:border-primary/40")}
          >
            <span className="block font-semibold">{p.nombre}</span>
            <span className="block text-xs text-muted-foreground">{FICHAS[p.id].categoria}</span>
          </button>
        ))}
      </div>
      {f && (
        <div className="mt-3 rounded-xl border-2 border-primary/20 bg-muted/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold">Protocolo que recibirá el paciente</p>
            <button type="button" className="text-xs font-semibold text-primary" onClick={() => setCompleta(!completa)}>
              {completa ? "Ocultar ficha completa" : "Ver ficha completa"}
            </button>
          </div>
          {completa ? (
            <div className="mt-3">
              <FichaAplicacionBloque f={f} />
            </div>
          ) : (
            <dl className="mt-2 grid gap-2 sm:grid-cols-2">
              {[
                ["Para qué", f.resumen],
                ["Frecuencia y vía", f.frecuencia],
                ["Dosis en jeringa", f.jeringa.texto],
                ["Ciclo", f.ciclo],
              ].map(([t, v]) => (
                <div key={t}>
                  <dt className="text-xs font-semibold text-muted-foreground">{t}</dt>
                  <dd className="text-sm">{v}</dd>
                </div>
              ))}
            </dl>
          )}
          <p className="mt-3 text-xs text-muted-foreground">Precargamos la dosis inicial y la frecuencia de la ficha; ajústalas a tu criterio.</p>
        </div>
      )}
    </div>
  );
}
