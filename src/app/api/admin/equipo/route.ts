import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { usuarioDeSesion } from "@/lib/ia-servidor";

/**
 * Alta de un integrante del equipo (solo Dirección). Si el correo no tiene cuenta, la crea y devuelve un enlace de
 * activación de un solo uso para que elija su contraseña (también puede entrar con Google si su correo es de Google).
 */

const ROLES = ["direccion", "ventas", "almacen", "contabilidad", "marketing"];
const texto = (x: unknown, min: number, max: number) => (typeof x === "string" && x.trim().length >= min && x.trim().length <= max ? x.trim() : null);

async function buscarUsuario(admin: SupabaseClient, correo: string) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    const encontrado = data.users.find((u) => u.email?.toLowerCase() === correo);
    if (encontrado || data.users.length < 1000) return encontrado ?? null;
  }
  return null;
}

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!uid) return Response.json({ error: "Sesión no válida." }, { status: 401 });
  if (!url || !servicio) return Response.json({ error: "El servidor no está configurado." }, { status: 503 });
  const admin = createClient(url, servicio, { auth: { persistSession: false } });

  const { data: yo } = await admin.from("equipo").select("rol").eq("user_id", uid).eq("activo", true).maybeSingle<{ rol: string }>();
  if (yo?.rol !== "direccion") return Response.json({ error: "Solo Dirección puede dar de alta al equipo." }, { status: 403 });

  const b = (await request.json().catch(() => ({}))) as { correo?: unknown; nombre?: unknown; rol?: unknown };
  const correo = texto(b.correo, 5, 120)?.toLowerCase();
  const nombre = texto(b.nombre, 2, 120);
  const rol = typeof b.rol === "string" && ROLES.includes(b.rol) ? b.rol : null;
  if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo) || !nombre || !rol) return Response.json({ error: "Completa nombre, correo y rol." }, { status: 400 });

  try {
    let usuario = await buscarUsuario(admin, correo);
    const nuevo = !usuario;
    if (!usuario) {
      const { data, error } = await admin.auth.admin.createUser({ email: correo, email_confirm: true, user_metadata: { full_name: nombre } });
      if (error) throw error;
      usuario = data.user;
    }
    const { error } = await admin.from("equipo").upsert({ user_id: usuario.id, nombre, rol, activo: true }, { onConflict: "user_id" });
    if (error) throw error;
    let enlace: string | null = null;
    if (nuevo) {
      const { data: link, error: errorLink } = await admin.auth.admin.generateLink({ type: "recovery", email: correo, options: { redirectTo: `${new URL(request.url).origin}/entrar/nueva-contrasena` } });
      if (errorLink) throw errorLink;
      enlace = link.properties.action_link;
    }
    return Response.json({ nuevo, enlace });
  } catch (e) {
    console.error("alta equipo", e instanceof Error ? e.message : e);
    return Response.json({ error: "No se pudo dar de alta al integrante." }, { status: 500 });
  }
}
