import { BotonLink } from "@/components/kit";

/** Página 404 propia: en español, con la marca y una salida clara. */
export default function NoEncontrada() {
  return (
    <main className="grid min-h-dvh place-items-center bg-background px-5 py-16 text-center">
      <div className="max-w-md">
        <p className="eyebrow text-xs text-gold">Error 404</p>
        <h1 className="mt-3 font-heading text-3xl font-medium text-bordeaux">No encontramos esta página</h1>
        <p className="mt-3 text-muted-foreground">Puede que el enlace esté mal escrito o que la página ya no exista.</p>
        <BotonLink href="/" className="mt-8">
          Ir al inicio
        </BotonLink>
      </div>
    </main>
  );
}
