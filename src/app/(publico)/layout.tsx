import { EncabezadoPublico, PiePublico } from "@/components/publico";

// Páginas públicas (sin sesión): inicio, acceso y aviso de privacidad.
export default function PublicoLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-dvh flex-col">
      <EncabezadoPublico />
      <main className="flex-1">{children}</main>
      <PiePublico />
    </div>
  );
}
