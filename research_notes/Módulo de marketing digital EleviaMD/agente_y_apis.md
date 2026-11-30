# Agente de campañas pagadas: APIs oficiales (Meta, Google, TikTok) y diseño del agente con guardrails — estado a octubre 2026

Fecha de investigación: 2026-10-26. Contexto: módulo interno de marketing de EleviaMD (Next.js 16 en Vercel, Supabase Postgres, Gemini vía Interactions API), mercado México, sector salud/bienestar.

## 1. Meta Marketing API: versión, acceso, permisos, límites y qué se puede crear

### Takeaway
La versión más reciente de la Marketing API es la **v26.0 (29 jul 2026)**. La v25.0 sigue vigente hasta el 23 feb 2027, y la v24.0 caduca el 10 nov 2026. Desde mayo de 2026 los niveles de acceso se llaman "Limited" y "Full", y para pasar a Full basta con 500 llamadas en 15 días con menos de 15% de errores. Las campañas ASC/AAC antiguas ya no se pueden crear ni editar: todo pasa por la estructura unificada de Advantage+. Desde julio de 2026 Meta también ofrece un **servidor MCP oficial alojado por Meta** (mcp.facebook.com/ads) con capacidades de escritura.

### Cited Findings
- **Versiones:** v26.0 salió el 29 jul 2026 (fecha de fin por definir) y es la más reciente. v25.0 salió el 18 feb 2026 y está disponible hasta el 23 feb 2027. v24.0 salió el 8 oct 2025 y está disponible hasta el 10 nov 2026 — [Meta Marketing API Changelog](https://developers.facebook.com/documentation/ads-commerce/marketing-api/marketing-api-changelog.md)
  - Hay un conflicto: un snapshot anterior, citado por búsqueda, daba el 6 oct 2026 como fin de v24.0. El changelog actual dice 10 nov 2026 — [Changelog (versión antigua)](https://developers.facebook.com/docs/marketing-api/marketing-api-changelog)
- **Política de deprecación:** Meta mantiene la versión anterior al menos 90 días después de publicar una nueva — [Versioning](https://developers.facebook.com/docs/marketing-api/overview/versioning)
- **Anuncio de v25:** se publicó el 18 feb 2026. A los reportes asíncronos fallidos se les agregan campos de error por defecto — [Introducing Graph API v25 and Marketing API v25](https://developers.facebook.com/blog/post/2026/02/18/introducing-graph-api-v25-and-marketing-api-v25)
- **Cambio de niveles de acceso** (entrada del changelog fechada "05/04/2026"; el formato de la fecha es ambiguo):
  - "Ads Management Standard Access" pasa a llamarse "Marketing API Access Tier".
  - Standard pasa a ser **Limited** y Advanced pasa a ser **Full**.
  - El umbral de auto-aprobación baja de 1,500 a **500 llamadas en 15 días**.
  - La tasa de error debe ser menor a 15% en una ventana móvil de 500 requests.
  - Ya no se pide grabación de pantalla en las solicitudes de upgrade.

  Fuentes: [Changelog](https://developers.facebook.com/documentation/ads-commerce/marketing-api/marketing-api-changelog.md); [Rate limiting](https://developers.facebook.com/docs/marketing-api/overview/rate-limiting)
- **Apps nuevas:** empiezan en Limited (desarrollo). El upgrade se hace por App Review — [Rate limiting](https://developers.facebook.com/docs/marketing-api/overview/rate-limiting)
- **Límites Business Use Case** (por cuenta publicitaria, ventana de 1 hora):

  | Categoría | Fórmula |
  |---|---|
  | `ads_management` | (100,000 Full / 300 Limited) + 40 × anuncios activos |
  | `ads_insights` | (190,000 Full / 600 Limited) + 400 × anuncios activos − 0.001 × errores de usuario |
  | `custom_audience` | tope de 700,000 |

  Headers de consumo: `X-Ad-Account-Usage`, `X-Business-Use-Case`, `X-FB-Ads-Insights-Throttle` — [Rate limiting](https://developers.facebook.com/docs/marketing-api/overview/rate-limiting)
- **Límites por cuenta publicitaria:** una lectura cuenta 1 punto y una escritura 3. Con Limited el máximo es 60 puntos (bloqueo de 300 s). Con Full el máximo es 9,000 (bloqueo de 60 s) — [Rate limiting](https://developers.facebook.com/docs/marketing-api/overview/rate-limiting)
- **Límites operativos clave para el diseño del agente:**
  - 100 QPS por app y cuenta para crear o editar campañas, conjuntos de anuncios y anuncios.
  - 1 edición por objeto cada 30 s (subcode 4841018).
  - Cambios al spend cap: máximo **10 por día** (subcode 1885172).
  - Presupuesto de un ad set: máximo **4 cambios por hora**. Si se excede, queda bloqueado una hora (subcode 1487632).
  - La creación de anuncios está limitada según el límite de gasto diario de la cuenta (subcode 1487225).

  Fuente: [Rate limiting](https://developers.facebook.com/docs/marketing-api/overview/rate-limiting)
- **Advantage+ y fin de ASC/AAC:**
  - Desde v24.0 (8 oct 2025) ya no se pueden crear campañas ASC/AAC nuevas con las APIs antiguas — [Upcoming ASC and AAC deprecation](https://developers.facebook.com/blog/post/2025/10/08/upcoming-asc-and-aac-mapi-deprecation-migration-options-to-advantage-plus/)
  - Con v25.0, las ASC/AAC no se pueden crear ni actualizar. La regla se extiende a todas las versiones el **19 may 2026**, y en v26.0 se pausan las campañas ASC/AAC que queden. Para migrar existe el campo `migrate_to_advantage_plus` (solo ASC; las AAC no se pueden copiar) — [ASC and AAC deprecation MAPI v25](https://developers.facebook.com/blog/post/2026/02/13/asc-and-aac-deprecation-mapi-v25/)
  - Para que `advantage_state` deje de ser DISABLED se necesitan tres cosas: presupuesto Advantage+ a nivel campaña, audiencia Advantage+ y ubicaciones Advantage+ — [PPC Land](https://ppc.land/meta-deprecates-legacy-campaign-apis-for-advantage-structure/) (resumen secundario de la documentación de Meta)
- **Servidor MCP oficial de Meta (publicado el 16 jul 2026):**
  - Es un servidor alojado por Meta. Se habilita agregando el caso de uso "Create and manage ads with the ads MCP server" en el dashboard de la app.
  - Autenticación por Facebook Login for Business (OAuth) o con un access token propio.
  - Permiso: `ads_mcp_management`. Se requiere Advanced Access (con App Review) solo si la app maneja datos de otros negocios.
  - Herramientas: crear, editar y borrar campañas, ad sets y anuncios; audiencias personalizadas; catálogos; reportes (gasto, CTR, ROAS, con breakdowns); diagnóstico de señales; búsqueda en el Help Center; A/B tests y estudios de lift.
  - Las herramientas se liberan gradualmente por cuenta publicitaria.
  - El post no describe guardrails específicos.

  Fuente: [Meta Ads MCP Server (blog)](https://developers.facebook.com/blog/post/2026/07/16/meta-ads-mcp-server/); [Ads MCP Server overview](https://developers.facebook.com/documentation/ads-commerce/ads-ai-connectors/ads-mcp-server/ads-mcp-server-overview)
- **Conectores para Claude y ChatGPT:** Meta lanzó conectores con escritura para Claude y ChatGPT en abril de 2026, antes de abrir el MCP a desarrolladores — [PPC Land](https://ppc.land/meta-opens-its-ad-system-to-claude-and-chatgpt-with-new-ai-connectors/)
- **Riesgo con MCP no oficiales:** un proveedor advierte que los servidores MCP no oficiales son "vectores activos de baneo" — [Superads](https://www.superads.ai/blog/facebook-ads-mcp) (fuente de proveedor, opinión)
- **Restricciones para salud y bienestar (relevante para EleviaMD):**
  - Desde inicios de 2025, Meta clasifica a los anunciantes de salud y bienestar con restricción parcial o total para optimizar hacia eventos de fondo de embudo (Purchase, Lead, citas).
  - En los casos más severos se bloquea todo el seguimiento de conversiones.
  - La restricción afecta custom conversions y audiencias personalizadas o lookalike.

  Fuentes: [Accelerated Digital Media](https://www.accelerateddigitalmedia.com/insights/guide-to-social-media-health-ad-restrictions-2026/); [Pixelflow docs](https://docs.pixelflow.so/what-are-meta-s-health-and-wellness-restrictions-and-how-do-they-affect-tracking-ce3t3); [Sagapixel](https://sagapixel.com/meta-ads/facebook-ads-3-tiers/). Todas son fuentes de agencias o proveedores, no de Meta.

### Inferences
- Para EleviaMD lo práctico es una sola app de Meta tipo Business, ligada al Business Manager de EleviaMD, con un **System User** con rol de administrador de las cuentas publicitarias y un token de larga duración guardado como secreto en Vercel o Supabase Vault. Como EleviaMD solo gestiona sus propias cuentas, probablemente no necesita Advanced/Full Access para el MCP. Para la Marketing API sí conviene llegar a Full, y es fácil con 500 llamadas en 15 días.
- Los límites de "4 cambios de presupuesto por hora por ad set" y "10 cambios de spend cap por día" deben estar en el agente como restricciones duras. Si no, el agente provocará bloqueos de una hora.
- Debido a las restricciones de salud, el agente no debe asumir que puede optimizar hacia Lead o Purchase. Antes de proponer un objetivo debe consultar el estado de la fuente de datos (pixel/CAPI) en Events Manager.
- Conviene construir sobre la estructura Advantage+ unificada (v25/v26). No hay que escribir código para ASC/AAC.

### Gaps
- No verifiqué en la fuente primaria los detalles de System User tokens ni de los permisos `ads_management`, `ads_read` y `business_management`. Se omiten por falta de fetch; están documentados en developers.facebook.com.
- No consulté la documentación oficial de Conversions API ni de Special Ad Categories en 2026. Pendiente: confirmar si los anuncios de salud en México requieren alguna categoría especial. Las categorías conocidas son vivienda, empleo, crédito y temas sociales/políticos; salud no es una de ellas, pero no lo verifiqué.
- No verifiqué si v26.0 cambió los límites o la fecha de pausa de ASC/AAC: el post de febrero estimaba "sept 2026".
- No encontré documentación oficial de Meta sobre las restricciones de salud y bienestar; solo fuentes secundarias.
- No investigué la disponibilidad del MCP de Meta por región, incluido México.

## 2. Google Ads API: niveles de token, MCC, OAuth, aprobación, límites, PMax y Demand Gen, MCP

### Takeaway
La versión más reciente de la Google Ads API es la **v26 (14 oct 2026)**. Google ahora publica versiones mayores aproximadamente cada trimestre y menores mensualmente. El developer token tiene varios niveles:

| Nivel | Cuentas | Operaciones por día | Revisión |
|---|---|---|---|
| Test | solo prueba | — | — |
| Explorer | prueba y producción | 2,880 | — |
| Basic | prueba y producción | 15,000 | ~2–5 días hábiles |
| Standard | prueba y producción | ilimitadas | ~10 días hábiles |

Google tiene un **servidor MCP oficial y open source** (`googleads/google-ads-mcp`) orientado a lectura, con las herramientas `search` (GAQL), `list_accessible_customers` y `get_resource_metadata`. Para escribir (crear campañas) se necesita la API REST o gRPC directa, o un MCP de terceros.

### Cited Findings
- **Versiones** (fuente: [Google Ads API release notes](https://developers.google.com/google-ads/api/docs/release-notes)):

  | Versión | Fecha |
  |---|---|
  | v26 | 2026-10-14 |
  | v25.2 | 2026-09-23 |
  | v25.1 | 2026-08-19 |
  | v25 | 2026-07-22 |
  | v24.2 | 2026-06-24 |
  | v24.1 | 2026-05-13 |
  | v24 | 2026-04-22 |
  | v23 | 2026-01-28 |

  La página de release notes no lista fechas de sunset; remite a un "Deprecation and sunset timetable".
- **Cadencia:** v23 inició el ciclo de lanzamientos más rápidos de 2026 — [Search Engine Land](https://searchengineland.com/google-ads-api-v23-kicks-off-faster-releases-for-2026-468104); [Google Ads Developer Blog: v23](https://ads-developers.googleblog.com/2026/01/announcing-v23-of-google-ads-api.html?m=1)
- **Cambios por versión relevantes:**
  - v23: reporte de PMax por tipo de red (Search, Gmail, YouTube, Display, Discover, Maps) y fechas/horas de inicio y fin de campaña.
  - v24.1: imágenes estáticas en Demand Gen y Experiments para AI Max, Video, Demand Gen y PMax.
  - v24.2: automatización de assets de Demand Gen (texto de landing page para video responsive ads), activada por defecto.
  - v22: introdujo `AssetGenerationService`.

  Fuentes: [Release notes](https://developers.google.com/google-ads/api/docs/release-notes); [PPC Land v24.1](https://ppc.land/google-ads-api-v24-1-adds-mobile-segments-passkeys-and-new-experiment-types/); [PPC Land PMax placements](https://ppc.land/google-finally-lets-developers-see-where-performance-max-ads-actually-run/)
- **Niveles de acceso:**
  - Test Account Access: solo cuentas de prueba.
  - Explorer: producción hasta 2,880 operaciones por día; algunas funciones bloqueadas, como crear cuentas.
  - Basic: 15,000 operaciones por día. Hay un conflicto: unas copias de la página dicen 5 días hábiles de revisión y otras dicen 2.
  - Standard: ilimitado, 10 días hábiles, reservado a quien necesite operaciones ilimitadas.

  Fuente: [Access Levels and Permissible Use](https://developers.google.com/google-ads/api/docs/api-policy/access-levels); [Developer Token](https://developers.google.com/google-ads/api/docs/first-call/dev-token)
- **Cambio en la autorización por proyecto de Google Cloud:**
  - v25.1 agregó el error `CLOUD_PROJECT_NOT_APPROVED_FOR_PRODUCTION`. Aparece cuando un proyecto de Google Cloud con nivel TEST hace requests a una cuenta que no es de prueba — [Release notes](https://developers.google.com/google-ads/api/docs/release-notes)
  - La documentación de niveles de acceso menciona un bug: algunos proyectos que subieron de nivel después del 9 sep 2026 reciben errores de autorización en producción. El workaround temporal es usar un proyecto de Google Cloud nuevo — [Access Levels](https://developers.google.com/google-ads/api/docs/access-levels?hl=en)
  - Un blog de terceros afirma que Google "retiró los developer tokens" el 9 sep 2026 y ligó el acceso al proyecto de Cloud. **No está verificado** y otras guías lo contradicen — [Enrich Labs](https://www.enrichlabs.ai/blog/google-ads-mcp-2026)
- **MCP oficial:** repo `github.com/googleads/google-ads-mcp`. Herramientas: `list_accessible_customers`, `search` (GAQL) y `get_resource_metadata`. Con `tools_config.yaml` se activan o desactivan herramientas. Requiere developer token y OAuth — [GitHub googleads/google-ads-mcp](https://github.com/googleads/google-ads-mcp); [Google Ads MCP server: Developer integration guide](https://developers.google.com/google-ads/api/docs/developer-toolkit/mcp-server)
  - Fuentes de terceros lo describen como de solo lectura: no puede cambiar pujas, pausar campañas ni crear assets. Una de ellas da como fecha de lanzamiento el 28 abr 2026 — [Enrich Labs](https://www.enrichlabs.ai/blog/google-ads-mcp-2026); [Adspirer](https://www.adspirer.com/blog/why-not-google-free-mcp-server)
  - La documentación de Google también lista en su "Developer toolkit" unas "Google Ads API agent skills" y un Developer Assistant con Gemini — [Release notes (navegación)](https://developers.google.com/google-ads/api/docs/release-notes)
- **MCP de terceros con escritura y aprobación humana:** por ejemplo, Markifact — [Thailand Business News (nota de prensa)](https://www.thailand-business-news.com/pr-news/markifact-launches-google-ads-mcp-server-for-claude-and-chatgpt-with-human-approved-changes)
- **Agentes nativos de Google:**
  - Ads Advisor y Analytics Advisor llegaron a todas las cuentas en inglés en diciembre de 2025 — [PPC Land](https://ppc.land/google-launches-ads-and-analytics-advisors-for-all-english-accounts/)
  - En Google Marketing Live 2026 se presentó **Ask Advisor**, que une Ads, Analytics, Marketing Platform y Merchant Center. Está en beta limitada para cuentas en inglés y su despliegue amplio está previsto para fines de 2026 — [PPC Land](https://ppc.land/googles-ask-advisor-unifies-ads-analytics-and-commerce-in-one-ai-agent/); [eMarketer](https://www.emarketer.com/content/google-agentic-ai-ad-buying-part-of-new-industry-norm)

### Inferences
- Configuración sugerida para EleviaMD:
  - Una cuenta de administrador (MCC) que contenga la cuenta de anuncios de EleviaMD.
  - Developer token emitido desde el MCC.
  - Proyecto de Google Cloud con OAuth (refresh token de un usuario administrador).
  - Pedir Basic Access desde el inicio: 15,000 operaciones por día alcanzan de sobra para una sola clínica.
- Para lectura, el agente puede usar el MCP oficial o GAQL directo. Para crear Search, PMax o Demand Gen hay que usar `GoogleAdsService.Mutate` directo, idealmente con la librería oficial `google-ads-api` o REST. Lo recomendable es crear todo en estado PAUSED y que un humano lo active.
- Ask Advisor y Ads Advisor solo están en inglés y en beta. No sustituyen a un agente propio para México en español.

### Gaps
- No obtuve el detalle oficial de cómo crear PMax y Demand Gen vía API (asset groups, requisitos mínimos de assets) ni el flujo de subida de assets en 2026.
- No obtuve las fechas de sunset de v23 a v26.
- No confirmé si el developer token sigue siendo obligatorio después del 9 sep 2026, ni cómo funciona exactamente el nuevo modelo de aprobación por proyecto de Cloud.
- No confirmé si el MCP oficial de Google agregó herramientas de escritura después del lanzamiento.
- No investigué la política de Google Ads para servicios de salud en México (certificaciones, medicamentos con receta).

## 3. TikTok API for Business / Marketing API

### Takeaway
TikTok exige crear una app de desarrollador en el portal de TikTok API for Business y obtener su aprobación. Los tiempos reportados van de 2–3 días hábiles a 1–2 semanas. La API vigente es `/open_api/v1.3/`. TikTok está migrando la gestión de campañas hacia los endpoints **Upgraded Smart+** (`/smart_plus/`). La documentación oficial no fue accesible para esta investigación, así que los límites, scopes, Events API y disponibilidad en México quedan como gaps.

### Cited Findings
- **Registro y aprobación:** la app se registra en el portal de la Marketing API y su estado se revisa en "My Apps". Al aprobarse se obtienen el App ID y el Secret para generar tokens. La aprobación "puede tardar 2–3 días hábiles" — [Treasure Data docs](https://docs.treasuredata.com/int/guides-for-creating-tiktok-marketing-api-developer-account-and-application)
  - Una guía de terceros habla de 1–2 semanas para la aprobación del acceso a la API — [Unified.to](https://unified.to/blog/how_to_get_your_tiktok_ads_api_key)
  - Una fuente secundaria menciona además onboarding en Business Center, revisión de sandbox a producción, verificación del negocio y auditoría de seguridad de datos — [Rapid Developers](https://rapidevelopers.com/bolt-ai-integrations/tiktok-ads) (no verificado)
- **Portales distintos:** "TikTok for Developers" es un portal distinto. Las APIs de marketing y de campañas están en TikTok for Business — [TikTok for Developers FAQ](https://developers.tiktok.com/doc/getting-started-faq)
- **Endpoints:**
  - Endpoint clásico de campañas: `POST /open_api/v1.3/campaign/create/` — [PyPI tiktok-business-api-sdk-official](https://pypi.org/project/tiktok-business-api-sdk-official/1.0.0)
  - Hay endpoints de Smart+ bajo `/smart_plus` — [Jentic](https://jentic.com/apis/business-api.tiktok.com/tiktok-marketing.md) (tercero)
  - Según una guía, TikTok unificó la gestión de campañas bajo la "Upgraded Smart+ API", que reemplaza al endpoint antiguo de creación de campañas — [KeyAPI](https://www.keyapi.ai/blog/how-to-use-tiktok-api-for-marketing-automation) (tercero, no verificado)
  - TikTok agregó endpoints de datos de Smart+; Fivetran empezó a soportarlos el 2 feb 2026 — [Fivetran community](https://support.fivetran.com/hc/en-us/community/posts/37888352895639-Connector-Improvement-Add-support-for-TikTok-SmartPlus-Data)
  - Al copiar una campaña Upgraded Smart+, la campaña copiada queda en DISABLE, pero sus ad groups y anuncios quedan en ENABLE — [Composio](https://composio.dev/toolkits/tiktok_ads/framework/atomic-agent.md)
- **Descripción oficial:** la Marketing API permite "crear y administrar anuncios y realizar una amplia variedad de otras tareas" — [TikTok Ads Help: About API for Business](https://ads.tiktok.com/help/article/marketing-api?lang=en) (actualizado en sep 2025)
- **Límites:** TikTok no publica los límites exactos de la Ads API; se comunican al obtener acceso — [webscraping.ai](https://webscraping.ai/faq/tiktok-scraping/what-is-the-rate-limit-for-tiktok-s-api-and-how-does-it-affect-scraping) (fuente débil)
  - Las APIs generales de TikTok for Developers usan límites por endpoint con ventana de 1 minuto y responden HTTP 429 `rate_limit_exceeded` al excederlos — [TikTok API v2 rate limit](https://developers.tiktok.com/doc/tiktok-api-v2-rate-limit) (no es la Ads API)

### Inferences
- TikTok es la plataforma con más fricción y peor documentada públicamente. Conviene implementarla en una fase posterior a Meta y Google.
- El detalle de Composio (ad groups y anuncios copiados quedan en ENABLE) muestra un riesgo concreto: el agente siempre debe verificar el estado de cada objeto creado y dejarlo pausado explícitamente.

### Gaps
- Scopes exactos de la app, flujo de OAuth (auth_code y access token de larga duración), parámetros de Smart+ create, subida de creativos (video/image upload), Events API (versión, server-side) y límites QPS. No logré acceder a business-api.tiktok.com/portal/docs.
- Disponibilidad en México: no encontré una fuente que confirme que TikTok Ads y su API están disponibles para anunciantes mexicanos, ni las restricciones de salud de TikTok específicas para México. Es probable que estén disponibles, pero no está verificado.
- No investigué si existe un MCP oficial de TikTok; solo encontré listados de terceros ([MCP Playground](https://mcpplaygroundonline.com/mcp-servers/tiktok.md)).

## 4. Arquitectura del agente: ciclo, memoria, experimentos, guardrails, herramientas existentes, MCP vs REST, jobs programados

### Takeaway
El estado del arte son agentes que proponen y ejecutan dentro de límites definidos por humanos: topes de presupuesto, límites de cambio diario, umbrales de aprobación y bloqueo del objetivo de la campaña. Las fallas típicas son la erosión gradual de los guardrails y la optimización hacia inventario barato de baja intención. Las propias plataformas (Meta MCP, Google Ask Advisor) ya ofrecen capacidades agénticas, pero sin guardrails de negocio documentados: esos le tocan a EleviaMD.

### Cited Findings
- **Guardrails recomendados:**
  - Topes de presupuesto por campaña, día y ubicación.
  - Bid caps.
  - Exclusiones de brand safety.
  - "Objective locks", para que el agente no cambie de objetivo en silencio.
  - Los humanos definen los guardrails y conservan el veto sobre cambios mayores.

  Fuente: [Moburst](https://www.moburst.com/blog/ai-powered-media-buying-oversight-for-ad-agents/)
- **Fallas observadas:**
  - Los guardrails "se dejan erosionar gradualmente, una pequeña excepción a la vez".
  - Los agentes tienden a gastar de más en inventario barato de baja intención, que infla métricas de volumen. La mitigación es monitorear por segmento (ubicación, geo, dispositivo).

  Fuente: [Moburst](https://www.moburst.com/blog/ai-powered-media-buying-oversight-for-ad-agents/)
- **Guardrails de reasignación de presupuesto:**
  - Cambio diario máximo.
  - Umbrales de aprobación por monto.
  - Respetar las fases de aprendizaje mínimas.
  - Criterio de confianza de datos.
  - Usar reglas deterministas para umbrales claros (CPA, pacing) y razonamiento del LLM para el contexto.
  - Empezar con un canal y un objetivo.
  - La reasignación autónoma cross-channel en tiempo real sigue siendo una prueba de concepto para empresas medianas. Un dato de Bitkom 2026 dice que el 33% de los usuarios de IA reportan costos mayores a lo esperado.

  Fuente: [blckalpaca](https://blckalpaca.at/en/knowledge-base/ai-agents/marketing-automation-ai-agents/budget-allocation-agents-paid-ads)
- **Recomendación general de Anthropic sobre agentes:** usar la solución más simple posible, preferir flujos de trabajo predefinidos a agentes autónomos cuando la tarea es predecible, y agregar puntos de control humano y condiciones de parada — [Anthropic: Building effective agents](https://www.anthropic.com/engineering/building-effective-agents)
- **Experimentos con soporte nativo de las plataformas:**
  - El MCP de Meta incluye creación de A/B tests y conversion lift studies — [Meta Ads MCP Server](https://developers.facebook.com/blog/post/2026/07/16/meta-ads-mcp-server/)
  - Google Ads API v24.1 extendió Experiments a PMax, Demand Gen, Video y AI Max — [PPC Land](https://ppc.land/google-ads-api-v24-1-adds-mobile-segments-passkeys-and-new-experiment-types/)
- **Agentes nativos de las plataformas:**
  - Google Ads Advisor puede diagnosticar, generar insights y automatizar optimizaciones — [eMarketer](https://www.emarketer.com/content/google-agentic-ai-ad-buying-part-of-new-industry-norm)
  - Ask Advisor funciona como orquestador sobre agentes especializados — [Pasquale Pillitteri](https://pasqualepillitteri.it/en/news/3215/google-ask-advisor-ai-agent-marketing-live-2026) (secundaria)
- **MCP oficiales:**
  - El MCP de Meta es oficial y tiene escritura, pero las herramientas se liberan gradualmente y no tiene guardrails documentados — [Meta blog](https://developers.facebook.com/blog/post/2026/07/16/meta-ads-mcp-server/)
  - El MCP de Google permite restringir herramientas con `tools_config.yaml` — [GitHub](https://github.com/googleads/google-ads-mcp)

### Inferences
Estas inferencias son propuesta de diseño, no hechos citados.

- **Ciclo del agente.** Un workflow determinista con el LLM en pasos acotados, no un agente libre:
  1. **Sync** (cron) de métricas a Postgres.
  2. **Análisis** por segmento, geo y creativo, contra el histórico.
  3. **Propuesta** estructurada en JSON validado, con hipótesis, presupuesto, audiencia, creativos y métrica de éxito.
  4. **Chequeo automático** de política y límites (reglas duras en código, no en el prompt).
  5. **Aprobación humana** según el umbral.
  6. **Ejecución** vía API, creando todo en PAUSED y activándolo solo después de la aprobación.
  7. **Monitoreo** con reglas de stop-loss.
  8. **Evaluación** al terminar el experimento y escritura de "aprendizajes" en memoria.
- **Memoria en Supabase.** Tablas sugeridas:

  | Tabla | Contenido |
  |---|---|
  | `ad_accounts` | cuentas publicitarias |
  | `campaigns`, `ad_sets`, `ads`, `creatives` | espejo de los IDs de cada plataforma |
  | `metrics_daily` | métricas por objeto, fecha y breakdown |
  | `proposals` | estado: draft → approved → executed → rejected |
  | `experiments` | hipótesis, variantes, holdout, métrica primaria, MDE, fecha de cierre |
  | `learnings` | conclusión, evidencia, confianza; opcionalmente con embeddings vía pgvector para recuperarlos al proponer |
  | `audit_log` | append-only: quién o qué, payload de la API, respuesta |
  | `guardrail_config` | límites configurables |

- **Guardrails duros en código:**
  - Tope de gasto diario y mensual por plataforma.
  - Tope por campaña nueva.
  - Cambio máximo de presupuesto de ±20–30% por día.
  - Respetar los límites de la API: Meta permite 4 cambios de presupuesto por hora por ad set y 10 cambios de spend cap por día.
  - Usar el spend cap a nivel cuenta de la propia plataforma como red de seguridad.
  - Kill switch global: un flag en la base de datos que bloquea todas las escrituras y un job que pausa todo.
  - Roles: marketing propone o aprueba hasta X; dirección aprueba arriba de X.
  - Lista de claims médicos prohibidos con revisión por LLM + reglas antes de enviar el creativo.
- **MCP vs REST.** Para un backend en Vercel con Gemini, lo más robusto es **REST directo** envuelto en funciones propias tipadas, que exponer como tools a Gemini. Así los guardrails viven en esas funciones. Los MCP oficiales sirven para exploración y análisis ad hoc (por ejemplo, desde Claude). La escritura del MCP de Meta tiene una disponibilidad gradual que no se controla.
- **Jobs programados.** Opciones:
  - Vercel Cron para el sync diario e intradía de métricas (Insights asíncrono en Meta y GAQL en Google).
  - pg_cron o Edge Functions de Supabase como alternativa.
  - Para trabajos largos, colas o reintentos con backoff, respetando los headers de uso de Meta.

### Gaps
- No encontré documentación primaria sobre cómo funcionan las reglas automáticas de Madgicx y Birch/Revealbot, ni casos públicos documentados de sobregasto de agentes. La búsqueda no devolvió material de esas herramientas.
- No encontré documentación oficial de Meta sobre su roadmap de "automatización total de anuncios con IA" para 2026.
- No consulté guías específicas de Google sobre guardrails para agentes de Gemini ni la documentación de Interactions API (fuera del alcance de la búsqueda realizada).
- No consulté la documentación de Vercel Cron 2026 (límites por plan, duración máxima de funciones).
