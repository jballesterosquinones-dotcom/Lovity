"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CircleAlert, CircleCheck, LoaderCircle } from "lucide-react";
import { BotonLink, Card, Cargando, PageHeader } from "@/components/kit";
import { terminarConexionOura } from "@/lib/oura-cliente";

/** Oura regresa aquí después de que la persona da (o niega) su permiso. */
export default function ConexionOuraPage() {
  return (
    <Suspense fallback={<Cargando />}>
      <Conexion />
    </Suspense>
  );
}

function Conexion() {
  const params = useSearchParams();
  const router = useRouter();
  const [estado, setEstado] = useState<{ tipo: "conectando" | "listo" | "error"; texto?: string }>({ tipo: "conectando" });
  const iniciado = useRef(false);

  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;
    const codigo = params.get("code");
    const state = params.get("state");
    const negado = params.get("error");
    const terminar = async () => {
      if (negado || !codigo || !state)
        return setEstado({ tipo: "error", texto: negado === "access_denied" ? "No diste permiso en Oura, así que no se conectó nada." : "Oura no devolvió la autorización. Intenta de nuevo." });
      const error = await terminarConexionOura(codigo, state);
      if (error) return setEstado({ tipo: "error", texto: error });
      setEstado({ tipo: "listo" });
      setTimeout(() => router.replace("/progreso"), 1500);
    };
    void terminar();
  }, [params, router]);

  return (
    <>
      <PageHeader eyebrow="Mi progreso" title="Conectar anillo Oura" />
      <Card className="flex max-w-xl items-start gap-4">
        {estado.tipo === "conectando" && (
          <>
            <LoaderCircle className="mt-0.5 size-5 shrink-0 animate-spin text-primary" aria-hidden />
            <p role="status">Conectando tu anillo y leyendo tus últimas 8 semanas…</p>
          </>
        )}
        {estado.tipo === "listo" && (
          <>
            <CircleCheck className="mt-0.5 size-5 shrink-0 text-ok" aria-hidden />
            <p role="status">Listo: tu anillo Oura quedó conectado. Te llevamos a Mi progreso…</p>
          </>
        )}
        {estado.tipo === "error" && (
          <>
            <CircleAlert className="mt-0.5 size-5 shrink-0 text-risk" aria-hidden />
            <div>
              <p role="alert">{estado.texto}</p>
              <BotonLink href="/progreso#dispositivos" variant="secondary" className="mt-4">
                Volver a Mi progreso
              </BotonLink>
            </div>
          </>
        )}
      </Card>
    </>
  );
}
