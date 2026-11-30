import { createClient } from "@supabase/supabase-js";
import { usuarioDeSesion } from "@/lib/ia-servidor";

/**
 * Elimina el expediente y la cuenta de quien hace la petición (derecho de cancelación).
 * Un médico no puede eliminar su propia cuenta: al borrarla se irían en cascada las notas, indicaciones, citas y
 * mensajes de sus pacientes. Su baja la hace Dirección.
 */
export async function DELETE(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Sesión no válida." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !servicio) return Response.json({ error: "El servidor no está configurado." }, { status: 503 });

  const admin = createClient(url, servicio, { auth: { persistSession: false } });
  const { data: medico, error: errorMedico } = await admin.from("medicos").select("user_id").eq("user_id", uid).maybeSingle();
  if (errorMedico) return Response.json({ error: "No se pudo eliminar la cuenta." }, { status: 500 });
  if (medico) return Response.json({ error: "Tu cuenta de médico solo la puede dar de baja Dirección.", code: "cuenta_medico" }, { status: 403 });
  const { error: errorExpediente } = await admin.from("expedientes").delete().eq("user_id", uid);
  if (errorExpediente) return Response.json({ error: "No se pudo borrar el expediente." }, { status: 500 });
  const { error } = await admin.auth.admin.deleteUser(uid);
  if (error) return Response.json({ error: "No se pudo eliminar la cuenta." }, { status: 500 });
  return new Response(null, { status: 204 });
}
