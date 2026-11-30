"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";

/**
 * Aviso general cuando una carga o una acción falla sin que la pantalla lo maneje (promesas rechazadas sin `catch`).
 * Así la persona sabe que algo no se cargó o no se guardó, en lugar de ver un "Cargando" eterno o un botón que no hace nada.
 */
export function AvisoErrores() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout> | undefined;
    const alFallar = (e: PromiseRejectionEvent) => {
      // Cancelaciones a propósito (al salir de una pantalla o por tiempo límite propio) no son fallas para la persona.
      if (e.reason instanceof DOMException && e.reason.name === "AbortError") return;
      setVisible(true);
      clearTimeout(temporizador);
      temporizador = setTimeout(() => setVisible(false), 10_000);
    };
    window.addEventListener("unhandledrejection", alFallar);
    return () => {
      window.removeEventListener("unhandledrejection", alFallar);
      clearTimeout(temporizador);
    };
  }, []);

  if (!visible) return null;
  return (
    <div role="alert" className="fixed inset-x-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-[70] mx-auto flex max-w-md items-start gap-3 rounded-2xl border border-risk/30 bg-risk-soft px-4 py-3 text-sm text-risk shadow-lg md:bottom-6">
      <p className="flex-1">No se pudo cargar o guardar la información. Revisa tu conexión y vuelve a intentarlo; si sigue igual, recarga la página.</p>
      <button type="button" aria-label="Cerrar aviso" onClick={() => setVisible(false)} className="shrink-0">
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
