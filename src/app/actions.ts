"use server";

import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export type LeadState = {
  status: "idle" | "success" | "error";
  message?: string;
};

const TREATMENTS = ["peso", "diabetes", "longevidad", "prevencion"];

const SOURCES = ["meta", "google", "tiktok", "recomendacion", "medico", "whatsapp", "otro"];
const ORIGIN_FIELDS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "fbclid", "ttclid", "fecha"];

const text = (formData: FormData, key: string) =>
  String(formData.get(key) ?? "").trim();

/** Ad origin sent by the browser, reduced to the allowlisted fields (never health data). */
function parseOrigin(raw: string) {
  const clean = (t: unknown) => {
    if (!t || typeof t !== "object") return undefined;
    const out: Record<string, string> = {};
    for (const k of ORIGIN_FIELDS) {
      const v = (t as Record<string, unknown>)[k];
      if (typeof v === "string" && v) out[k] = v.slice(0, 200);
    }
    return Object.keys(out).length ? out : undefined;
  };
  try {
    const o = JSON.parse(raw) as Record<string, unknown>;
    const visitante = typeof o.visitante === "string" ? o.visitante.slice(0, 64) : undefined;
    return { visitante, primero: clean(o.primero), ultimo: clean(o.ultimo) };
  } catch {
    return {};
  }
}

export async function submitLead(
  _prev: LeadState,
  formData: FormData,
): Promise<LeadState> {
  const profile = text(formData, "profile") === "medico" ? "medico" : "paciente";
  const name = text(formData, "name");
  const email = text(formData, "email").toLowerCase();
  const phone = text(formData, "phone");
  const treatment = text(formData, "treatment");
  const specialty = text(formData, "specialty");
  const city = text(formData, "city");
  const consent = formData.get("consent") === "on";
  const source = text(formData, "source");
  const marketingConsent = formData.get("marketing") === "on";
  const origin = parseOrigin(text(formData, "origen"));

  if (name.length < 2) return { status: "error", message: "Escribe tu nombre." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return { status: "error", message: "Escribe un correo válido." };
  if (profile === "paciente" && !TREATMENTS.includes(treatment))
    return { status: "error", message: "Elige un tratamiento." };
  if (profile === "medico" && specialty.length < 2)
    return { status: "error", message: "Escribe tu especialidad." };
  if (!consent)
    return { status: "error", message: "Acepta el aviso de privacidad para continuar." };

  if (!isSupabaseConfigured()) {
    return {
      status: "error",
      message: "Supabase aún no está configurado (falta .env.local).",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.from("leads").insert({
    profile,
    name,
    email,
    phone: phone || null,
    treatment: profile === "paciente" ? treatment : null,
    specialty: profile === "medico" ? specialty : null,
    city: city || null,
    origen: origin,
    como_nos_conociste: SOURCES.includes(source) ? source : null,
    acepta_publicidad: marketingConsent,
  });

  if (error) {
    // Sin `details`: trae la fila rechazada con nombre, correo y teléfono.
    console.error("submitLead", error.code, error.message);
    return { status: "error", message: "No pudimos enviar tu solicitud. Intenta de nuevo." };
  }

  return {
    status: "success",
    message:
      profile === "medico"
        ? "Gracias. Nuestro equipo te contactará para presentarte la red EleviaMD."
        : "Gracias. Un especialista te contactará en menos de 24 horas.",
  };
}
