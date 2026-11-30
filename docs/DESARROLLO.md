# EleviaMD — guía para continuar el desarrollo

## Ambientes

| | Producción | Beta (datos ficticios) |
|---|---|---|
| Sitio | https://elaviamd.vercel.app | https://eleviamd-beta.vercel.app |
| Vercel | `jabq/elaviamd` | `jabq/eleviamd-beta` |
| Supabase | `dmmxovznjqekvnghaxbo` (us-east-1) | `moxbizadarwwoovzytze` (us-east-1) |
| Pagos | Mercado Pago (falta `MERCADOPAGO_ACCESS_TOKEN`) | Simulados (`PAGOS_SIMULADOS=1` solo en beta) |

Ambos sitios se publican solos al subir a `main` en GitHub. El beta muestra la franja "Entorno beta"
(`NEXT_PUBLIC_ENTORNO=beta`).

## Preparar una computadora nueva

```bash
git clone https://github.com/jballesterosquinones-dotcom/ElaviaMD.git elaviamd
cd elaviamd
npm install
# Claves (NO están en GitHub): copia .env.local y .env.beta.local desde la computadora anterior
# o desde un gestor de contraseñas. Plantilla en .env.example.
git config user.email "299614902+jballesterosquinones-dotcom@users.noreply.github.com"   # si no, Vercel bloquea el deploy
npx supabase@latest login        # para aplicar migraciones
npx vercel@latest login          # para variables y despliegues manuales
npm run dev                      # http://localhost:3000
```

## Base de datos

- Migraciones en `supabase/migrations` (en orden). Aplicar a producción:
  `npx supabase@latest db push -p "$SUPABASE_DB_PASSWORD"`
- Aplicar a beta:
  `npx supabase@latest db push --db-url "postgresql://postgres.moxbizadarwwoovzytze:$BETA_DB_PASSWORD@aws-0-us-east-1.pooler.supabase.com:5432/postgres"`
- Siempre aplicar cada migración nueva a **los dos** proyectos.

## Datos del beta (scripts/beta)

```bash
set -a; eval "$(cat .env.beta.local)"; set +a
node scripts/beta/reiniciar.mjs && node scripts/beta/sembrar.mjs   # operación completa (borra todo)
node scripts/beta/sembrar-diabetes.mjs                              # programa de diabetes
node scripts/beta/sembrar-historias.mjs                             # historias clínicas
node scripts/beta/sembrar-composicion.mjs                           # composición corporal
node scripts/beta/sembrar-marketing.mjs                             # rol Marketing y campañas
node scripts/beta/revisar.mjs "select count(*) from expedientes"    # consultas rápidas
```

Usuarios del beta: `<rol>@beta.eleviamd.test` con contraseña `Beta-<Rol>-2026`
(direccion, ventas, almacen, contabilidad, marketing; médicos `mariana.rios@…` etc. con `Beta-Medico-2026`;
pacientes demo `paciente.freemium|bienestar|control|integral@…` con `Beta-Paciente-2026`).

## Mapa del código

- `src/app/page.tsx` landing · `src/content/site.ts` textos y planes.
- `src/app/(app)` app del paciente (Sintevia integrado): inicio, resultados, plan, progreso, péptidos,
  `diabetes`, `composicion`, `comida`, `historia-clinica`, mi-medico, consultas, membresia, marketplace.
- `src/app/(medico)` portal médico · `src/app/(admin)` gestión (ERP/CRM por roles) · `src/app/api` servidor.
- `src/lib`: `nube.ts` (Supabase), `ia-servidor.ts` (Gemini, Interactions API), `diabetes.ts`,
  `escaneo-corporal.ts` (MediaPipe en el dispositivo), `historia.ts`, `tienda*.ts`, `operacion.ts`.
- Roles del equipo en tabla `equipo` (`tiene_rol()`); médicos en `medicos`; RLS en todas las tablas.
- Marketing (`src/app/(admin)/admin/marketing`, rol `marketing`): campañas con clave utm neutra, resultados (CAC/MER con
  `marketing_tablero()`), estudio creativo (`/api/marketing/textos` e `/imagen`), campaña desde prompt (`/api/marketing/plan`)
  y datos legales. Verificador de anuncios en `src/lib/marketing-reglas.ts` (validar con abogado sanitario).
  Cada campaña guarda el cuestionario del público (`audiencia`; la salud solo orienta el mensaje, nunca segmenta).
  Piezas de tipo imagen, carrusel o video; con IA o diseño propio subido (almacén `marketing`, 50 MB por archivo)
  con revisión visual de IA en `/api/marketing/revisar` (hoja con la imagen, diapositivas o 6 cuadros del video).
  Las imágenes con IA requieren la facturación de Gemini. Investigación completa: `reports/` (local, sin subir).

## Pendientes

1. `MERCADOPAGO_ACCESS_TOKEN` (empezar con credenciales de prueba) y probar el webhook.
2. Dirección real del almacén (Gestión → Envíos) para envia.com.
3. Activar facturación de Gemini (la cuota gratuita se agota).
4. Textos de muestra de la landing (equipo, testimonios, avisos COFEPRIS).
5. Marketing: accesos de Meta (Business Manager, usuario de sistema, píxel), Google Ads (MCC y token de desarrollador)
   y TikTok (app de desarrollador) para sincronizar gasto, enviar conversiones y publicar campañas en pausa.
6. Validar composición corporal vs InBody/cinta (~20 pacientes) y piloto con Prism Labs o 3DLOOK.
