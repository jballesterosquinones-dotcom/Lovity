"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { TarjetaCita } from "@/components/tarjeta-cita";
import { Boton, Card, Cargando, PageHeader, SeccionTitulo } from "@/components/kit";
import { DIAS, disponibilidadDe, guardarDisponibilidad, misCitas, type Bloque, type Cita } from "@/lib/agenda";
import { expedientesDe, misPacientes, useRol } from "@/lib/clinica";

const CAMPO = "h-10 rounded-xl border border-input bg-card px-3 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";
// Lunes a domingo, como se lee una agenda en México.
const ORDEN_DIAS = [1, 2, 3, 4, 5, 6, 0];

export default function AgendaPage() {
  const { medico } = useRol();
  const [bloques, setBloques] = useState<Bloque[] | null>(null);
  const [citas, setCitas] = useState<Cita[]>([]);
  const [nombres, setNombres] = useState<Record<string, string>>({});
  const [estado, setEstado] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [ahora] = useState(() => Date.now());

  const cargarCitas = useCallback(() => {
    void misCitas().then((c) => setCitas(c.filter((x) => x.medico_id === medico?.user_id)));
  }, [medico?.user_id]);

  useEffect(() => {
    if (!medico) return;
    let vigente = true;
    void (async () => {
      const [b, c, pacientes] = await Promise.all([disponibilidadDe(medico.user_id), misCitas(), misPacientes()]);
      const expedientes = await expedientesDe(pacientes.map((p) => p.paciente_id));
      if (!vigente) return;
      setBloques(b.map((x) => ({ ...x, hora_inicio: x.hora_inicio.slice(0, 5), hora_fin: x.hora_fin.slice(0, 5) })));
      setCitas(c.filter((x) => x.medico_id === medico.user_id));
      setNombres(Object.fromEntries(pacientes.map((p) => [p.paciente_id, expedientes[p.paciente_id]?.perfil?.nombre || p.correo])));
    })();
    return () => {
      vigente = false;
    };
  }, [medico]);

  if (!medico || !bloques) return <Cargando />;

  const cambiar = (i: number, cambios: Partial<Bloque>) => setBloques(bloques.map((b, j) => (j === i ? { ...b, ...cambios } : b)));
  const proximas = citas.filter((c) => c.estado === "agendada" && Date.parse(c.fin) + 30 * 60_000 > ahora);
  const recientes = citas.filter((c) => !proximas.includes(c)).slice(-10).reverse();

  return (
    <>
      <PageHeader eyebrow="Telemedicina" title="Agenda" description="Define tus horarios de videoconsulta. Tus pacientes vinculados reservan en los espacios libres (hora del centro de México)." />

      <section>
        <SeccionTitulo cuenta={proximas.length}>Próximas consultas</SeccionTitulo>
        {proximas.length ? (
          <div className="space-y-3">
            {proximas.map((c) => (
              <TarjetaCita key={c.id} cita={c} con={nombres[c.paciente_id] ?? "Paciente"} esMedico alCambiar={cargarCitas} />
            ))}
          </div>
        ) : (
          <Card className="text-sm text-muted-foreground">No tienes consultas próximas.</Card>
        )}
      </section>

      <section className="mt-10">
        <SeccionTitulo>Horarios de atención</SeccionTitulo>
        <Card>
          <div className="space-y-6">
            {ORDEN_DIAS.map((dia) => {
              const delDia = bloques.map((b, i) => ({ b, i })).filter(({ b }) => b.dia_semana === dia);
              return (
                <div key={dia} className="grid gap-3 border-b pb-5 last:border-0 last:pb-0 sm:grid-cols-[8rem_1fr]">
                  <p className="pt-2 font-medium">{DIAS[dia]}</p>
                  <div className="space-y-2">
                    {delDia.length === 0 && <p className="pt-2 text-sm text-muted-foreground">Sin consultas</p>}
                    {delDia.map(({ b, i }) => (
                      <div key={i} className="flex flex-wrap items-center gap-2 text-sm">
                        <input type="time" step={900} className={CAMPO} value={b.hora_inicio} onChange={(e) => cambiar(i, { hora_inicio: e.target.value })} aria-label="Desde" />
                        <span>a</span>
                        <input type="time" step={900} className={CAMPO} value={b.hora_fin} onChange={(e) => cambiar(i, { hora_fin: e.target.value })} aria-label="Hasta" />
                        <select className={CAMPO} value={b.duracion_min} onChange={(e) => cambiar(i, { duracion_min: Number(e.target.value) })} aria-label="Duración de cada consulta">
                          {[15, 20, 30, 45, 60].map((m) => (
                            <option key={m} value={m}>
                              {m} min por consulta
                            </option>
                          ))}
                        </select>
                        <button type="button" aria-label="Quitar horario" className="grid size-10 place-items-center rounded-xl text-muted-foreground hover:bg-muted hover:text-risk" onClick={() => setBloques(bloques.filter((_, j) => j !== i))}>
                          <Trash2 className="size-4" aria-hidden />
                        </button>
                      </div>
                    ))}
                    <button type="button" className="flex items-center gap-1.5 text-sm font-semibold text-primary" onClick={() => setBloques([...bloques, { dia_semana: dia, hora_inicio: "09:00", hora_fin: "13:00", duracion_min: 30 }])}>
                      <Plus className="size-4" aria-hidden /> Agregar horario
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <Boton
              disabled={guardando}
              onClick={async () => {
                setEstado(null);
                if (bloques.some((b) => b.hora_fin <= b.hora_inicio)) return setEstado({ tipo: "error", texto: "Revisa los horarios: la hora final debe ser después de la inicial." });
                setGuardando(true);
                try {
                  await guardarDisponibilidad(medico.user_id, bloques);
                  setEstado({ tipo: "ok", texto: "Horarios guardados. Tus pacientes ya pueden reservar." });
                } catch {
                  setEstado({ tipo: "error", texto: "No se pudieron guardar los horarios." });
                } finally {
                  setGuardando(false);
                }
              }}
            >
              {guardando ? "Guardando…" : "Guardar horarios"}
            </Boton>
            {estado && <p className={estado.tipo === "ok" ? "text-sm text-ok" : "text-sm text-risk"}>{estado.texto}</p>}
          </div>
        </Card>
      </section>

      {recientes.length > 0 && (
        <section className="mt-10">
          <SeccionTitulo>Historial reciente</SeccionTitulo>
          <div className="space-y-3">
            {recientes.map((c) => (
              <TarjetaCita key={c.id} cita={c} con={nombres[c.paciente_id] ?? "Paciente"} esMedico alCambiar={cargarCitas} />
            ))}
          </div>
        </section>
      )}
    </>
  );
}
