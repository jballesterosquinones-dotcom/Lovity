import { Guardia } from "@/components/guardia";

// Sala de videoconsulta: pantalla completa, solo con sesión iniciada.
export default function SalaLayout({ children }: { children: React.ReactNode }) {
  return <Guardia>{children}</Guardia>;
}
