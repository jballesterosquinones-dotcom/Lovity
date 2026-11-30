"use client";

import { useActionState } from "react";
import { submitLead, type LeadState } from "@/app/actions";
import { origenDelVisitante } from "@/components/medicion";
import { treatments } from "@/content/site";

const initialState: LeadState = { status: "idle" };

const SOURCES = [
  ["meta", "Instagram o Facebook"],
  ["google", "Google o YouTube"],
  ["tiktok", "TikTok"],
  ["recomendacion", "Me lo recomendaron"],
  ["medico", "Mi médico"],
  ["whatsapp", "WhatsApp"],
  ["otro", "Otro"],
];

const field =
  "w-full border-b border-ivory/30 bg-transparent py-3 text-ivory placeholder:text-ivory/50 focus:border-ivory focus:outline-none";

export function LeadForm({ profile = "paciente" }: { profile?: "paciente" | "medico" }) {
  const [state, action, pending] = useActionState(submitLead, initialState);
  const isDoctor = profile === "medico";

  if (state.status === "success") {
    return (
      <div className="border border-ivory/20 p-10 text-center">
        <p className="font-serif text-3xl italic">
          {isDoctor ? "Gracias por sumarte a la red" : "Tu protocolo comienza aquí"}
        </p>
        <p className="mt-4 text-ivory/80">{state.message}</p>
      </div>
    );
  }

  return (
    <form
      action={(formData) => {
        formData.set("origen", origenDelVisitante());
        action(formData);
      }}
      className="space-y-6"
    >
      <input type="hidden" name="profile" value={profile} />
      <div className="grid gap-6 sm:grid-cols-2">
        <input name="name" required placeholder={isDoctor ? "Nombre del médico" : "Nombre completo"} className={field} autoComplete="name" />
        <input name="email" type="email" required placeholder="Correo electrónico" className={field} autoComplete="email" />
        <input name="phone" type="tel" placeholder={isDoctor ? "Teléfono" : "Teléfono (opcional)"} required={isDoctor} className={field} autoComplete="tel" />
        {isDoctor ? (
          <>
            <input name="specialty" required placeholder="Especialidad" className={field} />
            <input name="city" placeholder="Ciudad" className={field} autoComplete="address-level2" />
          </>
        ) : (
          <select name="treatment" required defaultValue="" className={`${field} appearance-none`}>
            <option value="" disabled className="text-bordeaux">
              ¿Qué te interesa?
            </option>
            {treatments.map((t) => (
              <option key={t.slug} value={t.slug} className="text-bordeaux">
                {t.name}
              </option>
            ))}
          </select>
        )}
        <select name="source" defaultValue="" className={`${field} appearance-none sm:col-span-2`} aria-label="¿Cómo nos conociste?">
          <option value="" className="text-bordeaux">
            ¿Cómo nos conociste? (opcional)
          </option>
          {SOURCES.map(([id, label]) => (
            <option key={id} value={id} className="text-bordeaux">
              {label}
            </option>
          ))}
        </select>
      </div>
      <label className="flex items-start gap-3 text-sm text-ivory/70">
        <input name="consent" type="checkbox" required className="mt-1 accent-gold" />
        {isDoctor
          ? "Acepto el aviso de privacidad y ser contactado por el equipo EleviaMD."
          : "Acepto el aviso de privacidad y el tratamiento de mis datos de salud."}
      </label>
      <label className="flex items-start gap-3 text-sm text-ivory/70">
        <input name="marketing" type="checkbox" className="mt-1 accent-gold" />
        Acepto recibir novedades de EleviaMD y que se mida qué anuncio me trajo (opcional; nunca se comparten mis datos de salud).
      </label>
      {state.status === "error" && (
        <p role="alert" className="text-sm text-gold-soft">
          {state.message}
        </p>
      )}
      <button
        type="submit"
        disabled={pending}
        className="w-full bg-ivory px-8 py-4 eyebrow text-bordeaux transition hover:bg-champagne disabled:opacity-60 sm:w-auto"
      >
        {pending ? "Enviando…" : isDoctor ? "Quiero unirme a la red" : "Empezar evaluación gratuita"}
      </button>
    </form>
  );
}
