"use client";

import { useEffect, useState } from "react";
import { CircleAlert, RefreshCw } from "lucide-react";
import { Boton, Card } from "@/components/kit";
import { desconectarOura, iniciarConexionOura, ouraDisponible, sincronizarOura } from "@/lib/oura-cliente";
import type { ConexionDispositivo } from "@/lib/registro";

function haceCuanto(iso: string): string {
  const min = Math.round((Date.now() - Date.parse(iso)) / 60_000);
  if (min < 1) return "hace un momento";
  if (min < 60) return `hace ${min} min`;
  const h = Math.round(min / 60);
  if (h < 24) return `hace ${h} ${h === 1 ? "hora" : "horas"}`;
  const d = Math.round(h / 24);
  return `hace ${d} ${d === 1 ? "día" : "días"}`;
}

/** Anillo Oura: conectar, leer lo nuevo y desconectar. Al abrir Mi progreso lee lo nuevo por sí solo. */
export function Dispositivos({ oura }: { oura?: ConexionDispositivo }) {
  const [ocupado, setOcupado] = useState<"" | "conectar" | "leer" | "desconectar">("");
  const [mensaje, setMensaje] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const conectado = !!oura;

  useEffect(() => {
    if (!conectado) return;
    void sincronizarOura().then((r) => {
      if (r.error) setMensaje({ tipo: "error", texto: r.error });
    });
  }, [conectado]);

  if (!ouraDisponible) return null;

  const conectar = async () => {
    setOcupado("conectar");
    setMensaje(null);
    const error = await iniciarConexionOura();
    if (error) {
      setMensaje({ tipo: "error", texto: error });
      setOcupado("");
    }
  };
  const leer = async () => {
    setOcupado("leer");
    setMensaje(null);
    const r = await sincronizarOura({ forzar: true });
    setMensaje(r.error ? { tipo: "error", texto: r.error } : { tipo: "ok", texto: r.dias ? `Listo: ${r.dias} ${r.dias === 1 ? "día actualizado" : "días actualizados"}.` : "Listo: no hay datos nuevos." });
    setOcupado("");
  };
  const desconectar = async () => {
    if (!window.confirm("¿Desconectar tu anillo Oura? Los datos que ya se leyeron se conservan.")) return;
    setOcupado("desconectar");
    await desconectarOura();
    setMensaje({ tipo: "ok", texto: "Tu anillo se desconectó y retiramos el permiso en Oura." });
    setOcupado("");
  };

  return (
    <Card className="flex flex-col gap-5 sm:flex-row sm:items-start">
      <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-sidebar" aria-hidden>
        <span className="size-6 rounded-full border-[3px] border-white/90" />
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="font-semibold">Anillo Oura</h3>
        {!oura ? (
          <p className="mt-1 max-w-2xl text-sm leading-relaxed text-muted-foreground">
            Conéctalo y tus pasos, horas de sueño, pulso en reposo, recuperación y entrenamientos se registran solos cada día. Solo leemos resúmenes
            diarios (no tu ubicación ni tus datos de contacto) y puedes desconectarlo cuando quieras.
          </p>
        ) : oura.reconectar ? (
          <p className="mt-1 flex items-start gap-2 text-sm text-risk">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden /> La conexión dejó de funcionar (el permiso venció o se retiró). Vuelve a conectar tu anillo.
          </p>
        ) : (
          <p className="mt-1 text-sm text-muted-foreground">
            Conectado{oura.ultima ? ` · última lectura ${haceCuanto(oura.ultima)}` : ""}. Se actualiza solo cada vez que abres Mi progreso.
          </p>
        )}
        {mensaje && (
          <p role={mensaje.tipo === "error" ? "alert" : "status"} className={mensaje.tipo === "error" ? "mt-3 text-sm text-risk" : "mt-3 text-sm text-ok"}>
            {mensaje.texto}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {!oura || oura.reconectar ? (
            <Boton onClick={conectar} disabled={!!ocupado}>
              {ocupado === "conectar" ? "Abriendo Oura…" : oura ? "Volver a conectar" : "Conectar Oura"}
            </Boton>
          ) : (
            <Boton variant="secondary" onClick={leer} disabled={!!ocupado}>
              <RefreshCw className={ocupado === "leer" ? "size-4 animate-spin" : "size-4"} aria-hidden />
              {ocupado === "leer" ? "Actualizando…" : "Actualizar ahora"}
            </Boton>
          )}
          {oura && (
            <Boton variant="ghost" onClick={desconectar} disabled={!!ocupado}>
              Desconectar
            </Boton>
          )}
        </div>
      </div>
    </Card>
  );
}

const KEY_OCULTO = "saludplus:oura-inicio-oculto";

/**
 * Invitación compacta para Inicio: aparece si el anillo no está conectado (o dejó de funcionar), con opción de
 * ocultarla. Si ya está conectado no muestra nada, pero aprovecha para leer lo nuevo.
 */
export function ConectarOuraInicio({ oura }: { oura?: ConexionDispositivo }) {
  const [oculto, setOculto] = useState(() => {
    try {
      return localStorage.getItem(KEY_OCULTO) === "1";
    } catch {
      return false;
    }
  });
  const [abriendo, setAbriendo] = useState(false);
  const [error, setError] = useState("");
  const conectado = !!oura && !oura.reconectar;

  useEffect(() => {
    if (conectado) void sincronizarOura();
  }, [conectado]);

  if (!ouraDisponible || conectado || (oculto && !oura?.reconectar)) return null;

  const conectar = async () => {
    setAbriendo(true);
    setError("");
    const e = await iniciarConexionOura();
    if (e) {
      setError(e);
      setAbriendo(false);
    }
  };
  const ocultar = () => {
    try {
      localStorage.setItem(KEY_OCULTO, "1");
    } catch {
      // Sin almacenamiento: se oculta solo en esta visita.
    }
    setOculto(true);
  };

  return (
    <div className="flex flex-col gap-3 rounded-2xl border bg-card px-5 py-4 shadow-card sm:flex-row sm:items-center sm:gap-4 sm:px-6">
      <span className="flex min-w-0 flex-1 items-center gap-4">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-sidebar" aria-hidden>
          <span className="size-5 rounded-full border-[3px] border-white/90" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{oura?.reconectar ? "Tu anillo Oura se desconectó" : "Conecta tu anillo Oura"}</span>
          <span className="mt-0.5 block text-sm text-muted-foreground">
            {oura?.reconectar
              ? "El permiso venció o se retiró. Vuelve a conectarlo para seguir registrando tus datos solos."
              : "Tus pasos, sueño, pulso en reposo y entrenamientos se registran solos cada día."}
          </span>
          {error && (
            <span role="alert" className="mt-1 block text-sm text-risk">
              {error}
            </span>
          )}
        </span>
      </span>
      <span className="flex shrink-0 items-center justify-end gap-1">
        {!oura && (
          <Boton variant="ghost" onClick={ocultar}>
            Ahora no
          </Boton>
        )}
        <Boton onClick={conectar} disabled={abriendo}>
          {abriendo ? "Abriendo Oura…" : oura ? "Volver a conectar" : "Conectar"}
        </Boton>
      </span>
    </div>
  );
}
