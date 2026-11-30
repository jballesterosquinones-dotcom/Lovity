"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Boton, Card } from "@/components/kit";
import { cambiarContrasena, mensajeError, sesionDesdeEnlace, useNube } from "@/lib/nube";

/** Destino del enlace "¿Olvidaste tu contraseña?": la sesión llega abierta en el enlace y aquí se elige otra contraseña. */
export default function NuevaContrasenaPage() {
  const nube = useNube();
  const router = useRouter();
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  // Mientras se abre la sesión que trae el enlace, no se muestra "enlace no válido".
  const [abriendo, setAbriendo] = useState(true);

  useEffect(() => {
    void sesionDesdeEnlace().finally(() => setAbriendo(false));
  }, []);

  return (
    <div className="mx-auto max-w-md px-5 py-14 md:py-20">
      <h1 className="font-heading text-3xl font-medium">Elige una contraseña nueva</h1>
      <Card className="mt-6">
        {abriendo || !nube.listo ? (
          <p className="text-sm text-muted-foreground">Verificando tu enlace…</p>
        ) : !nube.usuario ? (
          <p className="text-sm text-muted-foreground">El enlace ya no es válido. Vuelve a pedir uno desde “¿Olvidaste tu contraseña?”.</p>
        ) : (
          <form
            className="space-y-4"
            onSubmit={async (e) => {
              e.preventDefault();
              setError(null);
              setCargando(true);
              try {
                await cambiarContrasena(contrasena);
                router.replace("/entrar");
              } catch (err) {
                setError(mensajeError(err));
              } finally {
                setCargando(false);
              }
            }}
          >
            <label className="block">
              <span className="text-sm font-medium">Contraseña nueva</span>
              <input
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                className="mt-1.5 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
              />
            </label>
            {error && <p className="text-sm text-risk">{error}</p>}
            <Boton type="submit" className="w-full" disabled={cargando || !nube.usuario}>
              {cargando ? "Un momento…" : "Guardar contraseña"}
            </Boton>
          </form>
        )}
      </Card>
    </div>
  );
}
