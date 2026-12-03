"use client";

import { useEffect, useState } from "react";
import { Boton, Card } from "@/components/kit";
import { cliente } from "@/lib/nube";
import { cn } from "@/lib/utils";

/**
 * Datos de contacto del paciente en su cuenta: WhatsApp (ahí se confirman sus citas y se usa al agendar sin volver a
 * pedirlo) y domicilio. Se guardan en la cuenta (Supabase Auth), así que valen en cualquier dispositivo.
 */
export type Domicilio = { calle: string; colonia: string; ciudad: string; estado: string; cp: string };
const VACIO: Domicilio = { calle: "", colonia: "", ciudad: "", estado: "", cp: "" };
const CAMPO = "mt-1 h-11 w-full rounded-xl border border-input bg-card px-3 text-sm font-normal outline-none focus:border-primary focus:ring-2 focus:ring-primary/20";

export const formatoTelefono = (t: string) => t.replace(/(\d{2})(\d{4})(\d{4})/, "$1 $2 $3");

export function ContactoCuenta({ className }: { className?: string }) {
  const [cargado, setCargado] = useState(false);
  const [telefono, setTelefono] = useState("");
  const [dom, setDom] = useState<Domicilio>(VACIO);
  const [estado, setEstado] = useState<{ ok: boolean; texto: string } | null>(null);
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    let vigente = true;
    void cliente()
      .auth.getUser()
      .then(({ data }) => {
        if (!vigente) return;
        const m = (data.user?.user_metadata ?? {}) as { telefono?: string; domicilio?: Partial<Domicilio> };
        setTelefono(m.telefono ? formatoTelefono(m.telefono) : "");
        setDom({ ...VACIO, ...(m.domicilio ?? {}) });
        setCargado(true);
      });
    return () => {
      vigente = false;
    };
  }, []);

  if (!cargado) return null;
  const campo = (k: keyof Domicilio) => ({ value: dom[k], onChange: (e: React.ChangeEvent<HTMLInputElement>) => setDom({ ...dom, [k]: e.target.value }) });

  return (
    <Card className={className}>
      <h2 className="font-semibold">Datos de contacto</h2>
      <p className="mt-1 text-sm text-muted-foreground">Te confirmamos tus citas por WhatsApp y usamos tu domicilio para tus envíos y tu expediente.</p>
      <form
        className="mt-5 grid gap-4 sm:grid-cols-2"
        onSubmit={async (e) => {
          e.preventDefault();
          setEstado(null);
          const tel = telefono.replace(/\D/g, "");
          if (tel && tel.length !== 10) return setEstado({ ok: false, texto: "Escribe tu teléfono a 10 dígitos." });
          const cp = dom.cp.replace(/\D/g, "");
          if (cp && cp.length !== 5) return setEstado({ ok: false, texto: "El código postal tiene 5 dígitos." });
          const limpio = Object.fromEntries(Object.entries({ ...dom, cp }).map(([k, v]) => [k, v.trim().slice(0, 120)])) as Domicilio;
          setGuardando(true);
          const { error } = await cliente().auth.updateUser({ data: { telefono: tel, domicilio: limpio } });
          setGuardando(false);
          if (error) return setEstado({ ok: false, texto: "No se pudo guardar. Intenta de nuevo." });
          setTelefono(tel ? formatoTelefono(tel) : "");
          setEstado({ ok: true, texto: "Datos de contacto guardados." });
        }}
      >
        <label className="text-sm font-medium sm:col-span-2">
          Teléfono celular (WhatsApp)
          <input inputMode="tel" autoComplete="tel-national" maxLength={14} placeholder="33 1234 5678" className={cn(CAMPO, "sm:max-w-xs")} value={telefono} onChange={(e) => setTelefono(e.target.value)} />
        </label>
        <label className="text-sm font-medium sm:col-span-2">
          Calle y número
          <input autoComplete="street-address" maxLength={120} placeholder="Av. Patria 1234, int. 5" className={CAMPO} {...campo("calle")} />
        </label>
        <label className="text-sm font-medium">
          Colonia
          <input maxLength={120} className={CAMPO} {...campo("colonia")} />
        </label>
        <label className="text-sm font-medium">
          Código postal
          <input inputMode="numeric" autoComplete="postal-code" maxLength={5} className={CAMPO} {...campo("cp")} />
        </label>
        <label className="text-sm font-medium">
          Municipio o ciudad
          <input autoComplete="address-level2" maxLength={120} placeholder="Zapopan" className={CAMPO} {...campo("ciudad")} />
        </label>
        <label className="text-sm font-medium">
          Estado
          <input autoComplete="address-level1" maxLength={120} placeholder="Jalisco" className={CAMPO} {...campo("estado")} />
        </label>
        <div className="flex flex-wrap items-center gap-3 sm:col-span-2">
          <Boton type="submit" disabled={guardando}>
            {guardando ? "Guardando…" : "Guardar datos de contacto"}
          </Boton>
          {estado && <p className={cn("text-sm", estado.ok ? "text-ok" : "text-risk")}>{estado.texto}</p>}
        </div>
      </form>
    </Card>
  );
}
