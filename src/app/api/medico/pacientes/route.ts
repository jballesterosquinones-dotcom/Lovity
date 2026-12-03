import { randomInt } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { usuarioDeSesion } from "@/lib/ia-servidor";

/**
 * Alta de un paciente nuevo por parte de un especialista activo. Crea la cuenta con una contraseña generada
 * (se devuelve una sola vez para entregarla al paciente) y la vincula con el especialista. El especialista confirma
 * que el paciente le autorizó en consulta el acceso a su expediente y conoce el aviso de privacidad; el paciente
 * puede retirar la autorización desde «Mi médico». Si el correo ya tiene cuenta, no se vincula: el paciente debe
 * autorizar con el código del especialista.
 */

type Alta = { nombre?: unknown; correo?: unknown; telefono?: unknown; consentimiento?: unknown };

const texto = (x: unknown, min: number, max: number) => (typeof x === "string" && x.trim().length >= min && x.trim().length <= max ? x.trim() : null);

function contrasenaTemporal() {
  const letras = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bloque = () => Array.from({ length: 4 }, () => letras[randomInt(letras.length)]).join("");
  return `Lov-${bloque()}-${bloque()}`;
}

async function existeCorreo(admin: SupabaseClient, correo: string) {
  for (let page = 1; page <= 20; page++) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw error;
    if (data.users.some((u) => u.email?.toLowerCase() === correo)) return true;
    if (data.users.length < 1000) return false;
  }
  return false;
}

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!uid) return Response.json({ error: "Sesión no válida." }, { status: 401 });
  if (!url || !servicio) return Response.json({ error: "El servidor no está configurado." }, { status: 503 });
  const admin = createClient(url, servicio, { auth: { persistSession: false } });

  const { data: medico } = await admin.from("medicos").select("user_id, nombre, codigo, activo").eq("user_id", uid).maybeSingle<{ user_id: string; nombre: string; codigo: string; activo: boolean }>();
  if (!medico?.activo) return Response.json({ error: "Solo los especialistas activos pueden dar de alta pacientes." }, { status: 403 });

  const b = (await request.json().catch(() => ({}))) as Alta;
  const nombre = texto(b.nombre, 3, 120);
  const correo = texto(b.correo, 5, 120)?.toLowerCase();
  const telefono = typeof b.telefono === "string" ? b.telefono.replace(/\D/g, "").slice(-10) : "";
  if (!nombre) return Response.json({ error: "Escribe el nombre del paciente." }, { status: 400 });
  if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return Response.json({ error: "Correo no válido." }, { status: 400 });
  if (b.consentimiento !== true) return Response.json({ error: "Confirma que el paciente autorizó compartir su expediente contigo." }, { status: 400 });

  try {
    if (await existeCorreo(admin, correo))
      return Response.json({ error: "Ese correo ya tiene cuenta en Lovity. Envíale tu código o enlace de invitación para que te autorice desde su app.", existe: true }, { status: 409 });

    const contrasena = contrasenaTemporal();
    const { data, error } = await admin.auth.admin.createUser({
      email: correo,
      password: contrasena,
      email_confirm: true,
      user_metadata: { full_name: nombre, ...(telefono ? { telefono } : {}), alta_por_especialista: medico.user_id, autorizacion_en_consulta: new Date().toISOString() },
    });
    if (error) throw error;

    const { error: errorVinculo } = await admin.from("asignaciones").insert({ medico_id: medico.user_id, paciente_id: data.user.id, estado: "activa" });
    if (errorVinculo) {
      // Sin vínculo la cuenta quedaría huérfana: se borra para que el especialista pueda intentar de nuevo.
      await admin.auth.admin.deleteUser(data.user.id);
      throw errorVinculo;
    }
    return Response.json({ paciente_id: data.user.id, correo, contrasena, telefono: telefono || null });
  } catch (e) {
    console.error("alta paciente", e instanceof Error ? e.message : e);
    return Response.json({ error: "No se pudo dar de alta al paciente." }, { status: 500 });
  }
}
