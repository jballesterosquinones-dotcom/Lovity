"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, FileSignature } from "lucide-react";
import { Badge, Card, SeccionTitulo } from "@/components/kit";
import { avance, seccionesPara } from "@/data/historia-clinica";
import { ESTADO_HISTORIA, historiaDe, type Historia } from "@/lib/historia";
import { cliente } from "@/lib/nube";

/** Invitación al paciente a llenar su historia clínica antes de la primera consulta (se oculta cuando ya está firmada). */
export function TarjetaHistoriaPaciente({ className }: { className?: string }) {
  const [h, setH] = useState<Historia | null | undefined>(undefined);
  useEffect(() => {
    let vigente = true;
    void cliente()
      .auth.getUser()
      .then(async ({ data }) => {
        if (!data.user) return;
        const x = await historiaDe(data.user.id).catch(() => undefined);
        if (vigente) setH(x ?? null);
      });
    return () => {
      vigente = false;
    };
  }, []);
  if (h === undefined || h?.estado === "firmada") return null;
  const r = h?.interrogatorio ?? {};
  const pct = avance(seccionesPara(r.ficha?.sexo as string | undefined, "paciente"), r).porcentaje;
  return (
    <Link href="/historia-clinica" className={`group block ${className ?? ""}`}>
      <Card className="flex flex-wrap items-center gap-4 border-primary/30 transition-all group-hover:-translate-y-0.5 group-hover:shadow-elevated">
        <span className="grid size-12 place-items-center rounded-xl bg-primary-soft text-primary">
          <ClipboardList className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="font-semibold">{h?.estado === "enviada" ? "Tu historia clínica ya está con tu médico" : "Completa tu historia clínica antes de tu primera consulta"}</p>
          <p className="text-sm text-muted-foreground">{h?.estado === "enviada" ? "Puedes corregirla hasta que la firme." : `Unos 10 minutos, casi todo de opción múltiple. Llevas ${pct}%.`}</p>
        </div>
        <span className="text-sm font-semibold text-primary">{h ? "Continuar" : "Empezar"} →</span>
      </Card>
    </Link>
  );
}

/** Resumen para el expediente del médico, con acceso a la historia completa. */
export function ResumenHistoriaMedico({ pacienteId }: { pacienteId: string }) {
  const [h, setH] = useState<Historia | null | undefined>(undefined);
  useEffect(() => {
    let vigente = true;
    void historiaDe(pacienteId).then((x) => vigente && setH(x));
    return () => {
      vigente = false;
    };
  }, [pacienteId]);
  if (h === undefined) return null;
  const r = h?.interrogatorio ?? {};
  const pct = avance(seccionesPara(r.ficha?.sexo as string | undefined, "paciente"), r).porcentaje;
  const dx = ((h?.medico?.diagnostico?.diagnosticos as { diagnostico?: string; cie10?: string }[] | undefined) ?? []).filter((d) => d.diagnostico);
  const alergia = r.patologicos?.alergia_medicamentos as { respuesta?: string; detalle?: string } | undefined;
  return (
    <section className="mt-10">
      <SeccionTitulo>Historia clínica</SeccionTitulo>
      <Link href={`/medico/pacientes/${pacienteId}/historia`} className="group block">
        <Card className="flex flex-wrap items-center gap-4 transition-all group-hover:shadow-elevated">
          <FileSignature className="size-6 text-primary" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="flex flex-wrap items-center gap-2 font-semibold">
              <Badge tone={h?.estado === "firmada" ? "ok" : h?.estado === "enviada" ? "warn" : "neutral"}>{h ? ESTADO_HISTORIA[h.estado] : "Sin iniciar"}</Badge>
              {h?.estado === "enviada" ? "El paciente la envió: revísala y fírmala" : h?.estado === "firmada" ? `Firmada por ${h.firma?.nombre ?? "el médico"}` : "Llénala en la primera consulta o pídele que la conteste desde su app"}
            </p>
            <p className="mt-1 text-sm text-muted-foreground">
              Interrogatorio del paciente {pct}%{dx.length ? ` · Dx: ${dx.map((d) => d.diagnostico + (d.cie10 ? ` (${d.cie10})` : "")).join(", ")}` : ""}
              {alergia?.respuesta === "si" ? ` · ⚠ Alergia a medicamentos: ${alergia.detalle || "sí"}` : ""}
            </p>
          </div>
          <span className="text-sm font-semibold text-primary">Abrir →</span>
        </Card>
      </Link>
    </section>
  );
}
