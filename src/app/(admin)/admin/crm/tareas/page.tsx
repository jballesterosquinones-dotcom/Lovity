"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarClock } from "lucide-react";
import { Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { completarTarea, ETAPAS, tareasPendientes, vendedores, type Actividad, type Etapa, type Vendedor } from "@/lib/crm";
import { useNube } from "@/lib/nube";
import { cn } from "@/lib/utils";

type Tarea = Actividad & { crm_contactos: { nombre: string; etapa: Etapa } | null };

/** Tareas comerciales pendientes, agrupadas en vencidas, hoy y próximas. */
export default function TareasPage() {
  const nube = useNube();
  const [tareas, setTareas] = useState<Tarea[] | null>(null);
  const [equipo, setEquipo] = useState<Vendedor[]>([]);
  const [soloMias, setSoloMias] = useState(true);
  const [ahora] = useState(() => Date.now());
  const uid = nube.usuario?.uid;

  const cargar = useCallback(() => void tareasPendientes(soloMias ? uid : undefined).then(setTareas), [soloMias, uid]);
  useEffect(() => {
    let vigente = true;
    void Promise.all([tareasPendientes(soloMias ? uid : undefined), vendedores()]).then(([t, v]) => {
      if (!vigente) return;
      setTareas(t);
      setEquipo(v);
    });
    return () => {
      vigente = false;
    };
  }, [soloMias, uid]);

  if (!tareas) return <Cargando />;
  const finHoy = new Date(ahora);
  finHoy.setHours(23, 59, 59, 999);
  const grupos = [
    { titulo: "Vencidas", lista: tareas.filter((t) => t.vence && Date.parse(t.vence) < ahora), tono: "text-risk" },
    { titulo: "Hoy", lista: tareas.filter((t) => t.vence && Date.parse(t.vence) >= ahora && Date.parse(t.vence) <= finHoy.getTime()), tono: "text-warn" },
    { titulo: "Próximas", lista: tareas.filter((t) => t.vence && Date.parse(t.vence) > finHoy.getTime()), tono: "text-muted-foreground" },
    { titulo: "Sin fecha", lista: tareas.filter((t) => !t.vence), tono: "text-muted-foreground" },
  ];
  const nombreDe = (id: string | null) => equipo.find((e) => e.user_id === id)?.nombre ?? "Sin asignar";

  return (
    <>
      <Link href="/admin/crm" className="mb-6 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> CRM
      </Link>
      <PageHeader eyebrow="Comercial" title="Tareas">
        <div className="flex rounded-xl bg-muted p-1 text-sm">
          {[true, false].map((v) => (
            <button key={String(v)} type="button" onClick={() => setSoloMias(v)} className={cn("rounded-lg px-3 py-1.5 font-medium", soloMias === v ? "bg-card shadow-card" : "text-muted-foreground")}>
              {v ? "Mis tareas" : "Todo el equipo"}
            </button>
          ))}
        </div>
      </PageHeader>
      {tareas.length === 0 ? (
        <Card className="text-sm text-muted-foreground">No hay tareas pendientes. Créalas desde la ficha de cada contacto.</Card>
      ) : (
        <div className="space-y-8">
          {grupos
            .filter((g) => g.lista.length)
            .map((g) => (
              <section key={g.titulo}>
                <SeccionTitulo cuenta={g.lista.length}>{g.titulo}</SeccionTitulo>
                <div className="space-y-2">
                  {g.lista.map((t) => (
                    <Card key={t.id} className="flex items-start gap-3 p-4">
                      <button type="button" aria-label="Marcar como hecha" onClick={() => void completarTarea(t.id, true).then(cargar)} className="mt-0.5 size-5 shrink-0 rounded-md border-2 border-primary/40 hover:bg-primary-soft" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">{t.descripcion}</p>
                        <p className={cn("mt-1 flex flex-wrap items-center gap-x-2 text-xs", g.tono)}>
                          <CalendarClock className="size-3.5" aria-hidden />
                          {t.vence ? new Date(t.vence).toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" }) : "Sin fecha"}
                          <span className="text-muted-foreground">· {nombreDe(t.responsable)}</span>
                        </p>
                      </div>
                      {t.crm_contactos && (
                        <Link href={`/admin/crm/${t.contacto_id}`} className="shrink-0 text-right text-sm font-semibold text-primary">
                          {t.crm_contactos.nombre}
                          <span className="block text-xs font-normal text-muted-foreground">{ETAPAS.find((e) => e.id === t.crm_contactos?.etapa)?.nombre}</span>
                        </Link>
                      )}
                    </Card>
                  ))}
                </div>
              </section>
            ))}
        </div>
      )}
    </>
  );
}
