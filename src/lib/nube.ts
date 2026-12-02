"use client";

import { useSyncExternalStore } from "react";
import { createBrowserClient } from "@supabase/ssr";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { fusionarDatos } from "@/lib/fusion";
import { alCambiarDatos, borrarTodo, leerDatos, reemplazarDesdeNube } from "@/lib/store";
import type { Datos } from "@/lib/tipos";

/** Version of the privacy notice the person accepted. Bump when /privacidad changes materially. */
export const VERSION_AVISO = "2026-09-26";

export type EstadoNube = {
  listo: boolean;
  usuario: { uid: string; correo: string | null; nombre: string | null } | null;
  /** Ya se descargaron (o subieron) los datos de la persona: hasta entonces la app no debe mostrar nada. */
  cargado: boolean;
  sincronizando: boolean;
  ultimaSync: number | null;
  error: string | null;
};

let estado: EstadoNube = { listo: false, usuario: null, cargado: false, sincronizando: false, ultimaSync: null, error: null };
const oyentes = new Set<() => void>();
const set = (parcial: Partial<EstadoNube>) => {
  estado = { ...estado, ...parcial };
  oyentes.forEach((o) => o());
};

let supabase: SupabaseClient | null = null;
let iniciado = false;
let temporizador: ReturnType<typeof setTimeout> | null = null;

// Marca de cambios locales que aún no llegan a la nube: "uid:sello" del último cambio.
// Evita que una copia vieja de la nube pise lo último que la persona guardó en este dispositivo.
// Solo la borra la subida que llevó ese mismo cambio: si llegó otro cambio mientras subía, la marca se queda.
const KEY_PENDIENTE = "saludplus:pendiente";
const leerMarca = () => {
  try {
    return localStorage.getItem(KEY_PENDIENTE);
  } catch {
    return null;
  }
};
const escribirMarca = (valor: string | null) => {
  try {
    if (valor) localStorage.setItem(KEY_PENDIENTE, valor);
    else localStorage.removeItem(KEY_PENDIENTE);
  } catch {
    // Sin almacenamiento: seguimos sin la marca.
  }
};
/**
 * Si hay cambios de esta persona sin subir. Acepta la marca antigua (solo el uid) y "?", que es un cambio hecho
 * antes de reconocer la sesión: los datos locales son de quien la tenía abierta, porque cerrar sesión los borra.
 */
const pendienteDe = (uid: string) => {
  const dueno = leerMarca()?.split(":")[0];
  // Un borrado total ("perfil" nulo) también es un cambio pendiente si lo hizo esta misma persona.
  return dueno === uid || (dueno === "?" && !!leerDatos().perfil);
};
let contadorCambios = 0;

// Versión del expediente de la nube con la que este dispositivo está al día (la última que descargó o subió).
// Si al arrancar con cambios pendientes la nube tiene otra versión, otro dispositivo escribió: hay que fusionar.
const KEY_VERSION = "saludplus:nube-version";
const leerVersion = () => {
  try {
    return localStorage.getItem(KEY_VERSION);
  } catch {
    return null;
  }
};
const escribirVersion = (v: string | null) => {
  try {
    if (v) localStorage.setItem(KEY_VERSION, v);
    else localStorage.removeItem(KEY_VERSION);
  } catch {
    // Sin almacenamiento: la próxima vez se fusionará por si acaso.
  }
};
const nuevaVersion = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;

/** Cliente de Supabase del navegador (sesión compartida con el resto de la app). */
export function cliente() {
  supabase ??= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!);
  return supabase;
}

/** El JSON de Postgres no guarda `undefined`; un viaje por JSON quita esos campos. */
const limpio = (d: Datos) => JSON.parse(JSON.stringify(d)) as Datos;

// Las subidas van en fila, una tras otra, y cada una lleva los datos más recientes al momento de salir:
// así una subida vieja nunca puede terminar después de una nueva y pisarla en la nube.
let cola: Promise<void> = Promise.resolve();

/** Sube los datos locales. Resuelve `true` si llegaron a la nube; nunca lanza. */
function subir(uid: string): Promise<boolean> {
  const tarea = cola.then(() => subirAhora(uid));
  cola = tarea.then(
    () => {},
    () => {},
  );
  return tarea;
}

async function subirAhora(uid: string): Promise<boolean> {
  // Marca y datos se leen juntos: esta subida lleva exactamente los cambios hasta esta marca.
  const marca = leerMarca();
  const datos = limpio(leerDatos());
  const version = nuevaVersion();
  set({ sincronizando: true, error: null });
  const { error } = await cliente()
    .from("expedientes")
    .upsert({
      user_id: uid,
      perfil: datos.perfil,
      habitos: datos.habitos,
      mediciones: datos.mediciones ?? [],
      menu: datos.menu,
      entrenamiento: datos.entrenamiento,
      registro: datos.registro,
      consentimiento: { acepto: true, version: VERSION_AVISO, fecha: consentimientoLocal() ?? new Date().toISOString() },
      version,
      actualizado: new Date().toISOString(),
    });
  if (error) {
    // El mensaje de Supabase es técnico y en inglés; lo capturado sigue en este dispositivo.
    set({ sincronizando: false, error: "No se pudo guardar en la nube: revisa tu conexión. Lo que capturaste sigue guardado en este dispositivo y se subirá con tu siguiente cambio." });
    return false;
  }
  escribirVersion(version);
  if (leerMarca() === marca) escribirMarca(null);
  set({ sincronizando: false, ultimaSync: Date.now() });
  return true;
}

/** Sube de inmediato lo que esté esperando (al cerrar o esconder la app). */
function subirPendienteAhora() {
  const u = estado.usuario;
  if (!u || !temporizador) return;
  clearTimeout(temporizador);
  temporizador = null;
  void subir(u.uid);
}

type Expediente = Datos & { version: string | null };

/** Descarga el expediente y concilia con lo que haya en este dispositivo. */
async function alIniciarSesion(user: User) {
  set({ sincronizando: true });
  try {
    const { data: d, error } = await cliente().from("expedientes").select("perfil, habitos, mediciones, menu, entrenamiento, registro, version").eq("user_id", user.id).maybeSingle<Expediente>();
    if (error) throw error;
    const enNube = (): Datos => ({ perfil: d!.perfil ?? null, habitos: d!.habitos ?? null, mediciones: d!.mediciones ?? [], menu: d!.menu ?? null, entrenamiento: d!.entrenamiento ?? null, registro: d!.registro ?? null });
    if (pendienteDe(user.id)) {
      // Cambios de esta persona que no alcanzaron a subir. Si nadie más escribió en la nube desde la última vez
      // que este dispositivo estuvo al día, ganan tal cual; si otro dispositivo escribió, se fusionan.
      if (d && typeof d.version === "string" && d.version !== leerVersion()) reemplazarDesdeNube(fusionarDatos(leerDatos(), enNube()));
      await subir(user.id);
    } else if (d) {
      reemplazarDesdeNube(enNube());
      escribirVersion(typeof d.version === "string" ? d.version : null);
      set({ sincronizando: false, ultimaSync: Date.now() });
    } else if (leerDatos().perfil && leerMarca()?.startsWith("?")) {
      // Cuenta nueva con datos capturados en este dispositivo antes de reconocer la sesión: pasan a su cuenta.
      await subir(user.id);
    } else {
      // Cuenta nueva: se empieza en limpio (lo que hubiera en el navegador era de otra sesión).
      borrarTodo();
      escribirMarca(null);
      set({ sincronizando: false });
    }
  } catch {
    set({ sincronizando: false, error: "No pudimos leer tus datos de la nube. Revisa tu conexión y recarga la página." });
  } finally {
    set({ cargado: true });
  }
}

/** Starts auth listening and two-way sync. Safe to call many times. */
export function iniciarNube() {
  if (iniciado || typeof window === "undefined") return;
  iniciado = true;

  cliente().auth.onAuthStateChange((_evento, sesion) => {
    const user = sesion?.user ?? null;
    const anterior = estado.usuario?.uid ?? null;
    // Al renovar el token llega el mismo usuario: no hay nada que volver a sincronizar.
    if (estado.listo && anterior === (user?.id ?? null)) return;
    set({
      listo: true,
      usuario: user ? { uid: user.id, correo: user.email ?? null, nombre: (user.user_metadata?.full_name as string | undefined) ?? null } : null,
      cargado: !user,
    });
    if (!user) {
      // La sesión terminó fuera de "Cerrar sesión" (token revocado, cuenta eliminada): en un equipo
      // compartido no deben quedar datos de salud en el navegador.
      if (anterior) {
        escribirMarca(null);
        escribirVersion(null);
        borrarTodo();
      }
      return;
    }
    // Supabase recomienda no esperar otras llamadas dentro de este aviso: la sincronización corre aparte.
    setTimeout(() => void alIniciarSesion(user), 0);
  });

  // Con sesión iniciada, cada cambio local se sube a los 800 ms.
  alCambiarDatos(() => {
    const u = estado.usuario;
    // Si la sesión aún no termina de reconocerse, el cambio queda marcado y se sube en cuanto se reconozca.
    if (!u && !estado.listo) escribirMarca(`?:${Date.now()}-${++contadorCambios}`);
    if (!u) return;
    escribirMarca(`${u.uid}:${Date.now()}-${++contadorCambios}`);
    if (temporizador) clearTimeout(temporizador);
    temporizador = setTimeout(() => {
      temporizador = null;
      void subir(u.uid);
    }, 800);
  });

  // Si la persona cierra o esconde la app, no esperamos: subimos ya.
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") subirPendienteAhora();
  });
  window.addEventListener("pagehide", subirPendienteAhora);
}

export function useNube(): EstadoNube {
  return useSyncExternalStore(
    (l) => {
      oyentes.add(l);
      return () => oyentes.delete(l);
    },
    () => estado,
    () => estado,
  );
}

// ---------------------------------------------------------------- Consent (stored before creating the account)

const KEY_CONSENTIMIENTO = "saludplus:consentimiento";

export function consentimientoLocal(): string | null {
  try {
    return localStorage.getItem(KEY_CONSENTIMIENTO);
  } catch {
    return null;
  }
}

export function guardarConsentimiento(acepta: boolean) {
  try {
    if (acepta) localStorage.setItem(KEY_CONSENTIMIENTO, new Date().toISOString());
    else localStorage.removeItem(KEY_CONSENTIMIENTO);
  } catch {
    // Ignore: consent is also recorded in the cloud record.
  }
}

// ---------------------------------------------------------------- Auth actions

const MENSAJES: Record<string, string> = {
  invalid_credentials: "Correo o contraseña incorrectos.",
  email_address_invalid: "El correo no es válido.",
  user_already_exists: "Ya existe una cuenta con ese correo. Inicia sesión.",
  email_exists: "Ya existe una cuenta con ese correo. Inicia sesión.",
  weak_password: "La contraseña debe tener al menos 6 caracteres.",
  email_not_confirmed: "Confirma tu correo con el enlace que te enviamos antes de iniciar sesión.",
  confirmar_correo: "¡Listo! Te enviamos un correo para confirmar tu cuenta. Ábrelo y continúa desde el enlace; si no lo ves, revisa tu carpeta de spam.",
  provider_disabled: "El acceso con Google estará disponible muy pronto. Por ahora entra con tu correo y contraseña.",
  validation_failed: "Este método de acceso aún no está habilitado.",
  over_request_rate_limit: "Demasiados intentos. Espera unos minutos.",
  over_email_send_rate_limit: "Ya enviamos varios correos. Espera unos minutos antes de pedir otro.",
  requiere_sesion_reciente: "Por seguridad, cierra sesión y vuelve a entrar antes de eliminar tu cuenta.",
  cuenta_medico: "Tu cuenta de médico solo la puede dar de baja Dirección, para conservar los expedientes de tus pacientes. Escríbele a Dirección si quieres darte de baja.",
  sin_conexion: "Sin conexión. Revisa tu internet e intenta de nuevo.",
  eliminar_fallo: "No se pudo eliminar la cuenta. Intenta de nuevo en un momento.",
};

export function mensajeError(e: unknown): string {
  const code = typeof e === "object" && e && "code" in e ? String((e as { code: string }).code) : "";
  return MENSAJES[code] ?? "Algo salió mal. Intenta de nuevo.";
}

/** Lanza el error de Supabase (con su `code`) para que `mensajeError` lo traduzca. */
const comprobar = <T extends { error: unknown }>(r: T) => {
  if (r.error) throw r.error;
  return r;
};

/** Ruta interna a la que vuelve la persona después de entrar con Google o de un enlace por correo. */
const regreso = (ruta: string) => `${window.location.origin}${ruta}`;

export async function entrarConGoogle() {
  // Si Google aún no está activado en Supabase, se avisa aquí en lugar de mandar a la página de error del proveedor.
  const ajustes = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! } })
    .then((r) => r.json() as Promise<{ external?: { google?: boolean } }>)
    .catch(() => null);
  if (ajustes && !ajustes.external?.google) throw { code: "provider_disabled" };
  const siguiente = new URLSearchParams(window.location.search).get("siguiente") ?? "";
  comprobar(await cliente().auth.signInWithOAuth({ provider: "google", options: { redirectTo: regreso(`/entrar${siguiente ? `?siguiente=${encodeURIComponent(siguiente)}` : ""}`) } }));
}

/** Si el acceso con Google está activado en Supabase (para no mostrar un botón que solo daría error). */
export async function googleActivo() {
  const ajustes = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY! } })
    .then((r) => r.json() as Promise<{ external?: { google?: boolean } }>)
    .catch(() => null);
  return !!ajustes?.external?.google;
}

export async function entrarConCorreo(correo: string, contrasena: string) {
  comprobar(await cliente().auth.signInWithPassword({ email: correo, password: contrasena }));
}

/**
 * Crea la cuenta. `datos` se guarda en el perfil del usuario y lo usa el correo de confirmación
 * (por ejemplo, el resumen del plan que la persona está contratando).
 */
export async function crearCuenta(correo: string, contrasena: string, datos?: Record<string, string>) {
  // El enlace de confirmación conserva a dónde iba la persona (p. ej. el plan que estaba contratando).
  const siguiente = new URLSearchParams(window.location.search).get("siguiente") ?? "";
  const destino = `/entrar?modo=entrar${siguiente ? `&siguiente=${encodeURIComponent(siguiente)}` : ""}`;
  const { data } = comprobar(await cliente().auth.signUp({ email: correo, password: contrasena, options: { emailRedirectTo: regreso(destino), data: datos } }));
  // Si el proyecto exige confirmar el correo, la cuenta se crea sin sesión hasta abrir el enlace.
  if (!data.session) throw { code: "confirmar_correo" };
}

export async function recuperarContrasena(correo: string) {
  comprobar(await cliente().auth.resetPasswordForEmail(correo, { redirectTo: regreso("/entrar/nueva-contrasena") }));
}

/**
 * Los enlaces que genera el panel de administración (activación de médicos) traen la sesión en el fragmento de la
 * URL (#access_token=…), que el cliente no lee solo. Si el fragmento existe, abre esa sesión y lo quita de la barra.
 * Devuelve true si abrió una sesión.
 */
export async function sesionDesdeEnlace(): Promise<boolean> {
  if (typeof window === "undefined" || !window.location.hash.includes("access_token")) return false;
  const params = new URLSearchParams(window.location.hash.slice(1));
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  window.history.replaceState(null, "", window.location.pathname + window.location.search);
  if (!access_token || !refresh_token) return false;
  const { error } = await cliente().auth.setSession({ access_token, refresh_token });
  return !error;
}

/** Cambia la contraseña de la sesión abierta por el enlace de recuperación. */
export async function cambiarContrasena(contrasena: string) {
  comprobar(await cliente().auth.updateUser({ password: contrasena }));
}

export type SolicitudEspecialista = {
  nombre: string;
  especialidad: string;
  cedula: string;
  certificacion: string;
  municipio: string;
  domicilio: string;
  modalidad: string;
  whatsapp: string;
  correo: string;
  sitio: string;
  costo: string;
  descripcion: string;
  enfoques: string[];
  experiencia: number;
  idiomas: string[];
  agenda: string;
};

/**
 * Guarda la solicitud de un especialista para aparecer en el directorio (no requiere cuenta). Solo se puede crear:
 * nadie puede leerla desde la app; se revisa en el panel de Supabase antes de publicar el perfil.
 */
export async function enviarSolicitudEspecialista(s: SolicitudEspecialista) {
  comprobar(await cliente().from("solicitudes_especialistas").insert({ ...s, acepto: true }));
}

/** Token de la sesión actual, para que el servidor verifique quién hace la petición. */
export async function tokenDeSesion(): Promise<string | null> {
  const { data } = await cliente().auth.getSession();
  return data.session?.access_token ?? null;
}

/**
 * Cierra sesión y borra los datos de este dispositivo (quedan en la nube), por si es un equipo compartido.
 * Si hay cambios que no se pudieron subir, no cierra: lanza un error para que la persona no los pierda.
 */
export async function cerrarSesion() {
  const u = estado.usuario;
  if (u && (temporizador || pendienteDe(u.uid))) {
    if (temporizador) clearTimeout(temporizador);
    temporizador = null;
    if (!(await subir(u.uid))) throw new Error("Tus últimos cambios aún no se guardan en la nube. Revisa tu conexión e intenta de nuevo.");
  }
  await cliente().auth.signOut();
  escribirMarca(null);
  escribirVersion(null);
  borrarTodo();
}

/** Borra el expediente en la nube, la cuenta y los datos de este dispositivo (derecho de cancelación). */
export async function eliminarCuenta() {
  const { data } = await cliente().auth.getUser();
  const user = data.user;
  if (!user) return;
  // Se exige una sesión reciente antes de tocar el expediente, como protección si el equipo quedó abierto.
  if (!user.last_sign_in_at || Date.now() - Date.parse(user.last_sign_in_at) > 4 * 60_000) throw { code: "requiere_sesion_reciente" };
  if (temporizador) clearTimeout(temporizador);
  temporizador = null;
  const token = await tokenDeSesion();
  const r = await fetch("/api/cuenta", { method: "DELETE", headers: { authorization: `Bearer ${token}` } }).catch(() => null);
  if (!r) throw { code: "sin_conexion" };
  if (!r.ok) {
    const { code } = (await r.json().catch(() => ({}))) as { code?: string };
    throw { code: code ?? "eliminar_fallo" };
  }
  escribirMarca(null);
  escribirVersion(null);
  borrarTodo();
  await cliente().auth.signOut();
}
