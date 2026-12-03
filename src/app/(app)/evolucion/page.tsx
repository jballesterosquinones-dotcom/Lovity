"use client";

import { useEffect, useState } from "react";
import { EvolucionPaciente } from "@/components/evolucion";
import { Cargando, PageHeader } from "@/components/kit";
import { cliente } from "@/lib/nube";
import { useDatos } from "@/lib/store";

/** Mi evolución: avance de peso, composición y estudios, fotos de antes y después y línea del tiempo. */
export default function EvolucionPage() {
  const datos = useDatos();
  const [uid, setUid] = useState<string | null>(null);
  useEffect(() => {
    let vigente = true;
    void cliente()
      .auth.getUser()
      .then(({ data }) => vigente && setUid(data.user?.id ?? null));
    return () => {
      vigente = false;
    };
  }, []);
  if (!uid || datos === undefined) return <Cargando />;
  return (
    <>
      <PageHeader eyebrow="Mi seguimiento" title="Mi evolución" description="Cómo has avanzado: peso, composición corporal y estudios en el tiempo, tus fotos de antes y después, y todo lo que han hecho tú y tu especialista." />
      <EvolucionPaciente pacienteId={uid} datos={datos} yo={uid} />
    </>
  );
}
