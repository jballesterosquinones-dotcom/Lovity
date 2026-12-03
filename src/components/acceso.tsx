"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Boton, Card } from "@/components/kit";
import {
  consentimientoLocal,
  crearCuenta,
  entrarConCorreo,
  entrarConGoogle,
  googleActivo,
  guardarConsentimiento,
  mensajeError,
  recuperarContrasena,
} from "@/lib/nube";

type Modo = "entrar" | "crear";

/**
 * Formulario de acceso: consentimiento expreso, Google (solo si está activado) o correo y contraseña.
 * El modo lo controla la página (`modo` + `alCambiarModo`); sin ellos, el formulario lo maneja solo.
 */
export function Acceso({
  modoInicial = "crear",
  modo: modoControlado,
  alCambiarModo,
  datosRegistro,
  soloEntrar = false,
}: {
  modoInicial?: Modo;
  modo?: Modo;
  alCambiarModo?: (m: Modo) => void;
  /** Se guardan en la cuenta nueva y aparecen en el correo de confirmación. */
  datosRegistro?: Record<string, string>;
  /** Acceso de especialistas: solo iniciar sesión con usuario y contraseña (sin crear cuenta ni Google). */
  soloEntrar?: boolean;
}) {
  const [acepta, setAcepta] = useState(() => !!consentimientoLocal());
  const [modoPropio, setModoPropio] = useState<Modo>(modoInicial);
  const modo = modoControlado ?? modoPropio;
  const cambiarModo = (m: Modo) => {
    setError(null);
    setAviso(null);
    if (alCambiarModo) alCambiarModo(m);
    else setModoPropio(m);
  };
  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [cargando, setCargando] = useState(false);
  const [google, setGoogle] = useState(false);
  const crear = modo === "crear";

  useEffect(() => {
    let vigente = true;
    void googleActivo().then((g) => vigente && setGoogle(g));
    return () => {
      vigente = false;
    };
  }, []);

  async function correr(fn: () => Promise<void>) {
    setError(null);
    setAviso(null);
    setCargando(true);
    try {
      await fn();
    } catch (e) {
      const texto = mensajeError(e);
      // Que la cuenta quede pendiente de confirmar es un paso normal, no un error.
      if ((e as { code?: string })?.code === "confirmar_correo") setAviso(texto);
      else setError(texto);
    } finally {
      setCargando(false);
    }
  }

  const casillaConsentimiento = (
      <div className="flex items-start gap-3 rounded-xl bg-muted/50 p-3 text-sm">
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
          He leído el{" "}
          <Link href="/privacidad" className="font-semibold text-primary underline-offset-2 hover:underline">
            aviso de privacidad
          </Link>{" "}
          y doy mi <strong>consentimiento expreso</strong> para que mis datos de salud se guarden en mi cuenta.
        </label>
      </div>
  );

  return (
    <Card>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          correr(() => (crear ? crearCuenta(correo.trim(), contrasena, datosRegistro) : entrarConCorreo(correo.trim(), contrasena)));
        }}
      >
        <label className="block">
          <span className="text-sm font-medium">Correo electrónico</span>
          <input type="email" required autoComplete="email" className={INPUT} value={correo} onChange={(e) => setCorreo(e.target.value)} />
        </label>
        <label className="block">
          <span className="text-sm font-medium">{crear ? "Crea una contraseña" : "Contraseña"}</span>
          <input
            type="password"
            required
            minLength={6}
            autoComplete={crear ? "new-password" : "current-password"}
            className={INPUT}
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
          />
          {crear && <span className="mt-1 block text-xs text-muted-foreground">Mínimo 6 caracteres.</span>}
        </label>

        {crear && casillaConsentimiento}

        {error && <p className="text-sm text-risk">{error}</p>}
        {aviso && <p className="rounded-xl bg-ok-soft/50 p-3 text-sm text-ok">{aviso}</p>}

        <Boton type="submit" className="w-full" disabled={(crear && !acepta) || cargando}>
          {cargando ? "Un momento…" : crear ? "Crear mi cuenta" : "Iniciar sesión"}
        </Boton>

        {!crear && (
          <button
            type="button"
            className="block w-full text-center text-sm text-muted-foreground hover:text-foreground"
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
      </form>

      {google && !soloEntrar && (
        <div className="mt-5 space-y-4">
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" /> o <span className="h-px flex-1 bg-border" />
          </div>
          {!crear && casillaConsentimiento}
          <Boton variant="secondary" className="w-full" disabled={!acepta || cargando} onClick={() => correr(entrarConGoogle)}>
            <svg className="size-4" viewBox="0 0 24 24" aria-hidden>
              <path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.6 5.6 0 0 1-2.4 3.6v3h3.9c2.2-2.1 3.5-5.1 3.5-8.8Z" />
              <path fill="#34A853" d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.3v3.1A12 12 0 0 0 12 24Z" />
              <path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6h-4a12 12 0 0 0 0 10.8l4-3.1Z" />
              <path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.3 6.6l4 3.1c.9-2.9 3.6-4.9 6.7-4.9Z" />
            </svg>
            Continuar con Google
          </Boton>
        </div>
      )}

      {!soloEntrar && (
      <p className="mt-6 border-t pt-5 text-center text-sm text-muted-foreground">
        {crear ? "¿Ya tienes cuenta? " : "¿Es tu primera vez? "}
        <button type="button" className="font-semibold text-primary hover:underline" onClick={() => cambiarModo(crear ? "entrar" : "crear")}>
          {crear ? "Inicia sesión" : "Crea tu cuenta"}
        </button>
      </p>
      )}
    </Card>
  );
}

const INPUT =
  "mt-1.5 w-full rounded-xl border border-input bg-card px-3.5 py-2.5 text-base outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 disabled:opacity-60";
