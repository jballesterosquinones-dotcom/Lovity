"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, CheckCircle2, CloudCheck, FileSignature, Printer, Stethoscope, UserRound } from "lucide-react";
import { SeccionHistoria, textoRespuesta } from "@/components/historia-form";
import { Badge, Boton, Card, Cargando, PageHeader } from "@/components/kit";
import { BIOMARCADOR_POR_CLAVE } from "@/data/biomarcadores";
import { avance, seccionesPara, visible, type Respuestas } from "@/data/historia-clinica";
import { formatoNumero, valoresActuales } from "@/lib/calculos";
import { expedientesDe, misPacientes, useRol, type PacienteVinculado } from "@/lib/clinica";
import { ESTADO_HISTORIA, guardarHistoriaMedico, historiaDe, precargar, precargarExploracion, type Historia } from "@/lib/historia";
import type { Datos } from "@/lib/tipos";
import { cn } from "@/lib/utils";

const fecha = (iso: string) => new Date(iso).toLocaleString("es-MX", { dateStyle: "long", timeStyle: "short" });

export default function HistoriaMedicoPage() {
  const { id } = useParams<{ id: string }>();
  const { medico } = useRol();
  const [paciente, setPaciente] = useState<PacienteVinculado | null | undefined>(undefined);
  const [datos, setDatos] = useState<Datos | null>(null);
  const [historia, setHistoria] = useState<Historia | null | undefined>(undefined);
  const [inte, setInte] = useState<Respuestas | null>(null);
  const [med, setMed] = useState<Respuestas | null>(null);
  const [paso, setPaso] = useState(0);
  const [guardado, setGuardado] = useState<"guardando" | "listo" | "error" | null>(null);
  const [firmando, setFirmando] = useState(false);
  const tocado = useRef(false);
  const cambios = useRef(0);

  useEffect(() => {
    let vigente = true;
    void (async () => {
      const lista = await misPacientes();
      const p = lista.find((x) => x.paciente_id === id) ?? null;
      if (!vigente) return;
      setPaciente(p);
      if (!p) return;
      const [exp, h] = await Promise.all([expedientesDe([id]), historiaDe(id)]);
      if (!vigente) return;
      const d = exp[id] ?? null;
      setDatos(d);
      setHistoria(h);
      setInte(precargar(h?.interrogatorio ?? {}, d));
      setMed(precargarExploracion(h?.medico ?? {}, d));
    })();
    return () => {
      vigente = false;
    };
  }, [id]);

  useEffect(() => {
    if (!tocado.current || !inte || !med) return;
    const n = ++cambios.current;
    const t = setTimeout(() => {
      setGuardado("guardando");
      guardarHistoriaMedico(id, inte, med)
        .then(() => n === cambios.current && setGuardado("listo"))
        .catch(() => setGuardado("error"));
    }, 1000);
    return () => clearTimeout(t);
  }, [inte, med, id]);

  if (paciente === undefined || (paciente && (historia === undefined || !inte || !med))) return <Cargando />;
  if (!paciente || !inte || !med)
    return (
      <Card className="text-center">
        <p className="font-heading text-2xl font-medium">Este paciente no está vinculado contigo</p>
        <Link href="/medico" className="mt-6 inline-block text-sm font-semibold text-primary">
          Volver a tus pacientes
        </Link>
      </Card>
    );

  const sexo = inte.ficha?.sexo as string | undefined;
  const secciones = seccionesPara(sexo);
  const s = secciones[Math.min(paso, secciones.length - 1)];
  const delPaciente = s.quien === "paciente";
  const aPac = avance(seccionesPara(sexo, "paciente"), inte);
  const aMed = avance(seccionesPara(sexo, "medico"), med);
  const firmada = historia?.estado === "firmada";
  const nombre = (inte.ficha?.nombre as string) || paciente.correo;
  const ex = med.exploracion ?? {};
  const imc = Number(ex.peso) && Number(ex.talla) ? Number(ex.peso) / (Number(ex.talla) / 100) ** 2 : null;
  const labs = datos?.perfil ? Object.values(valoresActuales(datos.mediciones, datos.perfil)) : [];

  return (
    <>
      <div className="print:hidden">
        <Link href={`/medico/pacientes/${id}`} className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Expediente de {nombre}
        </Link>
        <PageHeader eyebrow="Historia clínica · NOM-004-SSA3-2012" title={nombre} description="El paciente contesta el interrogatorio antes de la cita; aquí lo revisas, corriges si hace falta, completas la exploración, diagnósticos, pronóstico y plan, y lo firmas." />

        <div className="mb-6 flex flex-wrap items-center gap-3">
          <Badge tone={firmada ? "ok" : historia?.estado === "enviada" ? "primary" : "neutral"}>{historia ? ESTADO_HISTORIA[historia.estado] : "El paciente no ha empezado"}</Badge>
          <span className="text-sm text-muted-foreground">
            Interrogatorio {aPac.porcentaje}% · Tu parte {aMed.porcentaje}%
          </span>
          {historia?.enviada_en && <span className="text-xs text-muted-foreground">Enviada por el paciente el {fecha(historia.enviada_en)}</span>}
          <span className="text-xs text-muted-foreground">{guardado === "guardando" ? "Guardando…" : guardado === "listo" ? <span className="inline-flex items-center gap-1"><CloudCheck className="size-3.5" aria-hidden /> Guardado</span> : guardado === "error" ? <span className="text-risk">No se pudo guardar</span> : null}</span>
          <div className="ml-auto flex gap-2">
            <Boton variant="ghost" onClick={() => window.print()}>
              <Printer className="size-4" aria-hidden /> Imprimir
            </Boton>
            <Boton
              disabled={firmando}
              onClick={async () => {
                setFirmando(true);
                try {
                  await guardarHistoriaMedico(id, inte, med, "firmada");
                  setHistoria(await historiaDe(id));
                } finally {
                  setFirmando(false);
                }
              }}
            >
              <FileSignature className="size-4" aria-hidden /> {firmada ? "Firmar cambios" : "Firmar historia clínica"}
            </Boton>
          </div>
        </div>
        {firmada && historia?.firma && historia.firmada_en && (
          <Card className="mb-6 border-ok/40 bg-ok-soft/40 text-sm">
            Firmada por {historia.firma.nombre} ({historia.firma.especialidad}) · Cédula {historia.firma.cedula} · {fecha(historia.firmada_en)}
          </Card>
        )}
        {aMed.porcentaje < 100 && !firmada && <p className="mb-6 text-xs text-warn">Faltan datos indispensables de tu parte (signos vitales, somatometría, diagnósticos, pronóstico o plan). Puedes firmar y completarlos después.</p>}

        <div className="grid gap-6 lg:grid-cols-[17rem_minmax(0,1fr)]">
          <nav aria-label="Secciones" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
            {secciones.map((x, i) => {
              const ps = (x.quien === "paciente" ? aPac : aMed).porSeccion[x.id];
              const lista = ps.req > 0 && ps.ok === ps.req;
              const Icono = x.quien === "paciente" ? UserRound : Stethoscope;
              return (
                <button key={x.id} type="button" onClick={() => setPaso(i)} aria-current={i === paso ? "step" : undefined} className={cn("flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm", i === paso ? "bg-primary text-primary-foreground" : "hover:bg-muted")}>
                  {lista ? <CheckCircle2 className={cn("size-4 shrink-0", i === paso ? "" : "text-ok")} aria-hidden /> : <Icono className="size-4 shrink-0 opacity-70" aria-hidden />}
                  <span className="whitespace-nowrap lg:whitespace-normal">{x.titulo}</span>
                </button>
              );
            })}
            <p className="hidden px-3 pt-2 text-xs text-muted-foreground lg:block">
              <UserRound className="inline size-3" aria-hidden /> la contesta el paciente · <Stethoscope className="inline size-3" aria-hidden /> la llenas tú
            </p>
          </nav>

          <Card>
            <div className="mb-1 flex items-center gap-2">
              <h2 className="font-heading text-2xl font-medium">{s.titulo}</h2>
              <Badge tone={delPaciente ? "neutral" : "primary"}>{delPaciente ? "Contestó el paciente" : "Médico"}</Badge>
            </div>
            <p className="mb-6 text-sm text-muted-foreground">{s.descripcion}</p>
            {s.id === "exploracion" && imc && (
              <p className="mb-4 rounded-xl bg-muted/60 px-4 py-2 text-sm">
                IMC calculado: <b className="tabular-nums">{formatoNumero(imc)}</b> kg/m²
                {Number(ex.cintura) && Number(ex.talla) ? ` · Índice cintura/talla ${formatoNumero(Number(ex.cintura) / Number(ex.talla), 2)} (riesgo si ≥ 0.5)` : ""}
              </p>
            )}
            <SeccionHistoria
              seccion={s}
              valores={(delPaciente ? inte : med)[s.id] ?? {}}
              onChange={(v) => {
                tocado.current = true;
                if (delPaciente) setInte({ ...inte, [s.id]: v });
                else setMed({ ...med, [s.id]: v });
              }}
            />
            {s.id === "estudios" && labs.length > 0 && (
              <div className="mt-6 rounded-xl border p-4 text-sm">
                <p className="mb-2 font-semibold">Capturados por el paciente en la app</p>
                <ul className="grid gap-1 sm:grid-cols-2">
                  {labs.map((v) => (
                    <li key={v.clave} className="flex justify-between gap-3">
                      <span className="text-muted-foreground">{BIOMARCADOR_POR_CLAVE[v.clave]?.nombre ?? v.clave}</span>
                      <span className="tabular-nums">
                        {formatoNumero(v.valor, v.valor < 10 ? 1 : 0)} {BIOMARCADOR_POR_CLAVE[v.clave]?.unidad} · {v.fecha}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
            <div className="mt-8 flex justify-between border-t pt-5">
              <Boton variant="ghost" disabled={paso === 0} onClick={() => setPaso(paso - 1)}>
                Anterior
              </Boton>
              <Boton disabled={paso >= secciones.length - 1} onClick={() => setPaso(paso + 1)}>
                Siguiente
              </Boton>
            </div>
          </Card>
        </div>
      </div>

      {/* Versión impresa: documento completo con los datos del médico y la firma. */}
      <article className="hidden text-[11px] leading-snug print:block">
        <header className="mb-4 border-b pb-2">
          <p className="text-base font-semibold">Historia clínica — EleviaMD</p>
          <p>
            Paciente: {nombre} · Elaborada: {fecha(historia?.medico_actualizado ?? new Date().toISOString())}
            {medico ? ` · Médico: ${medico.nombre}, cédula ${medico.cedula}` : ""}
          </p>
        </header>
        {secciones.map((x) => {
          const v = (x.quien === "paciente" ? inte : med)[x.id] ?? {};
          return (
            <section key={x.id} className="mb-3 break-inside-avoid">
              <h3 className="mb-1 border-b font-semibold uppercase">{x.titulo}</h3>
              {x.id === "exploracion" && imc && <p>IMC: {formatoNumero(imc)} kg/m²</p>}
              <dl className="grid grid-cols-[14rem_1fr] gap-x-3">
                {x.preguntas
                  .filter((p) => visible(p, v))
                  .map((p) => (
                    <div key={p.id} className="contents">
                      <dt className="text-muted-foreground">{p.texto}</dt>
                      <dd>{textoRespuesta(p, v[p.id])}</dd>
                    </div>
                  ))}
              </dl>
            </section>
          );
        })}
        <footer className="mt-8 border-t pt-2">
          {historia?.firma && historia.firmada_en ? `Firmado electrónicamente por ${historia.firma.nombre}, cédula profesional ${historia.firma.cedula}, el ${fecha(historia.firmada_en)}.` : "Sin firma."}
        </footer>
      </article>
    </>
  );
}
