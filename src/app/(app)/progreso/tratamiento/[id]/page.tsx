"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { Card, Cargando, PageHeader } from "@/components/kit";
import { SeguimientoTratamiento } from "@/components/progreso/seguimiento-tratamiento";
import { useDatos } from "@/lib/store";

/** Seguimiento completo de un tratamiento (péptido o suplemento) registrado en Mi progreso. */
export default function TratamientoPage() {
  const { id } = useParams<{ id: string }>();
  const datos = useDatos();
  if (!datos) return <Cargando />;
  const t = datos.registro?.tratamientos.find((x) => x.id === id);
  if (!t || !datos.perfil)
    return (
      <>
        <Link href="/progreso#tratamientos" className="mb-4 inline-flex items-center gap-1.5 text-sm font-medium text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" aria-hidden /> Mi progreso
        </Link>
        <PageHeader eyebrow="Seguimiento de tu tratamiento" title="No encontramos este tratamiento" />
        <Card>
          <p className="text-sm text-muted-foreground">Puede que lo hayas borrado. Vuelve a Mi progreso para ver tus tratamientos.</p>
        </Card>
      </>
    );
  return <SeguimientoTratamiento datos={datos} t={t} />;
}
