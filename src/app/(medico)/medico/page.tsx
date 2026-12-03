"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AlertTriangle, ChevronRight, Clock, Hourglass, UserPlus, Users } from "lucide-react";
import { Badge, BotonLink, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { calcularAlertas, severidadMaxima, ultimaActividad, type Alerta, type Severidad } from "@/lib/alertas";
import { edadEnAnios, hoyISO } from "@/lib/calculos";
import { noLeidos } from "@/lib/agenda";
import { expedientesDe, misPacientes, useRol, type PacienteVinculado } from "@/lib/clinica";
import { alertasGlucosa, resumenDiabetesPacientes } from "@/lib/diabetes";
import { cliente } from "@/lib/nube";
import { diasEntre } from "@/lib/registro";
import type { Datos } from "@/lib/tipos";
import { cn } from "@/lib/utils";

type Fila = PacienteVinculado & { datos: (Datos & { actualizado: string }) | null; alertas: Alerta[]; ultima: string | null; sinLeer: number };

const ORDEN: Record<Severidad | "ninguna", number> = { risk: 0, warn: 1, info: 2, ninguna: 3 };
const TONO: Record<Severidad, "risk" | "warn" | "neutral"> = { risk: "risk", warn: "warn", info: "neutral" };

export default function PanelMedicoPage() {
  const { medico } = useRol();
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filtro, setFiltro] = useState<"todos" | "atencion">("todos");
  const [solicitudes, setSolicitudes] = useState(0);

  useEffect(() => {
    if (!medico) return;
    const hoy = hoyISO();
    void (async () => {
      try {
        const pacientes = await misPacientes();
        const [expedientes, mensajes, glucosa] = await Promise.all([expedientesDe(pacientes.map((p) => p.paciente_id)), noLeidos(medico.user_id), resumenDiabetesPacientes().catch(() => [])]);
        const { count } = await cliente().from("citas").select("id", { count: "exact", head: true }).eq("medico_id", medico.user_id).eq("estado", "solicitada").gte("fin", new Date().toISOString());
        setSolicitudes(count ?? 0);
        const { data: historias } = await cliente().from("historias_clinicas").select("paciente_id, estado").in("paciente_id", pacientes.map((p) => p.paciente_id));
        const estadoHistoria = new Map(((historias ?? []) as { paciente_id: string; estado: string }[]).map((h) => [h.paciente_id, h.estado]));
        const porPaciente = new Map(glucosa.map((g) => [g.paciente_id, g]));
        setFilas(
          pacientes
            .map((p) => {
              const datos = expedientes[p.paciente_id] ?? null;
              const eh = estadoHistoria.get(p.paciente_id);
              const historia: Alerta[] = eh === "enviada" ? [{ id: "historia", severidad: "warn", titulo: "Historia clínica por firmar", detalle: "El paciente envió su interrogatorio" }] : eh === "firmada" ? [] : [{ id: "historia", severidad: "info", titulo: "Sin historia clínica firmada", detalle: eh ? "El paciente la está llenando" : "Aún no la inicia" }];
              const alertas = [...historia, ...alertasGlucosa(porPaciente.get(p.paciente_id)), ...(datos ? calcularAlertas(datos, hoy) : [])].sort((a, b) => ORDEN[a.severidad] - ORDEN[b.severidad]);
              return { ...p, datos, alertas, ultima: datos ? ultimaActividad(datos) : null, sinLeer: mensajes[`${medico.user_id}:${p.paciente_id}`] ?? 0 };
            })
            .sort((a, b) => ORDEN[severidadMaxima(a.alertas) ?? "ninguna"] - ORDEN[severidadMaxima(b.alertas) ?? "ninguna"]),
        );
      } catch {
        setError("No pudimos cargar tus pacientes. Revisa tu conexión e intenta de nuevo.");
      }
    })();
  }, [medico]);

  const resumen = useMemo(() => {
    if (!filas) return null;
    const hoy = hoyISO();
    return {
      total: filas.length,
      atencion: filas.filter((f) => severidadMaxima(f.alertas) === "risk").length,
      inactivos: filas.filter((f) => !f.ultima || diasEntre(f.ultima, hoy) >= 7).length,
    };
  }, [filas]);

  if (error) return <Card className="text-risk">{error}</Card>;
  if (!filas || !resumen) return <Cargando />;

  const visibles = filtro === "atencion" ? filas.filter((f) => f.alertas.some((a) => a.severidad !== "info")) : filas;

  return (
    <>
      <PageHeader eyebrow="Portal de especialistas" title="Tus pacientes" description="Seguimiento en tiempo real de quienes te autorizaron a ver su expediente. Los pacientes con alertas aparecen primero.">
        <BotonLink href="/medico/invitar">
          <UserPlus className="size-4" aria-hidden /> Dar de alta paciente
        </BotonLink>
      </PageHeader>

      {solicitudes > 0 && (
        <Link href="/medico/agenda" className="mb-6 flex items-center gap-3 rounded-2xl border-2 border-dashed border-gold bg-gold/10 px-5 py-4 transition hover:bg-gold/20">
          <Hourglass className="size-5 shrink-0 text-espresso" aria-hidden />
          <span className="flex-1 font-semibold">
            Tienes {solicitudes} {solicitudes === 1 ? "solicitud de cita" : "solicitudes de cita"} por confirmar
          </span>
          <span className="text-sm font-semibold text-primary">Responder</span>
          <ChevronRight className="size-4 text-primary" aria-hidden />
        </Link>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <Indicador icono={Users} etiqueta="Pacientes activos" valor={resumen.total} />
        <Indicador icono={AlertTriangle} etiqueta="Requieren atención" valor={resumen.atencion} tono={resumen.atencion ? "text-risk" : undefined} />
        <Indicador icono={Clock} etiqueta="Sin registrar en 7 días" valor={resumen.inactivos} tono={resumen.inactivos ? "text-warn" : undefined} />
      </div>

      {filas.length === 0 ? (
        <Card className="mt-10 px-6 py-12 text-center">
          <p className="font-heading text-2xl font-medium">Aún no tienes pacientes vinculados</p>
          <p className="mx-auto mt-3 max-w-md text-sm text-muted-foreground">
            Da de alta a un paciente nuevo con usuario y contraseña, o comparte tu código para que quien ya tiene cuenta te autorice. Aparecerá aquí con su expediente.
          </p>
          <BotonLink href="/medico/invitar" className="mt-6">
            Dar de alta o invitar pacientes
          </BotonLink>
        </Card>
      ) : (
        <section className="mt-10">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
            <SeccionTitulo cuenta={visibles.length} className="mb-0">
              Pacientes
            </SeccionTitulo>
            <div className="flex gap-1 rounded-xl bg-muted p-1 text-sm">
              {(["todos", "atencion"] as const).map((f) => (
                <button key={f} type="button" onClick={() => setFiltro(f)} className={cn("rounded-lg px-3 py-1.5 font-medium", filtro === f ? "bg-card shadow-card" : "text-muted-foreground")}>
                  {f === "todos" ? "Todos" : "Con alertas"}
                </button>
              ))}
            </div>
          </div>
          <ul className="space-y-3">
            {visibles.map((f) => (
              <li key={f.paciente_id}>
                <FilaPaciente fila={f} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}

function Indicador({ icono: Icono, etiqueta, valor, tono }: { icono: typeof Users; etiqueta: string; valor: number; tono?: string }) {
  return (
    <Card className="flex items-center gap-4">
      <span className="grid size-11 place-items-center rounded-xl bg-primary-soft text-primary">
        <Icono className="size-5" aria-hidden />
      </span>
      <div>
        <p className={cn("font-heading text-3xl font-medium leading-none", tono)}>{valor}</p>
        <p className="mt-1 text-sm text-muted-foreground">{etiqueta}</p>
      </div>
    </Card>
  );
}

function FilaPaciente({ fila }: { fila: Fila }) {
  const p = fila.datos?.perfil;
  const hoy = hoyISO();
  const activos = (fila.datos?.registro?.tratamientos ?? []).filter((t) => t.estado === "activo");
  const importantes = fila.alertas.filter((a) => a.severidad !== "info").slice(0, 3);
  return (
    <Link href={`/medico/pacientes/${fila.paciente_id}`} className="group block">
      <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 transition-colors group-hover:border-primary/40">
        <div className="min-w-48 flex-1">
          <p className="font-semibold">{p?.nombre || fila.nombre || fila.correo}</p>
          <p className="text-sm text-muted-foreground">
            {p ? `${edadEnAnios(p.fechaNacimiento)} años · ${p.sexo === "F" ? "Mujer" : "Hombre"} · ${p.pesoKg} kg` : "Perfil incompleto"}
          </p>
        </div>
        <div className="min-w-40 text-sm">
          <p className="text-muted-foreground">Tratamiento</p>
          <p className="font-medium">{activos.length ? activos.map((t) => t.nombre).join(", ") : "Sin tratamiento activo"}</p>
        </div>
        <div className="min-w-32 text-sm">
          <p className="text-muted-foreground">Último registro</p>
          <p className="font-medium">{fila.ultima ? (diasEntre(fila.ultima, hoy) === 0 ? "Hoy" : `Hace ${diasEntre(fila.ultima, hoy)} días`) : "Nunca"}</p>
        </div>
        <div className="flex min-w-48 flex-1 flex-wrap justify-end gap-1.5">
          {fila.sinLeer > 0 && <Badge tone="primary">{fila.sinLeer} {fila.sinLeer === 1 ? "mensaje nuevo" : "mensajes nuevos"}</Badge>}
          {importantes.length ? (
            importantes.map((a) => (
              <Badge key={a.id} tone={TONO[a.severidad]}>
                {a.titulo}
              </Badge>
            ))
          ) : (
            <Badge tone="ok">Sin alertas</Badge>
          )}
        </div>
        <ChevronRight className="size-5 text-muted-foreground group-hover:text-primary" aria-hidden />
      </Card>
    </Link>
  );
}
