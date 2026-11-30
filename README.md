# EleviaMD

Landing page de EleviaMD, una solución especializada en control de peso, diabetes y prevención de la salud a través de péptidos, con una identidad de lujo y estilo de vida.

**Stack:** Next.js 16 (App Router) · Tailwind CSS 4 · Supabase · GitHub

## Desarrollo

Guía completa (ambientes, beta, migraciones, computadora nueva): [docs/DESARROLLO.md](docs/DESARROLLO.md).

```bash
npm install
cp .env.example .env.local   # llena las claves de Supabase
npm run dev                  # http://localhost:3000
```

## Supabase

El formulario de evaluación guarda cada solicitud en la tabla `leads`.

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. Ejecuta `supabase/migrations/20261024000000_create_leads.sql` en el SQL Editor.
3. Copia la URL y la clave `anon` (Project Settings → API) en `.env.local`.

RLS está activo: con la clave pública solo se puede insertar, nunca leer. Las solicitudes se consultan desde el panel de Supabase.

## Contenido

Todo el texto editable vive en `src/content/site.ts`. Antes de publicar, reemplaza lo que está marcado con `TODO`: equipo médico, testimonios, precios, contacto y avisos legales (COFEPRIS).

## Identidad

| Token | Color |
| --- | --- |
| `cream` | `#f2f1ec` |
| `stone` | `#e0ded6` |
| `taupe` | `#6f6a66` |
| `gold` | `#b19781` |
| `navy` | `#0e1d2d` |
| `midnight` | `#08121d` |

Tipografía: DM Sans (texto) + Instrument Serif en cursiva (acentos).

Logotipo: `public/logo-dark.png` (fondos claros) y `public/logo-light.png` (fondos oscuros), generados desde `public/logo.png`.
