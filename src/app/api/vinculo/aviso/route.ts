import { createClient } from "@supabase/supabase-js";
import { usuarioDeSesion } from "@/lib/ia-servidor";
import { enviarWhatsApp } from "@/lib/whatsapp-servidor";

/**
 * Avisa por WhatsApp al especialista que un paciente se vinculó con él desde el directorio. Lo pide el propio paciente
 * justo después de vincularse; se manda una sola vez por vínculo (asignaciones.avisado).
 */
export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !servicio) return Response.json({ error: "Servicio no configurado." }, { status: 503 });
  const { medico } = (await request.json().catch(() => ({}))) as { medico?: string };
  if (typeof medico !== "string" || !/^[0-9a-f-]{36}$/.test(medico)) return Response.json({ error: "Especialista no válido." }, { status: 400 });

  const admin = createClient(url, servicio, { auth: { persistSession: false } });
  // Marca el aviso antes de enviarlo: si llegan dos peticiones, solo una lo manda.
  const { data: marcada } = await admin
    .from("asignaciones")
    .update({ avisado: new Date().toISOString() })
    .eq("medico_id", medico)
    .eq("paciente_id", uid)
    .eq("estado", "activa")
    .is("avisado", null)
    .select("medico_id");
  if (!marcada?.length) return Response.json({ estado: "repetido" });

  const [{ data: m }, { data: exp }, { data: u }] = await Promise.all([
    admin.from("medicos").select("nombre, telefono_whatsapp").eq("user_id", medico).maybeSingle<{ nombre: string; telefono_whatsapp: string | null }>(),
    admin.from("expedientes").select("perfil").eq("user_id", uid).maybeSingle<{ perfil: { nombre?: string } | null }>(),
    admin.auth.admin.getUserById(uid),
  ]);
  const paciente = exp?.perfil?.nombre?.trim() || (u.user?.user_metadata?.full_name as string | undefined) || (u.user?.user_metadata?.nombre as string | undefined) || "Un paciente nuevo";
  const r = await enviarWhatsApp(m?.telefono_whatsapp, "lovity_nuevo_paciente", [(m?.nombre ?? "").split(" ")[0] || "Hola", paciente, `${new URL(request.url).origin}/medico/pacientes/${uid}`]);
  if (r.estado === "error") console.error("WhatsApp vínculo", medico, r.detalle);
  return Response.json({ estado: r.estado });
}
