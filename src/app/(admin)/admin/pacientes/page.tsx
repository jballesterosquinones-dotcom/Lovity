"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, Phone } from "lucide-react";
import { Badge, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { actualizarSolicitud, ETIQUETA_ESTADO, ETIQUETA_TRATAMIENTO, solicitudes, type EstadoSolicitud, type Solicitud } from "@/lib/admin";
import { cn } from "@/lib/utils";

const FILTROS: (EstadoSolicitud | "todas")[] = ["nuevo", "contactado", "aprobado", "descartado", "todas"];

/** Solicitudes de evaluación gratuita que dejan los pacientes en la landing. */
export default function SolicitudesPacientesPage() {
  const [lista, setLista] = useState<Solicitud[] | null>(null);
  const [filtro, setFiltro] = useState<EstadoSolicitud | "todas">("nuevo");
  const cargar = useCallback(() => void solicitudes("paciente").then(setLista), []);

  useEffect(() => {
    let vigente = true;
    void solicitudes("paciente").then((l) => vigente && setLista(l));
    return () => {
      vigente = false;
    };
  }, []);

  if (!lista) return <Cargando />;
  const visibles = filtro === "todas" ? lista : lista.filter((s) => s.status === filtro);

  return (
    <>
      <PageHeader eyebrow="Administración" title="Solicitudes de pacientes" description="Personas que pidieron su evaluación gratuita en la landing. Contáctalas y registra en qué quedó cada una." />
      <div className="mb-4 flex flex-wrap gap-1 rounded-xl bg-muted p-1 text-sm">
        {FILTROS.map((f) => (
          <button key={f} type="button" onClick={() => setFiltro(f)} className={cn("rounded-lg px-3 py-1.5 font-medium", filtro === f ? "bg-card shadow-card" : "text-muted-foreground")}>
            {f === "todas" ? "Todas" : ETIQUETA_ESTADO[f]} ({f === "todas" ? lista.length : lista.filter((s) => s.status === f).length})
          </button>
        ))}
      </div>
      <SeccionTitulo cuenta={visibles.length}>Solicitudes</SeccionTitulo>
      {visibles.length === 0 ? (
        <Card className="text-sm text-muted-foreground">No hay solicitudes en este estado.</Card>
      ) : (
        <div className="space-y-3">
          {visibles.map((s) => (
            <Card key={s.id} className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <div className="min-w-56 flex-1">
                <p className="font-semibold">{s.name}</p>
                <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted-foreground">
                  <a href={`mailto:${s.email}`} className="flex items-center gap-1.5 hover:text-primary">
                    <Mail className="size-3.5" aria-hidden /> {s.email}
                  </a>
                  {s.phone && (
                    <a href={`https://wa.me/52${s.phone.replace(/\D/g, "").slice(-10)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-primary">
                      <Phone className="size-3.5" aria-hidden /> {s.phone}
                    </a>
                  )}
                </div>
              </div>
              <Badge tone="primary">{ETIQUETA_TRATAMIENTO[s.treatment ?? ""] ?? s.treatment}</Badge>
              <p className="text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString("es-MX", { dateStyle: "medium" })}</p>
              <select
                aria-label={`Estado de la solicitud de ${s.name}`}
                value={s.status}
                onChange={(e) => void actualizarSolicitud(s.id, { status: e.target.value as EstadoSolicitud }).then(cargar)}
                className="h-9 rounded-lg border border-input bg-card px-2 text-sm"
              >
                {(["nuevo", "contactado", "aprobado", "descartado"] as const).map((e) => (
                  <option key={e} value={e}>
                    {ETIQUETA_ESTADO[e]}
                  </option>
                ))}
              </select>
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
