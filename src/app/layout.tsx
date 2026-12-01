import type { Metadata } from "next";
import { Archivo, Instrument_Serif } from "next/font/google";
import { AvisoErrores } from "@/components/aviso-errores";
import { Medicion } from "@/components/medicion";
import "./globals.css";

const archivo = Archivo({
  variable: "--font-archivo",
  subsets: ["latin"],
  axes: ["wdth"],
});

const instrumentSerif = Instrument_Serif({
  variable: "--font-instrument-serif",
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
});

export const metadata: Metadata = {
  title: "Lovity — Nutrición y longevidad",
  description:
    "Nutrición personalizada y medicina de longevidad con nutriólogos y médicos por telemedicina: tus estudios explicados, tu plan y seguimiento continuo desde casa.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="es-MX"
      className={`${archivo.variable} ${instrumentSerif.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col font-sans">
        {children}
        <Medicion />
        <AvisoErrores />
        {process.env.NEXT_PUBLIC_ENTORNO === "beta" && (
          <div className="pointer-events-none fixed bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-3 z-[60] md:right-3 md:bottom-3 md:left-auto rounded-full bg-espresso/85 px-3 py-1 text-[11px] font-semibold tracking-[0.16em] text-gold-soft uppercase shadow-lg">
            Entorno beta · datos ficticios
          </div>
        )}
      </body>
    </html>
  );
}
