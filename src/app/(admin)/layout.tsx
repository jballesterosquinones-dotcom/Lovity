import { AdminShell } from "@/components/admin-shell";
import { Guardia } from "@/components/guardia";

// Panel de administración: sesión iniciada y cuenta administradora.
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <Guardia>
      <AdminShell>{children}</AdminShell>
    </Guardia>
  );
}
