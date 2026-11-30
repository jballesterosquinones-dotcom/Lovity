"use client";

import { useState } from "react";
import Link from "next/link";
import { Boton, Card } from "@/components/kit";
import {
  consentimientoLocal,
  crearCuenta,
  entrarConCorreo,
  entrarConGoogle,
  guardarConsentimiento,
  mensajeError,
  recuperarContrasena,
} from "@/lib/nube";
import { cn } from "@/lib/utils";

/** Formulario de acceso: consentimiento expreso, Google o correo y contraseña. */
export function Acceso({ modoInicial = "crear" }: { modoInicial?: "crear" | "entrar" }) {
  const [acepta, setAcepta] = useState(() => !!consentimientoLocal());
  const [modo, setModo] = useState<"entrar" | "crear">(modoInicial);
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);

  async function correr(fn: () => Promise<void>) {
    setError(null);
    setAviso(null);
    setCargando(true);
    try {
      await fn();
    } catch (e) {
      setError(mensajeError(e));
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="space-y-4">

      <Card>
        <div className="flex items-start gap-3 text-sm">
          <input
            id="consentimiento"
            type="checkbox"
            checked={acepta}
            onChange={(e) => {
              guardarConsentimiento(e.target.checked);
              setAcepta(e.target.checked);
            }}
            className="mt-0.5 size-5 shrink-0 cursor-pointer rounded-md accent-[var(--primary)]"
          />
          <label htmlFor="consentimiento" className="cursor-pointer">
            He leído el aviso de privacidad y doy mi <strong>consentimiento expreso</strong> para que mis datos de salud se guarden en mi cuenta con
            las finalidades que ahí se describen.
          </label>
        </div>
        <Link href="/privacidad" className="mt-2 ml-8 inline-block text-sm font-semibold text-primary underline-offset-2 hover:underline">
          Leer el aviso de privacidad
        </Link>

        <div className={cn("mt-6 space-y-4 transition-opacity", !acepta && "pointer-events-none opacity-40")} aria-disabled={!acepta}>
          <Boton variant="secondary" className="w-full" disabled={!acepta || cargando} onClick={() => correr(entrarConGoogle)}>
            <svg className="size-4" viewBox="0 0 24 24" aria-hidden>
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8Z" />
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
              <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
              <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
            </svg>
            Continuar con Google
          </Boton>

          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> o con tu correo <span className="h-px flex-1 bg-border" />
          </div>

          <form
            className="space-y-3"
            onSubmit={(e) => {
              e.preventDefault();
              correr(() => (modo === "crear" ? crearCuenta(correo.trim(), contrasena) : entrarConCorreo(correo.trim(), contrasena)));
            }}
          >
            <label className="block">
              <span className="text-sm font-medium">Correo electrónico</span>
              <input type="email" required autoComplete="email" className={INPUT} value={correo} onChange={(e) => setCorreo(e.target.value)} disabled={!acepta} />
            </label>
            <label className="block">
              <span className="text-sm font-medium">Contraseña</span>
              <input
                type="password"
                required
                minLength={6}
                autoComplete={modo === "crear" ? "new-password" : "current-password"}
                className={INPUT}
                value={contrasena}
                onChange={(e) => setContrasena(e.target.value)}
                disabled={!acepta}
              />
            </label>
            {error && <p className="text-sm text-risk">{error}</p>}
            {aviso && <p className="text-sm text-ok">{aviso}</p>}
            <Boton type="submit" className="w-full" disabled={!acepta || cargando}>
              {cargando ? "Un momento…" : modo === "crear" ? "Crear mi cuenta" : "Iniciar sesión"}
            </Boton>
          </form>

          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <button type="button" className="font-semibold text-primary" onClick={() => setModo(modo === "crear" ? "entrar" : "crear")}>
              {modo === "crear" ? "Ya tengo cuenta: iniciar sesión" : "No tengo cuenta: crear una"}
            </button>
            {modo === "entrar" && (
              <button
                type="button"
                className="text-muted-foreground hover:text-foreground"
                onClick={() =>
                  correo.trim()
                    ? correr(async () => {
                        await recuperarContrasena(correo.trim());
                        setAviso("Te enviamos un correo para restablecer tu contraseña.");
                      })
                    : setError("Escribe tu correo para enviarte el enlace.")
                }
              >
                ¿Olvidaste tu contraseña?
              </button>
            )}
          </div>
        </div>
      </Card>
    </div>
  );
}

const INPUT =
  "mt-1.5 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
