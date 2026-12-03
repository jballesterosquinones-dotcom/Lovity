import { createClient } from "@supabase/supabase-js";
import { usuarioDeSesion } from "@/lib/ia-servidor";

/**
 * Entrada a la videoconsulta de una cita. Verifica que quien la pide sea el médico o el paciente de la cita y que
 * esté dentro del horario (desde 15 minutos antes hasta 30 minutos después del fin). Crea la sala privada de Daily
 * la primera vez y devuelve un pase (token) personal que vence al terminar la ventana.
 */

const DAILY = "https://api.daily.co/v1";
const ANTES_MIN = 15;
const DESPUES_MIN = 30;

type Cita = { id: string; medico_id: string; paciente_id: string; inicio: string; fin: string; estado: string; sala: string | null; modalidad?: string };

export const maxDuration = 30;

async function daily<T>(ruta: string, cuerpo?: object): Promise<T> {
  const r = await fetch(`${DAILY}${ruta}`, {
    method: cuerpo ? "POST" : "GET",
    headers: { authorization: `Bearer ${process.env.DAILY_API_KEY}`, "content-type": "application/json" },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
    // Si Daily se cuelga, el paciente no se queda esperando hasta que Vercel corte.
    signal: AbortSignal.timeout(10_000),
  });
  if (!r.ok) throw new Error(`Daily ${ruta} respondió ${r.status}: ${(await r.text()).slice(0, 200)}`);
  return r.json() as Promise<T>;
}

export async function POST(request: Request) {
  const uid = await usuarioDeSesion(request);
  if (!uid) return Response.json({ error: "Inicia sesión para entrar a la consulta." }, { status: 401 });
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const servicio = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !servicio || !process.env.DAILY_API_KEY) return Response.json({ error: "La videoconsulta no está configurada." }, { status: 503 });

  const { cita: citaId } = (await request.json().catch(() => ({}))) as { cita?: string };
  if (typeof citaId !== "string" || !/^[0-9a-f-]{36}$/.test(citaId)) return Response.json({ error: "Cita no válida." }, { status: 400 });

  const admin = createClient(url, servicio, { auth: { persistSession: false } });
  const { data: cita } = await admin.from("citas").select("id, medico_id, paciente_id, inicio, fin, estado, sala, modalidad").eq("id", citaId).maybeSingle<Cita>();
  if (!cita || (cita.medico_id !== uid && cita.paciente_id !== uid)) return Response.json({ error: "Esta cita no es tuya." }, { status: 403 });
  if (cita.estado !== "agendada") return Response.json({ error: "Esta cita ya no está vigente." }, { status: 409 });
  if (cita.modalidad === "presencial") return Response.json({ error: "Esta cita es presencial: no tiene videoconsulta." }, { status: 409 });

  const ahora = Date.now();
  const abre = Date.parse(cita.inicio) - ANTES_MIN * 60_000;
  const cierra = Date.parse(cita.fin) + DESPUES_MIN * 60_000;
  if (ahora < abre) return Response.json({ error: `La sala abre ${ANTES_MIN} minutos antes de la cita.`, abre: new Date(abre).toISOString() }, { status: 425 });
  if (ahora > cierra) return Response.json({ error: "El horario de esta consulta ya terminó." }, { status: 410 });

  const esMedico = cita.medico_id === uid;
  const vence = Math.floor(cierra / 1000);
  try {
    let sala = cita.sala;
    if (!sala) {
      const creada = await daily<{ name: string }>("/rooms", {
        name: `eleviamd-${cita.id.replaceAll("-", "").slice(0, 20)}`,
        privacy: "private",
        properties: { exp: vence, eject_at_room_exp: true, enable_prejoin_ui: true, enable_chat: true, enable_screenshare: true, lang: "es", max_participants: 4 },
      }).catch(async (e: Error) => {
        // Si dos personas entran al mismo tiempo, la sala ya pudo crearse: se reutiliza.
        if (!e.message.includes("already exists")) throw e;
        return { name: `eleviamd-${cita.id.replaceAll("-", "").slice(0, 20)}` };
      });
      sala = creada.name;
      await admin.from("citas").update({ sala }).eq("id", cita.id);
    }

    const [{ data: medico }, { data: expediente }] = await Promise.all([
      admin.from("medicos").select("nombre").eq("user_id", cita.medico_id).maybeSingle<{ nombre: string }>(),
      admin.from("expedientes").select("perfil").eq("user_id", cita.paciente_id).maybeSingle<{ perfil: { nombre?: string } | null }>(),
    ]);
    const nombre = esMedico ? (medico?.nombre ?? "Médico") : (expediente?.perfil?.nombre ?? "Paciente");
    const { token } = await daily<{ token: string }>("/meeting-tokens", {
      properties: { room_name: sala, user_name: nombre, user_id: uid, is_owner: esMedico, exp: vence, eject_at_token_exp: true, lang: "es" },
    });
    const dominio = await daily<{ domain_name: string }>("/");
    return Response.json({ url: `https://${dominio.domain_name}.daily.co/${sala}`, token });
  } catch (e) {
    console.error("videoconsulta", e instanceof Error ? e.message : e);
    return Response.json({ error: "No se pudo abrir la sala. Intenta de nuevo en un momento." }, { status: 502 });
  }
}
