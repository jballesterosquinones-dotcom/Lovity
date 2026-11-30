"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import Image from "next/image";
import logoDark from "../../public/logo-dark.png";
import { iniciarNube, useNube } from "@/lib/nube";

/** Protege la app: sin sesión iniciada manda a /entrar y recuerda a dónde quería ir la persona. */
export function Guardia({ children }: { children: React.ReactNode }) {
  const nube = useNube();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => iniciarNube(), []);
  useEffect(() => {
    // Se conserva la consulta (?agregar=…, el regreso de Oura) para llegar al mismo lugar después de entrar.
    // Se lee de la ventana (solo corre en el navegador) para no exigir un Suspense en cada página.
    if (nube.listo && !nube.usuario) router.replace(`/entrar?siguiente=${encodeURIComponent(pathname + window.location.search)}`);
  }, [nube.listo, nube.usuario, pathname, router]);

  // Tampoco se muestra nada hasta tener los datos de la nube: si no, la app se vería vacía unos segundos.
  if (!nube.listo || !nube.usuario || !nube.cargado) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background" role="status" aria-label="Cargando">
        <Image src={logoDark} alt="" priority className="h-8 w-auto animate-pulse" />
      </div>
    );
  }
  return <>{children}</>;
}
