import { randomInt } from "node:crypto";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { usuarioDeSesion } from "@/lib/ia-servidor";

/**
 * Médicos de la red para Dirección y Ventas: lista (GET), alta (POST) y baja definitiva (DELETE).
 *
 * Alta de un médico en la red. Si el correo aún no tiene cuenta, la crea con una contraseña generada y la devuelve
 * para que el administrador entregue usuario (correo) y contraseña al especialista, que entra por «Soy especialista».
 */

type Alta = { correo?: string; nombre?: string; especialidad?: string; cedula?: string; area?: string; solicitud?: string };

const AREAS = ["nutricion", "medicina_general", "endocrinologia", "medicina_interna", "cardiologia", "medicina_deporte", "ginecologia", "otra"];

/** Contraseña fácil de dictar y difícil de adivinar (sin letras ni números que se confundan): Lov-XXXX-XXXX. */
function contrasenaTemporal() {
  const letras = "ABCDEFGHJKMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bloque = () => Array.from({ length: 4 }, () => letras[randomInt(letras.length)]).join("");
  return `Lov-${bloque()}-${bloque()}`;
}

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

/** La baja es para siempre: el bloqueo dura 100 años. */
const BLOQUEO_BAJA = "876000h";
const dadoDeBaja = (u: { banned_until?: string | null }) => !!u.banned_until && Date.parse(u.banned_until) > Date.now();

/** Cliente con la llave de servicio, solo si quien llama es Dirección o Ventas (o un administrador anterior). */
async function acceso(request: Request, accion: string): Promise<SupabaseClient | Response> {
  const uid = await usuarioDeSesion(request);
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!uid) return Response.json({ error: "Sesión no válida." }, { status: 401 });
  if (!url || !servicio) return Response.json({ error: "El servidor no está configurado." }, { status: 503 });
  const admin = createClient(url, servicio, { auth: { persistSession: false } });
  const [{ data: equipo }, { data: anterior }] = await Promise.all([
    admin.from("equipo").select("rol").eq("user_id", uid).eq("activo", true).maybeSingle<{ rol: string }>(),
    admin.from("administradores").select("user_id").eq("user_id", uid).maybeSingle(),
  ]);
  if (!["direccion", "ventas"].includes(equipo?.rol ?? "") && !anterior) return Response.json({ error: `Solo Dirección o Ventas pueden ${accion}.` }, { status: 403 });
  return admin;
}

export async function GET(request: Request) {
  const admin = await acceso(request, "ver los médicos de la red");
  if (admin instanceof Response) return admin;
  try {
    const [{ data: medicos, error }, { data: asignaciones }, { data: citas }] = await Promise.all([
      admin.from("medicos").select("user_id, nombre, especialidad, cedula, codigo, activo, area, creado").order("creado", { ascending: false }),
      admin.from("asignaciones").select("medico_id").eq("estado", "activa"),
      admin.from("citas").select("medico_id").eq("estado", "agendada").gt("inicio", new Date().toISOString()),
    ]);
    if (error) throw error;
    const cuenta = (filas: { medico_id: string }[] | null, id: string) => (filas ?? []).filter((f) => f.medico_id === id).length;
    const usuarios = await Promise.all((medicos ?? []).map((m) => admin.auth.admin.getUserById(m.user_id)));
    return Response.json(
      (medicos ?? []).map((m, i) => {
        const u = usuarios[i].data.user;
        return { ...m, correo: u?.email ?? "", baja: u ? dadoDeBaja(u) : false, pacientes: cuenta(asignaciones, m.user_id), citas_proximas: cuenta(citas, m.user_id) };
      }),
    );
  } catch (e) {
    console.error("lista médicos", e instanceof Error ? e.message : e);
    return Response.json({ error: "No se pudo cargar la lista de médicos." }, { status: 500 });
  }
}

/**
 * Baja definitiva de un médico: pierde el acceso para siempre, pero su ficha (nombre y cédula), sus notas,
 * indicaciones, citas y mensajes se conservan en el expediente de cada paciente (NOM-004). Por eso no se borra la cuenta:
 * borrarla eliminaría todo eso en cascada.
 */
export async function DELETE(request: Request) {
  const admin = await acceso(request, "dar de baja a un médico");
  if (admin instanceof Response) return admin;
  const { user_id } = (await request.json().catch(() => ({}))) as { user_id?: unknown };
  if (typeof user_id !== "string" || !/^[0-9a-f-]{36}$/.test(user_id)) return Response.json({ error: "Falta el médico." }, { status: 400 });
  const { data: medico } = await admin.from("medicos").select("user_id").eq("user_id", user_id).maybeSingle();
  if (!medico) return Response.json({ error: "No encontramos a ese médico." }, { status: 404 });
  const { error: errorFicha } = await admin.from("medicos").update({ activo: false }).eq("user_id", user_id);
  if (errorFicha) return Response.json({ error: "No se pudo dar de baja al médico." }, { status: 500 });
  const { error } = await admin.auth.admin.updateUserById(user_id, { ban_duration: BLOQUEO_BAJA });
  if (error) {
    console.error("baja médico", error.message);
    return Response.json({ error: "El médico quedó suspendido, pero no se pudo bloquear su acceso. Intenta de nuevo." }, { status: 500 });
  }
  return new Response(null, { status: 204 });
}

export async function POST(request: Request) {
  const admin = await acceso(request, "dar de alta médicos");
  if (admin instanceof Response) return admin;

  const b = (await request.json().catch(() => ({}))) as Alta;
  const correo = texto(b.correo, 5, 120)?.toLowerCase();
  const nombre = texto(b.nombre, 3, 120);
  const especialidad = texto(b.especialidad, 3, 80);
  const cedula = texto(b.cedula, 4, 20);
  const area = typeof b.area === "string" && AREAS.includes(b.area) ? b.area : null;
  if (!correo || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo)) return Response.json({ error: "Correo no válido." }, { status: 400 });
  if (!nombre || !especialidad || !cedula) return Response.json({ error: "Completa nombre, especialidad y cédula." }, { status: 400 });
  if (!area) return Response.json({ error: "Elige el tipo de profesional." }, { status: 400 });

  try {
    let usuario = await buscarUsuario(admin, correo);
    if (usuario && dadoDeBaja(usuario)) return Response.json({ error: "Esa cuenta fue dada de baja y ya no puede volver a entrar." }, { status: 409 });
    const nuevo = !usuario;
    const contrasena = nuevo ? contrasenaTemporal() : null;
    if (!usuario) {
      const { data, error } = await admin.auth.admin.createUser({ email: correo, password: contrasena!, email_confirm: true, user_metadata: { full_name: nombre } });
      if (error) throw error;
      usuario = data.user;
    }

    const { data: medico, error } = await admin
      .from("medicos")
      .upsert({ user_id: usuario.id, nombre, especialidad, cedula, area, activo: true }, { onConflict: "user_id" })
      .select("codigo")
      .single<{ codigo: string }>();
    if (error) throw error;

    if (typeof b.solicitud === "string" && /^[0-9a-f-]{36}$/.test(b.solicitud)) await admin.from("leads").update({ status: "aprobado" }).eq("id", b.solicitud);

    // La contraseña solo se devuelve en esta respuesta: no se guarda en ningún otro lado.
    return Response.json({ codigo: medico.codigo, nuevo, contrasena });
  } catch (e) {
    console.error("alta médico", e instanceof Error ? e.message : e);
    return Response.json({ error: "No se pudo dar de alta al médico." }, { status: 500 });
  }
}
