"use client";

import { useCallback, useEffect, useState } from "react";
import { Mail, MapPin, Phone, Plus } from "lucide-react";
import { AltaMedico } from "@/components/alta-medico";
import { Badge, Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { actualizarSolicitud, ETIQUETA_ESTADO, solicitudes, type Solicitud } from "@/lib/admin";

/** Solicitudes de afiliación que llegan desde "Para médicos" en la landing, y alta manual de médicos. */
export default function SolicitudesMedicosPage() {
  const [lista, setLista] = useState<Solicitud[] | null>(null);
  const [abierta, setAbierta] = useState<string | null>(null);
  const [manual, setManual] = useState(false);
  const [verTodas, setVerTodas] = useState(false);

  const cargar = useCallback(() => void solicitudes("medico").then(setLista), []);
  useEffect(() => {
    let vigente = true;
    void solicitudes("medico").then((l) => vigente && setLista(l));
    return () => {
      vigente = false;
    };
  }, []);

  if (!lista) return <Cargando />;
  const pendientes = lista.filter((s) => s.status === "nuevo" || s.status === "contactado");
  const visibles = verTodas ? lista : pendientes;

  return (
    <>
      <PageHeader eyebrow="Administración" title="Solicitudes de médicos" description="Médicos que pidieron unirse a la red desde la landing. Verifica su cédula, apruébalos y envíales su acceso.">
        <Boton onClick={() => setManual(!manual)}>
          <Plus className="size-4" aria-hidden /> Dar de alta a un médico
        </Boton>
      </PageHeader>

      {manual && (
        <Card className="mb-8">
          <p className="mb-4 font-semibold">Alta manual</p>
          <AltaMedico
            alTerminar={() => {
              setManual(false);
              cargar();
            }}
            alCancelar={() => setManual(false)}
          />
        </Card>
      )}

      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <SeccionTitulo cuenta={visibles.length} className="mb-0">
          {verTodas ? "Todas las solicitudes" : "Pendientes"}
        </SeccionTitulo>
        <button type="button" className="text-sm font-semibold text-primary" onClick={() => setVerTodas(!verTodas)}>
          {verTodas ? "Ver solo pendientes" : `Ver todas (${lista.length})`}
        </button>
      </div>

      {visibles.length === 0 ? (
        <Card className="text-sm text-muted-foreground">No hay solicitudes {verTodas ? "" : "pendientes"}. Llegarán aquí cuando un médico llene el formulario “Para médicos”.</Card>
      ) : (
        <div className="space-y-3">
          {visibles.map((s) => (
            <Card key={s.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold">{s.name}</p>
                  <p className="text-sm text-muted-foreground">{s.specialty}</p>
                  <div className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
                    <a href={`mailto:${s.email}`} className="flex items-center gap-1.5 hover:text-primary">
                      <Mail className="size-3.5" aria-hidden /> {s.email}
                    </a>
                    {s.phone && (
                      <a href={`https://wa.me/52${s.phone.replace(/\D/g, "").slice(-10)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 hover:text-primary">
                        <Phone className="size-3.5" aria-hidden /> {s.phone}
                      </a>
                    )}
                    {s.city && (
                      <span className="flex items-center gap-1.5">
                        <MapPin className="size-3.5" aria-hidden /> {s.city}
                      </span>
                    )}
                  </div>
                </div>
                <div className="text-right">
                  <Badge tone={s.status === "aprobado" ? "ok" : s.status === "descartado" ? "neutral" : "primary"}>{ETIQUETA_ESTADO[s.status]}</Badge>
                  <p className="mt-1 text-xs text-muted-foreground">{new Date(s.created_at).toLocaleDateString("es-MX", { dateStyle: "medium" })}</p>
                </div>
              </div>

              {abierta === s.id ? (
                <div className="mt-5 border-t pt-5">
                  <AltaMedico
                    inicial={{ correo: s.email, nombre: s.name, especialidad: s.specialty ?? "", telefono: s.phone }}
                    solicitud={s.id}
                    alTerminar={() => {
                      setAbierta(null);
                      cargar();
                    }}
                    alCancelar={() => setAbierta(null)}
                  />
                </div>
              ) : (
                (s.status === "nuevo" || s.status === "contactado") && (
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Boton onClick={() => setAbierta(s.id)}>Revisar y aprobar</Boton>
                    {s.status === "nuevo" && (
                      <Boton variant="secondary" onClick={() => void actualizarSolicitud(s.id, { status: "contactado" }).then(cargar)}>
                        Marcar como contactada
                      </Boton>
                    )}
                    <Boton variant="ghost" onClick={() => void actualizarSolicitud(s.id, { status: "descartado" }).then(cargar)}>
                      Descartar
                    </Boton>
                  </div>
                )
              )}
            </Card>
          ))}
        </div>
      )}
    </>
  );
}
