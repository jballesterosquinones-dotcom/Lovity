"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut } from "lucide-react";
import { cerrarSesion, mensajeError, useNube } from "@/lib/nube";
import { cn } from "@/lib/utils";

/**
 * Cerrar sesión, visible en el menú lateral (`lateral`) y en la barra superior del celular (`icono`).
 * Pide confirmación; si hay cambios sin subir a la nube, avisa en vez de perderlos.
 */
export function BotonCerrarSesion({ variante = "lateral" }: { variante?: "lateral" | "icono" }) {
  const nube = useNube();
  const router = useRouter();
  const [estado, setEstado] = useState<"listo" | "confirmar" | "saliendo">("listo");
  const [error, setError] = useState<string | null>(null);
  if (!nube.usuario) return null;

  const salir = async () => {
    setEstado("saliendo");
    setError(null);
    try {
      await cerrarSesion();
      router.push("/");
    } catch (e) {
      setError(mensajeError(e));
      setEstado("listo");
    }
  };

  if (variante === "icono")
    return (
      <button
        type="button"
        aria-label="Cerrar sesión"
        title="Cerrar sesión"
        onClick={() => (estado === "confirmar" ? void salir() : setEstado("confirmar"))}
        onBlur={() => estado === "confirmar" && setEstado("listo")}
        className={cn(
          "ml-1 flex h-9 shrink-0 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold ring-1 transition-colors",
          estado === "confirmar" ? "bg-sidebar-accent text-sidebar ring-sidebar-accent" : "bg-white/5 text-white ring-white/15 hover:bg-white/10",
        )}
      >
        <LogOut className="size-[18px]" aria-hidden />
        {estado === "confirmar" && <span>¿Salir?</span>}
      </button>
    );

  return (
    <div>
      {estado === "confirmar" ? (
        <div className="rounded-lg bg-white/[0.06] p-3 text-sm">
          <p className="text-white">¿Cerrar sesión en este dispositivo?</p>
          <div className="mt-2 flex gap-2">
            <button type="button" onClick={() => void salir()} className="rounded-lg bg-sidebar-accent px-3 py-1.5 text-xs font-semibold text-sidebar">
              Sí, salir
            </button>
            <button type="button" onClick={() => setEstado("listo")} className="rounded-lg px-3 py-1.5 text-xs font-semibold text-sidebar-foreground hover:text-white">
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          disabled={estado === "saliendo"}
          onClick={() => setEstado("confirmar")}
          className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-sidebar-foreground ring-1 ring-white/15 transition-colors hover:bg-white/[0.06] hover:text-white disabled:opacity-60"
        >
          <LogOut className="size-[18px]" aria-hidden />
          {estado === "saliendo" ? "Cerrando sesión…" : "Cerrar sesión"}
        </button>
      )}
      {error && <p className="mt-2 text-xs text-risk-soft">{error}</p>}
    </div>
  );
}
