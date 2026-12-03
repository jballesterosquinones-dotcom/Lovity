"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { CloudCheck, CloudUpload, LogOut, Trash2 } from "lucide-react";
import { Boton, Card, Cargando, Confirmar, PageHeader } from "@/components/kit";
import { ContactoCuenta } from "@/components/contacto-cuenta";
import { useRol } from "@/lib/clinica";
import { cerrarSesion, eliminarCuenta, mensajeError, useNube } from "@/lib/nube";
import { cn } from "@/lib/utils";

export default function CuentaPage() {
  const nube = useNube();
  if (!nube.listo) return <Cargando />;
  return (
    <div className="mx-auto max-w-2xl">
      <PageHeader
        eyebrow="Tu cuenta"
        title="Mi cuenta"
        description="Tu sesión, tus datos de contacto y el respaldo de tu información en la nube."
      />
      {nube.usuario ? <Conectado /> : <Cargando />}
    </div>
  );
}

function Conectado() {
  const nube = useNube();
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [errorSalir, setErrorSalir] = useState<string | null>(null);
  const rol = useRol();
  const u = nube.usuario!;
  return (
    <div className="space-y-4">
      <Card>
        <p className="text-sm text-muted-foreground">Sesión iniciada como</p>
        <p className="mt-1 font-heading text-2xl font-medium break-all">{u.correo ?? u.nombre}</p>
        <p className={cn("mt-4 flex items-center gap-2 text-sm font-medium", nube.error ? "text-risk" : "text-ok")}>
          {nube.sincronizando ? (
            <>
              <CloudUpload className="size-4" aria-hidden /> Guardando…
            </>
          ) : nube.error ? (
            <>{nube.error}</>
          ) : (
            <>
              <CloudCheck className="size-4" aria-hidden /> Tus datos están guardados en la nube
            </>
          )}
        </p>
        {errorSalir && (
          <p role="alert" className="mt-3 text-sm text-risk">
            {errorSalir}
          </p>
        )}
        <Boton
          variant="secondary"
          className="mt-5"
          onClick={() =>
            cerrarSesion()
              .then(() => router.push("/"))
              .catch((e) => setErrorSalir(e instanceof Error ? e.message : "No se pudo cerrar la sesión."))
          }
        >
          <LogOut className="size-4" aria-hidden /> Cerrar sesión
        </Boton>
      </Card>
      {!rol.medico && <ContactoCuenta />}
      {rol.medico ? (
        <Card>
          <h2 className="font-semibold">Eliminar mi cuenta</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Tu cuenta de médico solo la puede dar de baja Dirección, para conservar los expedientes de tus pacientes. Escríbele a Dirección si quieres darte de baja.
          </p>
        </Card>
      ) : (
        <Card>
          <h2 className="font-semibold">Eliminar mi cuenta</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Borra tu cuenta y todos tus datos, de la nube y de este dispositivo, de forma permanente.
          </p>
          {error && <p className="mt-3 text-sm text-risk">{error}</p>}
          <Confirmar
            titulo="¿Eliminar tu cuenta?"
            descripcion="Se borrarán tu cuenta y todos tus datos, de la nube y de este dispositivo. Esta acción no se puede deshacer."
            accion="Eliminar cuenta"
            onConfirmar={() =>
              eliminarCuenta()
                .then(() => router.push("/"))
                .catch((e) => setError(mensajeError(e)))
            }
            trigger={
              <Boton variant="danger" className="mt-4">
                <Trash2 className="size-4" aria-hidden /> Eliminar cuenta
              </Boton>
            }
          />
        </Card>
      )}
    </div>
  );
}
