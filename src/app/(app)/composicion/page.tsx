"use client";

import { useEffect, useState } from "react";
import { ComposicionCorporal } from "@/components/composicion-corporal";
import { Card, Cargando, PageHeader } from "@/components/kit";
import { edadEnAnios, hoyISO } from "@/lib/calculos";
import { cliente } from "@/lib/nube";
import { guardarMedida, useDatos } from "@/lib/store";

/** Composición corporal del paciente: escaneo con dos fotos, báscula o cinta, e historial. */
export default function ComposicionPage() {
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
  const p = datos?.perfil;
  const peso = [...(datos?.registro?.medidas ?? [])].filter((m) => m.pesoKg).sort((a, b) => a.fecha.localeCompare(b.fecha)).at(-1)?.pesoKg ?? p?.pesoKg ?? null;
  return (
    <>
      <PageHeader eyebrow="Mi cuerpo" title="Composición corporal" description="Con dos fotos medimos tu cintura, cadera, pecho, muslo y brazo y estimamos tu grasa, músculo y agua, como una báscula de bioimpedancia. Tu médico ve tu evolución." />
      {!p ? (
        <Card className="text-sm text-muted-foreground">Primero completa tu perfil (estatura, peso y sexo) en «Perfil».</Card>
      ) : (
        <ComposicionCorporal
          pacienteId={uid}
          base={{ talla: p.estaturaCm, peso, sexo: p.sexo, edad: edadEnAnios(p.fechaNacimiento) }}
          // Peso y cintura también quedan en «Mi progreso».
          alGuardar={(pesoKg, cintura) => guardarMedida({ fecha: hoyISO(), pesoKg, ...(cintura ? { cinturaCm: Math.round(cintura) } : {}) })}
        />
      )}
      <p className="mt-8 text-xs text-muted-foreground">Las fotos se analizan en tu dispositivo y se guardan en privado: solo las ven tú y tu médico. Es una estimación para seguir tendencias; no sustituye una densitometría (DEXA).</p>
    </>
  );
}
