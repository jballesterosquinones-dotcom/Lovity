import { AppShell } from "@/components/app-shell";
import { Guardia } from "@/components/guardia";

// Pantallas de la app: requieren sesión iniciada y comparten la navegación.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Guardia>
      <AppShell>{children}</AppShell>
    </Guardia>
  );
}
