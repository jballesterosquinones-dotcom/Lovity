"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { cita as leerCita, entrarVideoconsulta, fechaMx, horaMx, type Cita } from "@/lib/agenda";
import { useRol } from "@/lib/clinica";
import logoLight from "../../../../../public/logo-light.png";

/** Videoconsulta con Daily: la sala es privada y cada participante entra con un pase personal que vence. */
export default function ConsultaPage() {
  const { id } = useParams<{ id: string }>();
  const rol = useRol();
  const [info, setInfo] = useState<Cita | null>(null);
  const [sala, setSala] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let vigente = true;
    void (async () => {
      try {
        const c = await leerCita(id);
        if (!vigente) return;
        setInfo(c);
        const { url, token } = await entrarVideoconsulta(id);
        if (vigente) setSala(`${url}?t=${encodeURIComponent(token)}`);
      } catch (e) {
        if (vigente) setError(e instanceof Error ? e.message : "No se pudo abrir la sala.");
      }
    })();
    return () => {
      vigente = false;
    };
  }, [id]);

  const regreso = rol.medico ? "/medico/agenda" : "/consultas";

  return (
    <div className="flex h-dvh flex-col bg-sidebar text-sidebar-foreground">
      <header className="flex items-center gap-4 px-5 py-3">
        <Link href={regreso} className="flex items-center gap-2 text-sm hover:text-white">
          <ArrowLeft className="size-4" aria-hidden /> Salir
        </Link>
        <Image src={logoLight} alt="EleviaMD" className="h-5 w-auto" />
        {info && (
          <p className="ml-auto text-sm first-letter:uppercase">
            {fechaMx(info.inicio)} · {horaMx(info.inicio)}
          </p>
        )}
      </header>
      {error ? (
        <div className="grid flex-1 place-items-center px-5 text-center">
          <div>
            <p className="font-heading text-2xl text-white">{error}</p>
            <Link href={regreso} className="mt-6 inline-block text-sm font-semibold text-sidebar-accent">
              Volver
            </Link>
          </div>
        </div>
      ) : sala ? (
        <iframe title="Videoconsulta EleviaMD" src={sala} allow="camera; microphone; fullscreen; display-capture; autoplay; clipboard-write" className="w-full flex-1 border-0" />
      ) : (
        <div className="grid flex-1 place-items-center" role="status">
          <p className="animate-pulse text-sm">Preparando tu sala privada…</p>
        </div>
      )}
    </div>
  );
}
