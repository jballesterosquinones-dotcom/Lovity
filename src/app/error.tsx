"use client";

import { useEffect } from "react";
import { Boton } from "@/components/kit";

/** Pantalla propia cuando algo falla al mostrar una página: en español y con forma de reintentar. */
export default function ErrorDePantalla({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("pantalla", error instanceof Error ? error.message : error);
  }, [error]);

  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5 py-16 text-center">
      <div className="max-w-md">
        <h1 className="font-heading text-3xl font-medium text-bordeaux">Algo falló al cargar esta pantalla</h1>
        <p className="mt-3 text-muted-foreground">Intenta de nuevo. Si sigue igual, revisa tu conexión o vuelve en unos minutos.</p>
        <Boton className="mt-8" onClick={() => retry()}>
          Reintentar
        </Boton>
      </div>
    </main>
  );
}
