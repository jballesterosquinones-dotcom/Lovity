"use client";

import { useEffect, useRef, useState } from "react";
import { Send } from "lucide-react";
import { conversacion, enviarMensaje, escucharMensajes, marcarLeidos, ZONA, type Mensaje } from "@/lib/agenda";
import { cn } from "@/lib/utils";

/** Conversación paciente–médico en tiempo real. `yo` es el id de quien tiene la sesión abierta. */
export function Chat({ medicoId, pacienteId, yo, otro }: { medicoId: string; pacienteId: string; yo: string; otro: string }) {
  const [mensajes, setMensajes] = useState<Mensaje[] | null>(null);
  const [texto, setTexto] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const fondo = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let vigente = true;
    void conversacion(medicoId, pacienteId).then((m) => {
      if (vigente) setMensajes(m);
    });
    void marcarLeidos(medicoId, pacienteId);
    const dejar = escucharMensajes(medicoId, pacienteId, (m) => {
      setMensajes((prev) => (prev && !prev.some((x) => x.id === m.id) ? [...prev, m] : prev));
      if (m.autor_id !== yo) void marcarLeidos(medicoId, pacienteId);
    });
    return () => {
      vigente = false;
      dejar();
    };
  }, [medicoId, pacienteId, yo]);

  useEffect(() => {
    fondo.current?.scrollTo({ top: fondo.current.scrollHeight });
  }, [mensajes]);

  return (
    <div className="flex h-[26rem] flex-col rounded-2xl border bg-card shadow-card">
      <div ref={fondo} className="flex-1 space-y-2 overflow-y-auto p-5" aria-live="polite">
        {mensajes === null ? (
          <p className="text-sm text-muted-foreground">Cargando conversación…</p>
        ) : mensajes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Aún no hay mensajes. Escribe a {otro} para resolver dudas entre consultas.</p>
        ) : (
          mensajes.map((m) => {
            const mio = m.autor_id === yo;
            return (
              <div key={m.id} className={cn("flex", mio ? "justify-end" : "justify-start")}>
                <div className={cn("max-w-[80%] rounded-2xl px-4 py-2.5 text-sm", mio ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted")}>
                  <p className="whitespace-pre-wrap">{m.texto}</p>
                  <p className={cn("mt-1 text-[11px]", mio ? "text-primary-foreground/70" : "text-muted-foreground")}>
                    {new Date(m.creado).toLocaleString("es-MX", { timeZone: ZONA, day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}
                    {mio && m.leido ? " · Leído" : ""}
                  </p>
                </div>
              </div>
            );
          })
        )}
      </div>
      <form
        className="flex gap-2 border-t p-3"
        onSubmit={async (e) => {
          e.preventDefault();
          const limpio = texto.trim();
          if (!limpio) return;
          setError(null);
          setEnviando(true);
          try {
            await enviarMensaje(medicoId, pacienteId, yo, limpio);
            setTexto("");
          } catch {
            setError("No se pudo enviar. Revisa tu conexión.");
          } finally {
            setEnviando(false);
          }
        }}
      >
        <input
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          maxLength={2000}
          placeholder={`Escribe a ${otro}…`}
          aria-label="Mensaje"
          className="h-10 flex-1 rounded-xl border border-input bg-background px-3.5 text-sm outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
        />
        <button type="submit" disabled={enviando || !texto.trim()} aria-label="Enviar" className="grid size-10 place-items-center rounded-xl bg-primary text-primary-foreground disabled:opacity-50">
          <Send className="size-4" aria-hidden />
        </button>
      </form>
      {error && <p className="px-4 pb-3 text-sm text-risk">{error}</p>}
    </div>
  );
}
