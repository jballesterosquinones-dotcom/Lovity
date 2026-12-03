"use client";

import { NOMBRE_AREA, type Area } from "@/data/nutricion-clinica";
import { useCallback, useEffect, useState } from "react";
import { Badge, Boton, Card, Cargando, Confirmar, PageHeader, SeccionTitulo } from "@/components/kit";
import { cambiarActivo, darDeBajaMedico, medicosRed, type MedicoRed } from "@/lib/admin";
import { useRol } from "@/lib/clinica";

/**
 * Médicos de la red: código, pacientes y citas próximas. Dirección suspende o reactiva el acceso; Dirección y Ventas
 * pueden dar de baja para siempre (el médico ya no entra, pero sus notas siguen en los expedientes).
 */
export default function MedicosRedPage() {
  const rol = useRol();
  const [lista, setLista] = useState<MedicoRed[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cargar = useCallback(() => void medicosRed().then(setLista, (e: Error) => setError(e.message)), []);

  useEffect(() => {
    let vigente = true;
    void medicosRed().then(
      (l) => vigente && setLista(l),
      (e: Error) => vigente && setError(e.message),
    );
    return () => {
      vigente = false;
    };
  }, []);

  if (!lista) return error ? <Card className="text-sm text-risk">{error}</Card> : <Cargando />;
  const activos = lista.filter((m) => m.activo);
  const darDeBaja = (m: MedicoRed) => {
    setError(null);
    void darDeBajaMedico(m.user_id).then(cargar, (e: Error) => setError(e.message));
  };

  return (
    <>
      <PageHeader eyebrow="Administración" title="Médicos de la red" description="Al suspender a un médico deja de ver a sus pacientes de inmediato; al reactivarlo recupera el acceso. Darlo de baja es para siempre, y sus notas se conservan en los expedientes." />
      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        {[
          ["Médicos activos", activos.length],
          ["Pacientes vinculados", activos.reduce((s, m) => s + Number(m.pacientes), 0)],
          ["Consultas agendadas", activos.reduce((s, m) => s + Number(m.citas_proximas), 0)],
        ].map(([etiqueta, valor]) => (
          <Card key={etiqueta as string}>
            <p className="font-heading text-3xl font-medium leading-none">{valor}</p>
            <p className="mt-1 text-sm text-muted-foreground">{etiqueta}</p>
          </Card>
        ))}
      </div>

      <SeccionTitulo cuenta={lista.length}>Médicos</SeccionTitulo>
      {error && <p className="mb-4 text-sm text-risk">{error}</p>}
      {lista.length === 0 ? (
        <Card className="text-sm text-muted-foreground">Aún no hay médicos en la red. Apruébalos desde “Solicitudes de médicos”.</Card>
      ) : (
        <Card className="divide-y p-0">
          {lista.map((m) => (
            <div key={m.user_id} className="flex flex-wrap items-center gap-x-6 gap-y-2 px-6 py-4">
              <div className="min-w-56 flex-1">
                <p className="font-semibold">{m.nombre}</p>
                <p className="text-sm text-muted-foreground">
                  {NOMBRE_AREA[m.area as Area] ?? "Medicina"} · {m.especialidad} · Céd. {m.cedula} · {m.correo}
                </p>
              </div>
              <p className="text-sm">
                <span className="block text-xs text-muted-foreground">Código</span>
                <span className="font-mono tracking-[0.15em]">{m.codigo}</span>
              </p>
              <p className="text-sm">
                <span className="block text-xs text-muted-foreground">Pacientes</span>
                {m.pacientes}
              </p>
              <p className="text-sm">
                <span className="block text-xs text-muted-foreground">Citas próximas</span>
                {m.citas_proximas}
              </p>
              <Badge tone={m.baja ? "risk" : m.activo ? "ok" : "neutral"}>{m.baja ? "Dado de baja" : m.activo ? "Activo" : "Suspendido"}</Badge>
              {m.baja ? null : !rol.admin ? null : m.activo ? (
                <Confirmar
                  trigger={<Boton variant="ghost">Suspender</Boton>}
                  titulo={`¿Suspender a ${m.nombre}?`}
                  descripcion="Dejará de ver a sus pacientes y no podrá entrar al portal médico hasta que lo reactives."
                  accion="Suspender"
                  onConfirmar={() => void cambiarActivo(m.user_id, false).then(cargar)}
                />
              ) : (
                <Boton variant="secondary" onClick={() => void cambiarActivo(m.user_id, true).then(cargar)}>
                  Reactivar
                </Boton>
              )}
              {!m.baja && (
                <Confirmar
                  trigger={<Boton variant="ghost" className="text-risk">Dar de baja</Boton>}
                  titulo={`¿Dar de baja a ${m.nombre}?`}
                  descripcion="Perderá el acceso para siempre, también a su cuenta de paciente si la tiene, y no se podrá reactivar. Sus notas, indicaciones, citas y mensajes se conservan en el expediente de cada paciente."
                  accion="Dar de baja"
                  onConfirmar={() => darDeBaja(m)}
                />
              )}
            </div>
          ))}
        </Card>
      )}
    </>
  );
}
