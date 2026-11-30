import { Guardia } from "@/components/guardia";
import { MedicoShell } from "@/components/medico-shell";

// Portal médico: requiere sesión iniciada y que la cuenta sea de un médico activo de la red.
export default function MedicoLayout({ children }: { children: React.ReactNode }) {
  return (
    <Guardia>
      <MedicoShell>{children}</MedicoShell>
    </Guardia>
  );
}
