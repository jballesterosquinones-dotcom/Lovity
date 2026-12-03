"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, CheckCircle2, CloudCheck, FileSignature, Send } from "lucide-react";
import { SeccionHistoria } from "@/components/historia-form";
import { Badge, Boton, Card, Cargando, PageHeader } from "@/components/kit";
import { avance, seccionesPara, type Respuestas } from "@/data/historia-clinica";
import { misMedicos, type MedicoVinculado } from "@/lib/clinica";
import { ESTADO_HISTORIA, guardarInterrogatorio, historiaDe, precargar, type Historia } from "@/lib/historia";
import { cliente } from "@/lib/nube";
import { useDatos } from "@/lib/store";
import { cn } from "@/lib/utils";

export default function HistoriaClinicaPage() {
  const datos = useDatos();
  const [uid, setUid] = useState<string | null>(null);
  const [nombreCuenta, setNombreCuenta] = useState<string | null>(null);
  const [historia, setHistoria] = useState<Historia | null | undefined>(undefined);
  const [medicos, setMedicos] = useState<MedicoVinculado[]>([]);
  const [r, setR] = useState<Respuestas | null>(null);
  const [paso, setPaso] = useState(0);
  const [guardado, setGuardado] = useState<"listo" | "guardando" | "error" | null>(null);
  const [enviando, setEnviando] = useState(false);
  const cambios = useRef(0);

  useEffect(() => {
    let vigente = true;
    void (async () => {
      const { data } = await cliente().auth.getUser();
      const id = data.user?.id ?? null;
      if (!vigente || !id) return;
      setUid(id);
      setNombreCuenta((data.user?.user_metadata?.full_name as string | undefined) ?? null);
      const [h, m] = await Promise.all([historiaDe(id), misMedicos().catch(() => [])]);
      if (!vigente) return;
      setHistoria(h);
      setMedicos(m);
    })();
    return () => {
      vigente = false;
    };
  }, []);

  // Primera carga: lo que ya está guardado, completado con los datos que dio en la app.
  const respuestas = r ?? (historia !== undefined && datos !== undefined ? precargar(historia?.interrogatorio ?? {}, datos, nombreCuenta) : null);

  // Guardado automático un segundo después del último cambio.
  useEffect(() => {
    if (!uid || !r || historia?.estado === "firmada") return;
    const n = ++cambios.current;
    const t = setTimeout(() => {
      setGuardado("guardando");
      guardarInterrogatorio(uid, r)
        .then(() => n === cambios.current && setGuardado("listo"))
        .catch(() => setGuardado("error"));
    }, 1000);
    return () => clearTimeout(t);
  }, [r, uid, historia?.estado]);

  if (historia === undefined || !respuestas || !uid) return <Cargando />;

  const sexo = respuestas.ficha?.sexo as string | undefined;
  const secciones = seccionesPara(sexo, "paciente");
  const a = avance(secciones, respuestas);
  const firmada = historia?.estado === "firmada";
  const s = secciones[Math.min(paso, secciones.length - 1)];
  const ultimo = paso >= secciones.length - 1;
  const medico = medicos[0];

  return (
    <>
      <PageHeader
        eyebrow="Pre-registro de tu primera consulta"
        title="Tu historia clínica"
        description={
          firmada
            ? "Tu médico revisó y firmó tu historia clínica. Si algo cambia, cuéntaselo en tu siguiente consulta o por mensaje."
            : `Contéstala antes de tu cita: ${medico ? medico.nombre : "tu médico"} llega con todo revisado y la consulta se dedica a ti. Se guarda sola; puedes dejarla y volver.`
        }
      />

      <div className="mb-6 flex flex-wrap items-center gap-3">
        <Badge tone={firmada ? "ok" : historia?.estado === "enviada" ? "primary" : "neutral"}>{ESTADO_HISTORIA[historia?.estado ?? "borrador"]}</Badge>
        {!firmada && (
          <>
            <div className="h-2 w-48 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={a.porcentaje} aria-valuemin={0} aria-valuemax={100} aria-label="Avance">
              <div className="h-full bg-primary" style={{ width: `${a.porcentaje}%` }} />
            </div>
            <span className="text-sm text-muted-foreground tabular-nums">{a.porcentaje}% de lo indispensable</span>
            <span className="flex items-center gap-1 text-xs text-muted-foreground">
              {guardado === "guardando" ? "Guardando…" : guardado === "listo" ? (
                <>
                  <CloudCheck className="size-3.5" aria-hidden /> Guardado
                </>
              ) : guardado === "error" ? (
                <span className="text-risk">No se pudo guardar</span>
              ) : null}
            </span>
          </>
        )}
        {firmada && historia?.firma && (
          <span className="flex items-center gap-1.5 text-sm text-muted-foreground">
            <FileSignature className="size-4" aria-hidden /> {historia.firma.nombre} · Céd. {historia.firma.cedula}
          </span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Secciones" className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
          {secciones.map((x, i) => {
            const ps = a.porSeccion[x.id];
            const lista = ps.req === 0 ? Object.keys(respuestas[x.id] ?? {}).length > 0 : ps.ok === ps.req;
            return (
              <button
                key={x.id}
                type="button"
                onClick={() => setPaso(i)}
                aria-current={i === paso ? "step" : undefined}
                className={cn("flex shrink-0 items-center gap-2 rounded-xl px-3 py-2 text-left text-sm", i === paso ? "bg-primary text-primary-foreground" : "hover:bg-muted")}
              >
                {lista ? <CheckCircle2 className={cn("size-4 shrink-0", i === paso ? "text-primary-foreground" : "text-ok")} aria-hidden /> : <span className="grid size-4 shrink-0 place-items-center rounded-full border text-[10px]">{i + 1}</span>}
                <span className="whitespace-nowrap lg:whitespace-normal">{x.titulo}</span>
              </button>
            );
          })}
        </nav>

        <Card>
          <h2 className="font-heading text-2xl font-medium">{s.titulo}</h2>
          <p className="mb-6 text-sm text-muted-foreground">{s.descripcion}</p>
          <SeccionHistoria seccion={s} valores={respuestas[s.id] ?? {}} soloLectura={firmada} onChange={(v) => setR({ ...respuestas, [s.id]: v })} />
          <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t pt-5">
            <Boton variant="ghost" disabled={paso === 0} onClick={() => setPaso(paso - 1)}>
              <ArrowLeft className="size-4" aria-hidden /> Anterior
            </Boton>
            {!ultimo ? (
              <Boton onClick={() => { setPaso(paso + 1); window.scrollTo({ top: 0, behavior: "smooth" }); }}>
                Siguiente <ArrowRight className="size-4" aria-hidden />
              </Boton>
            ) : firmada ? (
              <Link href="/mi-medico" className="text-sm font-semibold text-primary">
                Ir a Mi especialista
              </Link>
            ) : (
              <Boton
                disabled={enviando}
                onClick={async () => {
                  setEnviando(true);
                  try {
                    await guardarInterrogatorio(uid, respuestas, "enviada");
                    setHistoria(await historiaDe(uid));
                  } finally {
                    setEnviando(false);
                  }
                }}
              >
                <Send className="size-4" aria-hidden /> {historia?.estado === "enviada" ? "Actualizar envío" : "Enviar a mi médico"}
              </Boton>
            )}
          </div>
          {ultimo && !firmada && a.porcentaje < 100 && <p className="mt-3 text-right text-xs text-warn">Faltan algunas preguntas indispensables; puedes enviarla así y tu médico las completa contigo.</p>}
          {historia?.estado === "enviada" && !firmada && <p className="mt-3 text-right text-xs text-ok">Enviada. Tu médico la revisará antes de tu consulta; aún puedes corregirla.</p>}
        </Card>
      </div>
      <p className="mt-6 text-xs text-muted-foreground">Tu historia clínica es confidencial: solo la ven tú y los médicos que autorices (NOM-004-SSA3-2012 y aviso de privacidad).</p>
    </>
  );
}
