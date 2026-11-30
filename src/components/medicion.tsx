"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { tokenDeSesion } from "@/lib/nube";

/**
 * Medición propia del uso (sin servicios externos): registra cada vista de página y, mientras la pestaña está
 * visible, un latido cada 30 s para calcular el tiempo de uso. Usa un identificador anónimo del navegador; la sesión
 * se renueva tras 30 minutos sin actividad. Respeta "No rastrear" del navegador.
 */

const KEY_VISITANTE = "eleviamd:visitante";
const KEY_SESION = "eleviamd:sesion";
const INACTIVIDAD = 30 * 60_000;
const LATIDO = 30_000;

type Evento = { tipo: "vista" | "latido"; ruta: string; area: string; referente?: string; utm?: string; dispositivo: string; t: number };

const nuevoId = () => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`);

function guardado(clave: string, almacen: Storage): string | null {
  try {
    return almacen.getItem(clave);
  } catch {
    return null;
  }
}
function guardar(clave: string, valor: string, almacen: Storage) {
  try {
    almacen.setItem(clave, valor);
  } catch {
    // Sin almacenamiento: el identificador vive solo en esta visita.
  }
}

let visitante: string | null = null;
function idVisitante() {
  visitante ??= guardado(KEY_VISITANTE, localStorage) ?? nuevoId();
  guardar(KEY_VISITANTE, visitante, localStorage);
  return visitante;
}

/** Sesión: se conserva mientras haya actividad en los últimos 30 minutos. */
function idSesion() {
  const crudo = guardado(KEY_SESION, sessionStorage);
  const [id, ultima] = crudo?.split("|") ?? [];
  const vigente = id && Date.now() - Number(ultima) < INACTIVIDAD ? id : nuevoId();
  guardar(KEY_SESION, `${vigente}|${Date.now()}`, sessionStorage);
  return vigente;
}

const area = (ruta: string) =>
  ruta === "/" ? "landing" : ruta.startsWith("/medico") ? "medico" : ruta.startsWith("/admin") ? "admin" : /^\/(entrar|privacidad|profesionales)/.test(ruta) ? "publico" : "app";

const dispositivo = () => (window.innerWidth < 640 ? "movil" : window.innerWidth < 1024 ? "tableta" : "escritorio");

// Origen publicitario: primer y último toque con utm o identificador de clic de Meta, Google o TikTok.
// Viaja con la solicitud de la landing para atribuirla a su campaña. Solo campos de esta lista, nunca datos de salud.
const KEY_ORIGEN = "eleviamd:origen";
const CAMPOS_ORIGEN = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "ttclid"] as const;
type Toque = Partial<Record<(typeof CAMPOS_ORIGEN)[number], string>> & { fecha: string };

function registrarOrigen(params: URLSearchParams) {
  const toque: Toque = { fecha: new Date().toISOString() };
  for (const k of CAMPOS_ORIGEN) {
    const v = params.get(k)?.trim().slice(0, 200);
    if (v) toque[k] = v;
  }
  if (Object.keys(toque).length === 1) return;
  let previo: { primero?: Toque } = {};
  try {
    previo = JSON.parse(guardado(KEY_ORIGEN, localStorage) ?? "{}");
  } catch {}
  guardar(KEY_ORIGEN, JSON.stringify({ primero: previo.primero ?? toque, ultimo: toque }), localStorage);
}

/** Origen guardado de este navegador, para adjuntarlo a la solicitud de evaluación. */
export function origenDelVisitante() {
  if (navigator.doNotTrack === "1") return "{}";
  try {
    return JSON.stringify({ ...JSON.parse(guardado(KEY_ORIGEN, localStorage) ?? "{}"), visitante: idVisitante() });
  } catch {
    return "{}";
  }
}

let cola: Evento[] = [];
async function enviar(final = false) {
  if (!cola.length) return;
  const eventos = cola.splice(0, 20);
  const cuerpo = JSON.stringify({ visitante: idVisitante(), sesion: idSesion(), token: await tokenDeSesion().catch(() => null), eventos });
  if (final && navigator.sendBeacon) navigator.sendBeacon("/api/uso", new Blob([cuerpo], { type: "application/json" }));
  else void fetch("/api/uso", { method: "POST", body: cuerpo, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
}

export function Medicion() {
  const ruta = usePathname();

  useEffect(() => {
    if (navigator.doNotTrack === "1") return;
    const params = new URLSearchParams(window.location.search);
    registrarOrigen(params);
    const utm =["utm_source", "utm_medium", "utm_campaign"].map((k) => params.get(k)).filter(Boolean).join(" / ");
    const externo = document.referrer && !document.referrer.startsWith(window.location.origin) ? new URL(document.referrer).hostname : undefined;
    cola.push({ tipo: "vista", ruta, area: area(ruta), referente: externo, utm: utm || undefined, dispositivo: dispositivo(), t: Date.now() });
    void enviar();

    const latido = setInterval(() => {
      if (document.visibilityState !== "visible") return;
      cola.push({ tipo: "latido", ruta, area: area(ruta), dispositivo: dispositivo(), t: Date.now() });
      void enviar();
    }, LATIDO);
    const alOcultar = () => document.visibilityState === "hidden" && void enviar(true);
    document.addEventListener("visibilitychange", alOcultar);
    return () => {
      clearInterval(latido);
      document.removeEventListener("visibilitychange", alOcultar);
      cola = cola.filter((e) => e.tipo === "vista");
    };
  }, [ruta]);

  return null;
}
