"use client";

import { ComposicionCorporal } from "@/components/composicion-corporal";
import { SeccionTitulo } from "@/components/kit";
import { edadEnAnios } from "@/lib/calculos";
import type { Datos } from "@/lib/tipos";

/** Composición corporal en el expediente del médico (puede escanear en consulta o capturar su báscula). */
export function ComposicionMedico({ pacienteId, datos }: { pacienteId: string; datos: Datos | null }) {
  const p = datos?.perfil;
  const peso = [...(datos?.registro?.medidas ?? [])].filter((m) => m.pesoKg).sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1)?.pesoKg ?? p?.pesoKg ?? null;
  return (
    <section className="mt-10">
      <SeccionTitulo>Composición corporal</SeccionTitulo>
      <ComposicionCorporal pacienteId={pacienteId} esMedico base={{ talla: p?.estaturaCm ?? null, peso, sexo: p?.sexo ?? "F", edad: p ? edadEnAnios(p.fechaNacimiento) : 40 }} />
    </section>
  );
}
