"use client";

import { useState } from "react";
import { Check, Copy, MessageCircle } from "lucide-react";
import { Boton, Card, PageHeader } from "@/components/kit";
import { useRol } from "@/lib/clinica";

/** Código y enlace que el médico comparte para que sus pacientes lo autoricen desde su app. */
export default function InvitarPage() {
  const { medico } = useRol();
  const [copiado, setCopiado] = useState<"codigo" | "enlace" | null>(null);
  if (!medico) return null;

  const enlace = `${window.location.origin}/mi-medico?codigo=${medico.codigo}`;
  const mensaje = `Hola, soy ${medico.nombre}. Para darte seguimiento en EleviaMD, abre este enlace y acepta compartir tu expediente conmigo: ${enlace}`;
  const copiar = async (texto: string, cual: "codigo" | "enlace") => {
    await navigator.clipboard.writeText(texto);
    setCopiado(cual);
    setTimeout(() => setCopiado(null), 2000);
  };

  return (
    <>
      <PageHeader
        eyebrow="Portal médico"
        title="Invitar pacientes"
        description="Tus pacientes te autorizan desde su app con tu código. Solo entonces podrás ver su expediente, y pueden retirar la autorización cuando quieran."
      />
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <p className="text-sm text-muted-foreground">Tu código de médico</p>
          <p className="mt-3 font-heading text-6xl font-medium tracking-[0.2em] text-primary">{medico.codigo}</p>
          <p className="mt-4 text-sm text-muted-foreground">El paciente lo escribe en la sección “Mi médico” de su app.</p>
          <Boton variant="secondary" className="mt-6" onClick={() => void copiar(medico.codigo, "codigo")}>
            {copiado === "codigo" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
            {copiado === "codigo" ? "Copiado" : "Copiar código"}
          </Boton>
        </Card>
        <Card>
          <p className="text-sm text-muted-foreground">Enlace de invitación</p>
          <p className="mt-3 break-all rounded-xl bg-muted px-4 py-3 text-sm">{enlace}</p>
          <p className="mt-4 text-sm text-muted-foreground">Si el paciente aún no tiene cuenta, el enlace le pide crearla y después lo vincula contigo.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Boton onClick={() => void copiar(enlace, "enlace")}>
              {copiado === "enlace" ? <Check className="size-4" aria-hidden /> : <Copy className="size-4" aria-hidden />}
              {copiado === "enlace" ? "Copiado" : "Copiar enlace"}
            </Boton>
            <a
              href={`https://wa.me/?text=${encodeURIComponent(mensaje)}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-10 items-center gap-2 rounded-xl border bg-card px-4 text-sm font-semibold shadow-card hover:bg-muted"
            >
              <MessageCircle className="size-4" aria-hidden /> Enviar por WhatsApp
            </a>
          </div>
        </Card>
      </div>
    </>
  );
}
