# Regulación y políticas publicitarias para EleviaMD (Meta, Google, TikTok, México) — estado a octubre 2026

> Notas de investigación, no asesoría legal. Fecha de corte: 26-oct-2026. Fuentes primarias usadas cuando fue posible: texto del Reglamento de la LGS en Materia de Publicidad (RLGSMP, última reforma DOF 08-09-2022) y de la Ley General de Salud (LGS, últimas reformas DOF 15-01-2026), ambos descargados de diputados.gob.mx; páginas oficiales de Meta Transparency Center, Google Ads Policy Help y TikTok Ads Help Center. Varias páginas de plataforma estaban truncadas o dieron 404; se marca donde aplica.

## 1. Meta (Facebook/Instagram): salud y bienestar, pérdida de peso, medicamentos de receta, atributos personales y datos de salud

### Takeaway
Meta permite anunciar telemedicina "en general" sin autorización escrita, pero **prohíbe anunciar medicamentos de receta fuera de EE. UU., Canadá y Nueva Zelanda**, así que en México EleviaMD no puede promover GLP-1/semaglutida/tirzepatida ni péptidos por nombre o como producto. Anuncios de peso/salud/cosmética deben segmentarse a 18+, no pueden mostrar "pellizcar grasa" ni frases de inferioridad física, y el texto no puede afirmar ni insinuar que el usuario tiene una condición médica ("¿Tienes diabetes?").

### Cited Findings
- Medicamentos de receta: "Only target people in eligible countries (United States, Canada or New Zealand)"; "Meta requires online pharmacies and telehealth providers to be actively certified with LegitScript"; prohibido segmentar medicamentos de receta a menores de 18; deben acreditar licencias. — [Meta, Drugs & Pharmaceuticals](https://transparency.meta.com/policies/ad-standards/restricted-goods-services/drugs-pharmaceuticals/)
- "Ads promoting telehealth services in general" no requieren autorización escrita. México sólo aparece en la lista de países para productos de cáñamo (hemp), no para medicamentos de receta. — [Meta, Drugs & Pharmaceuticals](https://transparency.meta.com/policies/ad-standards/restricted-goods-services/drugs-pharmaceuticals/)
- Productos dietéticos, de salud y de pérdida de peso "must be targeted to people at least 18 years or older"; lo mismo para productos/procedimientos/cirugías cosméticas. Exentos: bienestar general (fitness), alimentos/proteína, belleza no permanente, dental. — [Meta, Health & Wellness](https://transparency.meta.com/policies/ad-standards/restricted-goods-services/health-wellness/)
- Pérdida de peso: prohibido "Close up on specific body area by pinching fat"; prohibido afirmar resultados sólo con productos que se usan (wearables); productos dietéticos que muestran personas deben "clearly indicate the time taken to achieve noticeable results"; productos de pérdida de peso con receta se rigen por la política de Drugs & Pharmaceuticals. — [Meta, Health & Wellness](https://transparency.meta.com/policies/ad-standards/restricted-goods-services/health-wellness/)
- Prohibidas "statements of inferiority about physical appearance" (contenido negativo que ataca apariencia, partes del cuerpo o higiene). — [Meta, Health & Wellness](https://transparency.meta.com/policies/ad-standards/restricted-goods-services/health-wellness/)
- Antes/después: permitido explícitamente para productos/procedimientos cosméticos; el changelog muestra actualización del 22-jul-2026. — [Meta, Health & Wellness](https://transparency.meta.com/policies/ad-standards/restricted-goods-services/health-wellness/). Una fuente secundaria afirma que desde el 22-jul-2026 Meta ya no prohíbe antes/después en pérdida de peso dirigida a adultos — [Aixel](https://aixel.io/blog/meta-health-wellness-ad-restrictions-2026); otra guía 2026 dice que afirmaciones tipo "baja 10 kg en 30 días" siguen prohibidas — [Bach.ai](https://www.wittelsbach.ai/blog/wellness-product-meta-ads-compliance-creative) (conflicto; ver Gaps).
- Atributos personales: prohibido afirmar o insinuar atributos de la persona, incluida salud física o mental (condiciones médicas); los anuncios no pueden implicar conocimiento de información médica del usuario o su familia; recomienda enfocar en beneficios del servicio. — [Meta, Privacy violations and personal attributes](https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/)
- El uso de "you/tú" junto con un atributo prohibido es violación aunque esté en forma de pregunta. — [Jon Loomer (secundaria)](https://www.jonloomer.com/qvt/personal-attributes-and-ad-rejections/)
- Restricción de datos de salud: desde enero 2025 Meta clasifica dominios de salud/bienestar y bloquea eventos estándar de fondo de embudo (p. ej. Purchase) en restricción parcial; audiencias personalizadas basadas en esos eventos dejan de funcionar; restricción total puede aplicarse a todos los eventos por región. — [Pixelflow docs](https://docs.pixelflow.so/troubleshooting/what-are-meta-s-health-and-wellness-restrictions-and-how-do-they-affect-tracking-ce3t3); [OuterBox](https://www.outerboxdesign.com/?p=29034); [Angler](https://getangler.ai/blog/what-metas-2025-data-restrictions-mean-for-health-and-wellness-brands) (fuentes de practicantes, no Meta oficial).

### Inferences
- Para México: Meta no ofrece vía de certificación (LegitScript) que habilite anuncios de medicamentos de receta, porque México no es país elegible. LegitScript sólo sería relevante si se segmentara EE. UU./CA/NZ. El generador debe bloquear cualquier nombre de fármaco de receta (semaglutida, Ozempic, Wegovy, tirzepatida, Mounjaro, liraglutida, Saxenda, metformina, etc.) y de péptidos en anuncios de Meta México.
- Mensajes permitidos probables: "consulta médica en línea con endocrinólogos/médicos certificados", "programa de control de peso supervisado por médicos", "plan personalizado" — sin nombrar fármacos ni prometer resultados.
- Redacción: usar tercera persona o institucional ("Programa para personas que viven con diabetes tipo 2") en vez de "¿Tienes diabetes?" / "¿Sufres de sobrepeso?".
- Segmentación: siempre 18+ (recomendable 18+ incluso para bienestar general, por consistencia con COFEPRIS y TikTok).
- Medición: esperar restricciones del píxel; planear optimizar a eventos de embudo alto o eventos personalizados sin datos de salud, y evitar enviar parámetros de condición médica (además lo exige la LFPDPPP, ver §5).

### Gaps
- No se pudo verificar el texto exacto de Meta sobre antes/después en pérdida de peso posterior al 22-jul-2026 (página oficial resumida no mencionó prohibición explícita, fuentes secundarias en conflicto). Recomendación conservadora: no usar antes/después de peso.
- No se encontró ejemplo oficial con "diabetes"; la regla general sí está confirmada.
- No hay lista oficial de países para la restricción de datos de salud de Meta; verificar en Events Manager de la cuenta.

## 2. Google Ads: Healthcare & medicines, servicios de medicamentos de receta, sustancias no aprobadas, segmentación personalizada

### Takeaway
México sí está en la lista de ubicaciones donde se pueden promover algunos "servicios relacionados con medicamentos de receta" (farmacia en línea / telemedicina), **pero sólo con certificación de Google**, y en México no se permite usar términos de medicamentos de receta en anuncios/landing con fines promocionales (excepto keyword-targeting por certificados). Salud es categoría sensible: no audiencias propias/remarketing para personalización.

### Cited Findings
- Servicios de medicamentos de receta: Google "restricts the promotion of services related to the online prescribing, dispensing, and sale of prescription drugs"; México está entre las ~31 ubicaciones permitidas; "Advertisers must be certified in order to serve ads for prescription drug services"; categorías de certificación incluyen Online Pharmacy o Telemedicine; para algunas puede requerirse acreditación de terceros "(for example, from LegitScript, NABP, or G2)". — [Google, Prescription drug services](https://support.google.com/adspolicy/answer/15598647)
- Pujar por keywords con términos de medicamentos de receta: sólo en 23 ubicaciones (AU, AT, BE, CA, CZ, DK, EE, DE, ID, IL, JP, KE, LT, NZ, NL, NO, PH, PT, SG, SK, ZA, UK, US); **México no está**. — [Google, Prescription drug services](https://support.google.com/adspolicy/answer/15598647)
- Actualización oct-2025 (aplicación desde 29-oct-2025): fuera de CA, NZ y US "You may not use prescription drug terms for promotional purposes"; "online pharmacies and telemedicine providers may keyword-target prescription drug terms with certification"; usos no promocionales (alertas regulatorias, campañas de salud pública) permitidos. — [Google, Update to Healthcare and Medicines Policy (Oct 2025)](https://support.google.com/adspolicy/answer/16606361) (nota: la página de servicios dice que México no está en la lista de keywords; hay tensión entre ambas páginas sobre keyword targeting en MX).
- Fabricantes farmacéuticos pueden promover medicamentos de receta sólo en Canadá, NZ y EE. UU.; México aparece sólo para OTC. — [Google, Pharmaceutical manufacturers](https://support.google.com/adspolicy/answer/15597836) (vía resumen de búsqueda)
- Productos no permitidos "regardless of any claims of legality": efedra, hCG para control de peso, ciertos DHEA, y una lista no exhaustiva de fármacos/suplementos no aprobados; productos que impliquen ser equivalentes a fármacos de receta. Prohibida la "Promotion of speculative and/or experimental medical treatments". — [Google, Healthcare and medicines](https://support.google.com/adspolicy/answer/176031?hl=en)
- Google prohíbe ofrecer medicamentos de receta sin receta y segmentar ubicaciones donde no se tiene licencia (violación grave); se espera que el anunciante conozca la ley local. — [Google, Healthcare and medicines](https://support.google.com/adspolicy/answer/176031?hl=en)
- Personalización: "Health" es categoría de interés sensible; anunciantes en categorías sensibles no pueden usar audiencias curadas por el anunciante (remarketing, customer match), sólo audiencias predefinidas de Google; no se pueden usar listas de remarketing negativas para personalización positiva. — [Google, Personalized advertising](https://support.google.com/adspolicy/answer/143465)
- Caso secundario: anuncios de semaglutida/tirzepatida compuesta fueron rechazados repetidamente hasta obtener LegitScript (mercado EE. UU.). — [Visionary Marketing (caso de proveedor)](https://visionary-marketing.co.uk/case-studies/biopreventative-glp-1-google-ads-legitscript-compliance)

### Inferences
- Si EleviaMD quiere que su landing mencione que se prescriben medicamentos (o que el anuncio sugiera "tratamiento médico para bajar de peso" con fármacos), debería solicitar la certificación de Google de "Telemedicine" para México. Sin certificación: anunciar sólo consulta médica/programa, sin términos de receta en anuncio ni landing (la landing también se revisa).
- Péptidos como BPC-157, TB-500, GHK-Cu inyectable, CJC-1295/ipamorelina: alta probabilidad de caer en "unapproved pharmaceuticals" o "experimental treatments"; tratarlos como prohibidos en anuncio y en landing indexada para Ads.
- No usar remarketing ni Customer Match basados en visitas a páginas de diabetes/peso en Google.

### Gaps
- No se obtuvo la sección "location specifics" para México (qué licencia COFEPRIS/aviso de funcionamiento pide Google para certificar telemedicina, y si exige LegitScript en MX).
- No se confirmó si BPC-157 aparece nominalmente en la lista no exhaustiva de Google.
- Contradicción sobre keyword targeting de términos de receta en México (página de servicios vs. actualización oct-2025).

## 3. TikTok: control de peso, medicamentos de receta, servicios médicos en México

### Takeaway
TikTok es la plataforma más restrictiva: **medicamentos de receta no permitidos en México**; clínicas/instituciones médicas permitidas sólo si están registradas ante autoridad local y con 18+; claims de peso sólo 18+ y sin promesas exageradas, garantizadas o "fáciles", sin vergüenza corporal.

### Cited Findings
- México: "Prescription medicine: not allowed"; OTC y dispositivos permitidos con prueba de aprobación/certificación y 18+; "Cosmetic clinics, medical institutions, and pharmacies: allowed if registered with local authorities", 18+; cirugía plástica no permitida; suplementos permitidos con aviso en español sobre riesgos y efectos; productos médicos/herbolarios que dicen curar no permitidos; cosméticos sin claims médicos. — [TikTok, Healthcare and Pharmaceuticals](https://ads.tiktok.com/help/article/tiktok-ads-policy-healthcare-pharmaceuticals)
- Algunos mercados (Austria, Rumania) prohíben servicios de telemedicina/diagnóstico remoto; la página no lo indica para México. — [TikTok, Healthcare and Pharmaceuticals](https://ads.tiktok.com/help/article/tiktok-ads-policy-healthcare-pharmaceuticals)
- Peso: prohibidos claims exagerados o dañinos, desórdenes alimenticios, resultados irreales, "fáciles o garantizados"; prohibido afirmar pérdida de peso sólo con producto sin dieta/ejercicio; claims de peso "restricted to audiences aged 18 years or older". — [TikTok, Weight Management and Body Image](https://ads.tiktok.com/help/article/tiktok-ads-policy-weight-management)
- Imagen corporal: no "explicitly shame users about their bodies"; prohibido implicar forma "correcta/perfecta" de verse, o que la apariencia da éxito, felicidad, popularidad, confianza o autoestima. — [TikTok, Weight Management and Body Image](https://ads.tiktok.com/help/article/tiktok-ads-policy-weight-management)
- México no aparece en la lista de mercados con productos de peso permitidos (suplementos, reemplazos de comida, cirugía) en la parte leída de la página. — [TikTok, Weight Management](https://ads.tiktok.com/help/article/tiktok-ads-policy-weight-management)
- Postura histórica: TikTok "do[es] not permit ads for weight loss drugs or supplements" (declaración 2023). — [STAT News](https://www.statnews.com/2023/07/19/tiktok-wegovy-ozempic-weight-loss-drugs-obesity/)
- Telesalud: guía secundaria indica que puede promoverse la plataforma con límites en claims por condición, y que el sistema automático rechaza por palabras clave de salud. — [Ours Privacy (secundaria)](https://oursprivacy.com/learn/platform-guides/tiktok-ads-for-healthcare-can-you-advertise-medical-services-on-tiktok)

### Inferences
- En TikTok México: anunciar a EleviaMD como "institución médica/servicio de salud" registrada (aviso de funcionamiento, permiso/aviso de publicidad COFEPRIS) con 18+; nunca nombres de fármacos, péptidos, jeringas/plumas, ni "programa de pérdida de peso" con métricas de kg. Branded content/influencers también sujeto a política de contenido de marca.

### Gaps
- La página de requisitos por mercado no mostró la sección de México (truncada); no se confirmó qué documentos exige TikTok México (p. ej. permiso COFEPRIS).
- No se confirmó si "programas de control de peso médicos" (servicio, no producto) están permitidos en México; México no aparece en la lista de mercados de peso — tratar como de alto riesgo.

## 4. México: LGS, RLGSMP, COFEPRIS (aviso/permiso), servicios médicos, productos milagro, influencers, GLP-1/péptidos, telesalud, PROFECO

### Takeaway
En México, **la publicidad dirigida al público general sólo puede ser de medicamentos de libre venta** (LGS art. 310): anunciar GLP-1/semaglutida/tirzepatida o cualquier fármaco de receta al público es ilegal, independientemente de la plataforma. La publicidad de servicios de salud de un establecimiento (clínica) requiere **permiso** de COFEPRIS (RLGSMP art. 79-I), la de médicos individuales requiere **aviso** 5 días previos (art. 86-I, 87), y "servicios y procedimientos de embellecimiento" requieren permiso (art. 79-VI). Todo anuncio de profesionales debe mostrar institución que expidió el título y cédula (art. 19).

### Cited Findings
**Ley General de Salud (últimas reformas DOF 15-01-2026)** — [LGS, Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGS.pdf)
- Art. 300: la Secretaría de Salud autoriza la publicidad referente a la salud, tratamiento de enfermedades, ejercicio de disciplinas para la salud y productos/servicios de la Ley.
- Art. 301: requiere autorización la publicidad que promueva uso/venta de insumos para la salud y productos/servicios que determine el reglamento. Art. 301 bis: el reglamento define los casos de sólo aviso.
- Art. 304: la clave de autorización de publicidad debe aparecer en el material publicitario impreso (no dentro de la leyenda precautoria); las resoluciones de autorización no pueden usarse con fines comerciales/publicitarios (p. ej. "aprobado por COFEPRIS" como claim).
- Art. 305: responsables, anunciantes, agencias y medios difusores se ajustan al título.
- Art. 306: la información sobre beneficios debe ser comprobable; mensaje orientador y educativo; no inducir conductas nocivas ni atentar contra la dignidad, "en particular de la mujer"; no contravenir lineamientos de prevención/tratamiento de la SSA.
- Art. 310: "La publicidad dirigida a la población en general sólo se efectuará sobre medicamentos de libre venta y remedios herbolarios", con la leyenda "Consulte a su médico". La publicidad a profesionales de la salud es exclusiva para ellos.
- Art. 311: sólo se autoriza publicidad de medicamentos con base en los fines registrados (no off-label: p. ej. semaglutida registrada para diabetes no puede anunciarse para pérdida de peso si no tiene esa indicación en ese producto).
- Arts. 71 Bis–71 Octies (Capítulo VI Bis "Salud Digital", adicionado DOF 15-01-2026): define telesalud/telemedicina; los servicios de telesalud deben ser prestados por personal capacitado, usar sistemas seguros que garanticen confidencialidad y protección de datos, incorporar consentimiento informado a distancia y documentar las atenciones.

**Reglamento de la LGS en Materia de Publicidad (última reforma DOF 08-09-2022)** — [RLGSMP, Cámara de Diputados](https://www.diputados.gob.mx/LeyesBiblio/regley/Reg_LGS_MP.pdf)
- Art. 2-VII (definición de medios) incluye medios "electrónico, telefónico, informático, de telecomunicaciones o mediante otras tecnologías" → aplica a redes sociales/anuncios digitales.
- Art. 6: no atribuir cualidades preventivas/terapéuticas que no correspondan; no sugerir que el servicio es factor determinante para modificar la conducta; no inducir a creer propiedades inexistentes.
- Art. 7: publicidad orientadora y educativa, en español, claro; informar precauciones y riesgos.
- Art. 8: no publicidad que ponga en riesgo la integridad física, mental o dignidad.
- Art. 9: publicidad no comprobable cuando: induce al error; oculta contraindicaciones; exagera propiedades; sugiere que el servicio es factor determinante de características físicas/intelectuales/sexuales sin prueba fehaciente; comparaciones riesgosas.
- Art. 10-IV: leyendas sanitarias en medios informáticos según medio visual/auditivo.
- Art. 11: el anunciante debe comprobar sus afirmaciones y señalar grupo objetivo cuando la Secretaría lo requiera.
- Art. 14: prohibidos mensajes subliminales.
- Art. 16: la publicidad de servicios de salud debe informar tipo, características, finalidades y modalidades de acceso.
- Art. 17: no ofrecer técnicas o tratamientos médicos "por correspondencia o mediante folletos ... u otros medios informativos" sin autorización (relevante para tratamientos a distancia; interpretación en telemedicina incierta).
- Art. 18: no se autoriza publicidad de servicios de salud que contravenga normatividad de tratamiento, ofrezca tratamientos "cuya eficacia no haya sido comprobada científicamente" (aplica a péptidos no aprobados), o sin acreditar personal capacitado y recursos.
- Art. 19: profesionales deben expresar "cualquiera que sea el medio" la institución que expidió título/diploma y, en su caso, número de cédula profesional.
- Arts. 21-22: suplementos no pueden presentarse como modificadores del estado físico ni afirmar que previenen, alivian, tratan o curan enfermedades.
- Arts. 40-44: medicamentos de receta sólo a profesionales (art. 40, 42); publicidad al público debe ajustarse a indicaciones aprobadas y llevar "Consulte a su médico" (43); prohibido presentarlos como "solución definitiva", usos distintos al registro, promover consumo vía sorteos/rifas/concursos, ofrecer a cambio otro producto o servicio, o testimoniales que confundan o no estén sustentados (44).
- Art. 61: productos de belleza no pueden atribuirse cualidades terapéuticas ni insinuar modificación de proporciones del cuerpo.
- Art. 78: los medios deben asegurarse de que la publicidad cuente con permiso o aviso; el anunciante debe presentar al medio copia del permiso/aviso.
- Art. 79: requiere **permiso**: I. servicios de salud (salvo servicios individuales); II. suplementos y biotecnológicos; IV. medicamentos; V. equipos médicos; VI. **servicios y procedimientos de embellecimiento**.
- Art. 80: permiso requiere proyecto de publicidad, medio, versiones, licencia/aviso de funcionamiento, sustento de afirmaciones; COFEPRIS resuelve en 20 días (5 con tercero autorizado o código de ética); vencido el plazo, afirmativa ficta.
- Arts. 82-83: permiso por tiempo indeterminado; no se puede modificar el anuncio autorizado sin nueva gestión (implicación clave para un generador de variantes con IA).
- Art. 86-I y 87: requiere **aviso** la publicidad de actividades profesionales (médicos individuales); se presenta dentro de los cinco días previos al inicio de la difusión.
- Trámite COFEPRIS-02-002-A "Aviso de publicidad modalidad A — actividades profesionales, técnicas, auxiliares y especialidades" con fundamento en art. 86-I. — [Papelea](https://papelea.com/mx/estado-de-zacatecas/cofepris-02-002-a-aviso-de-publicidad-modalidad-a-actividades-profesionales-tecnicas-auxiliares-y-especialidades)

**COFEPRIS: influencers, enforcement digital y GLP-1/péptidos**
- Guía GRRUPI del Consejo Consultivo de la Publicidad (2024) para influencers, agencias y comunicadores: reactivos sí/no para colaboraciones pagadas en especie o dinero, incluidos servicios de salud; recomienda evitar anunciar tratamientos sin evidencia científica. — [COFEPRIS, gob.mx](https://www.gob.mx/cofepris/articulos/consejo-consultivo-de-publicidad-lanza-grrupi-guia-para-influencers-en-difusion-responsable-de-salud); [Salud y Fármacos](https://www.saludyfarmacos.org/lang/es/boletin-farmacos/boletines/nov202404/32_me/)
- Se recomienda incluir número de permiso/aviso en publicaciones de redes. — [Record (secundaria)](https://www.record.com.mx/historia/cofepris-lanza-guia-para-influencers-que-dan-consejos-de-salud-aqui-te-decimos-de-que-se-2025101700073206038)
- COFEPRIS instaló un nuevo Consejo Consultivo de la Publicidad para actualizar regulación en redes, e-commerce e influencers (fecha no confirmada). — [Publicación en X](https://x.com/MaribelRCoronel/status/2059798315533832206)
- Comunicado 4-ago-2026: COFEPRIS, SSPC y SSC CDMX suspendieron más de 31 mil anuncios irregulares de medicamentos en plataformas digitales; Facebook concentra más publicaciones irregulares, seguido de Instagram y TikTok. — [Código F](https://codigof.mx/cofepris-suspende-mas-de-31-mil-anuncios-irregulares-de-medicamentos-en-plataformas-digitales/); [El Imparcial](https://www.elimparcial.com/mexico/2026/08/05/cofepris-revela-los-medicamentos-que-mas-se-venden-de-forma-irregular-en-redes-sociales/)
- Alerta junio 2025 por falsificación/venta irregular de Ozempic, Wegovy, Saxenda; exhorta a no comprar medicamentos en redes sociales. — [Debate Político](https://www.periodicodebatepolitico.com.mx/emite-cofepris-alerta-sanitaria-por-falsificacion-y-venta-irregular-de-medicamentos-con-semaglutida/)
- Alerta 9-feb-2026 por venta ilegal de tirzepatida (marcas Rapha, Dr. Pen, Peptide Xperts); Eli Lilly es único titular del registro en México y no suministra a farmacias de compuestos, spas o tiendas en línea. — [La Jornada](https://www.jornada.com.mx/noticia/2026/02/09/sociedad/cofepris-emite-alerta-sanitaria-por-venta-ilegal-de-productos-con-tirzepatida); [Infobae](https://www.infobae.com/mexico/2026/02/19/cofepris-alerta-por-venta-ilegal-de-tirzepatida-en-mexico/); Profeco se sumó en marzo 2026 — [Salud y Fármacos](https://www.saludyfarmacos.org/lang/es/2026/03/13/profeco-y-cofepris-alertan-por-comercializacion-ilegal-de-productos-con-tirzepatida/)
- 26-oct-2026: nueva comunicación de COFEPRIS sobre versiones falsificadas/sin registro de un medicamento popular para diabetes y pérdida de peso. — [Heraldo de México](https://heraldodemexico.com.mx/nacional/2026/10/26/cofepris-anuncia-comercializacion-ilegal-de-popular-medicamento-para-la-diabetes-la-perdida-de-peso-riesgos-la-salud-916618.html)
- Péptidos (BPC-157, TB-500, GHK-Cu): "zona gris regulatoria", "no está explícitamente prohibida, pero tampoco cuenta con la aprobación de las autoridades sanitarias"; sin registro COFEPRIS reportado (abril 2026). — [Verificado](https://verificado.com.mx/peptidos-influencers-autoridades-no-los-aprueban/)

**PROFECO / LFPC**
- Reforma LFPC art. 76 Bis fracc. VIII y IX (DOF 12-dic-2025, vigente 13-dic-2025): informar claramente cobros recurrentes (existencia, periodicidad, monto, fecha); consentimiento expreso e informado comprobable; aviso al menos 5 días naturales antes de cada renovación con cancelación sin penalización; cancelación inmediata; contratos de adhesión deben actualizarse/re-registrarse. — [Greenberg Traurig](https://www.gtlaw.com/en/insights/2025/12/reformas-a-la-ley-federal-de-proteccion-al-consumidor); [Lawwwing](https://lawwwing.com/blog-mexico-dice-basta-a-las-cancelaciones-imposibles-la-reforma-que-cambia-las-suscripciones-digitales/)

### Inferences
- EleviaMD (establecimiento/clínica digital) necesita probablemente: (a) aviso de funcionamiento/licencia del establecimiento y responsable sanitario; (b) **permiso de publicidad COFEPRIS** para la publicidad de sus servicios de salud (art. 79-I) y, si anuncia tratamientos estéticos/bienestar-belleza, art. 79-VI; (c) **aviso de publicidad** para anuncios de médicos individuales (art. 86-I); (d) mostrar nombre del médico, institución del título y cédula (art. 19) y clave/número de permiso en el creativo (art. 304, GRRUPI).
- Como art. 83 prohíbe modificar la publicidad autorizada, un generador de IA que crea variantes debe operar sobre plantillas/claims pre-aprobados, o gestionar permisos por versión (art. 80-IV-c pide número de versiones).
- Péptidos sin registro sanitario: no anunciables (arts. 18-II, 9, 6 RLGSMP; art. 310-311 LGS).
- "Productos milagro": no se encontró norma específica vigente con ese nombre en esta búsqueda; el sustento operativo son arts. 6, 9, 18 y 22 RLGSMP y art. 306 LGS.
- Precio de suscripción en anuncios: indicar monto total, periodicidad, renovación automática y forma de cancelar.

### Gaps
- No se verificó una NOM específica de publicidad de servicios médicos ni de telemedicina (NOM-024-SSA3 es de expedientes clínicos electrónicos; no se revisó). La LGS de enero 2026 manda a la SSA emitir guías de telemedicina; no se encontraron publicadas.
- No se encontró lineamiento COFEPRIS 2026 específico sobre publicidad de GLP-1/péptidos de clínicas (sólo alertas sanitarias).
- No se confirmó si la Ley de Telecomunicaciones/otros ordenamientos 2025-2026 o reformas a la LGS sobre influencers están vigentes.
- No se revisó la NOM-247/obligación de precio total con impuestos (LFPC art. 7 Bis); se recomienda verificar.

## 5. Privacidad: nueva LFPDPPP 2025, datos de salud, marketing/remarketing, píxeles, aviso de privacidad

### Takeaway
Bajo la nueva LFPDPPP (vigente desde 21-mar-2025), los datos de salud son sensibles y requieren **consentimiento expreso y por escrito** (firma autógrafa, electrónica o mecanismo de autenticación); usarlos para marketing o remarketing es una finalidad distinta que requiere consentimiento específico, y ya no hay "finalidades compatibles". La autoridad es ahora la Secretaría Anticorrupción y Buen Gobierno.

### Cited Findings
- Nueva LFPDPPP publicada DOF 20-mar-2025, vigente 21-mar-2025; abroga la ley de 2010; funciones del INAI pasan a la Secretaría Anticorrupción y Buen Gobierno. — [EY](https://www.ey.com/es_mx/technical/tax/boletines-fiscales/nueva-ley-federal-proteccion-datos-personal-posesion-particulares); [Greenberg Traurig](https://www.gtlaw.com/es/insights/2025/3/nueva-ley-general-proteccion-de-datos)
- Datos sensibles requieren consentimiento expreso y por escrito vía firma autógrafa, electrónica o mecanismo de autenticación (art. 8); uso para finalidad distinta requiere nuevo consentimiento (art. 11). — [Usercentrics](https://usercentrics.com/es/knowledge-hub/lfpdppp-mexico/)
- Ya no se contempla tratar datos para finalidades "compatibles o análogas". — [EY Law Flash](https://www.ey.com/content/dam/ey-unified-site/ey-com/es-mx/technical/tax/documents/ey-law-flash-nueva-lfpdppp.pdf)
- El aviso de privacidad integral debe distinguir entre finalidades que requieren consentimiento y las que no. — [Hogan Lovells](https://www.hoganlovells.com/es/publications/mexicos-new-federal-data-protection-law-what-it-means-for-companies)
- LGS art. 71 Septies-II (2026): telesalud debe garantizar confidencialidad y protección de datos. — [LGS](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGS.pdf)

### Inferences
- No enviar a Meta/Google/TikTok eventos que revelen condición (p. ej. "completó cuestionario de diabetes", IMC, peso) sin consentimiento expreso por escrito específico para publicidad; preferible no enviarlos nunca (además las plataformas lo restringen).
- Banner de cookies/píxel con opt-in para cookies publicitarias en páginas de salud; aviso de privacidad con finalidad "mercadotecnia/publicidad" separada y opción de negativa.
- Customer Match / audiencias de clientes de una clínica revelan relación con servicios de salud: tratarlo como dato sensible.

### Gaps
- No se obtuvo el texto oficial de la LFPDPPP 2025 ni lineamientos de cookies; no hay regla mexicana específica de "cookie consent" localizada. Tampoco se confirmaron lineamientos del nuevo regulador sobre marketing.

## 6. Checklist práctico y lista de palabras/claims de alerta para pre-chequeo automático

### Takeaway
La regla más segura para México en las tres plataformas: anunciar el **servicio médico** (consulta, programa supervisado, médicos con cédula) y nunca el **fármaco/péptido**; 18+; sin promesas cuantificadas, antes/después de peso, ni lenguaje "tú tienes X"; con nombre, institución y cédula del médico, número de permiso/aviso COFEPRIS, y condiciones de suscripción claras.

### Cited Findings
- Bases normativas de cada regla: LGS arts. 306, 310, 311 — [LGS](https://www.diputados.gob.mx/LeyesBiblio/pdf/LGS.pdf); RLGSMP arts. 6, 9, 18, 19, 44, 79, 83, 86 — [RLGSMP](https://www.diputados.gob.mx/LeyesBiblio/regley/Reg_LGS_MP.pdf); Meta — [Drugs](https://transparency.meta.com/policies/ad-standards/restricted-goods-services/drugs-pharmaceuticals/), [Health](https://transparency.meta.com/policies/ad-standards/restricted-goods-services/health-wellness/), [Personal attributes](https://transparency.meta.com/policies/ad-standards/objectionable-content/privacy-violations-personal-attributes/); Google — [Rx services](https://support.google.com/adspolicy/answer/15598647), [Healthcare](https://support.google.com/adspolicy/answer/176031?hl=en), [Personalized ads](https://support.google.com/adspolicy/answer/143465); TikTok — [Healthcare](https://ads.tiktok.com/help/article/tiktok-ads-policy-healthcare-pharmaceuticals), [Weight](https://ads.tiktok.com/help/article/tiktok-ads-policy-weight-management); LFPC 76 Bis — [GT](https://www.gtlaw.com/en/insights/2025/12/reformas-a-la-ley-federal-de-proteccion-al-consumidor)

### Inferences (reglas propuestas para el motor; derivadas de lo anterior)
**BLOQUEAR (hard fail)**
- Nombres de fármacos de receta o marcas: semaglutida, Ozempic, Wegovy, Rybelsus, tirzepatida, Mounjaro, Zepbound, liraglutida, Saxenda, Victoza, retatrutida, orforglipron, metformina, insulina, fentermina, "GLP-1", "agonista GLP-1", "inyección para bajar de peso", "pluma", "microdosis". (LGS 310; Meta; Google términos Rx; TikTok MX)
- Péptidos: BPC-157, TB-500, GHK-Cu (inyectable), CJC-1295, ipamorelina, sermorelina, tesamorelina, MOTS-c, NAD+ inyectable como tratamiento, "péptidos", "protocolo de péptidos" en anuncio. (RLGSMP 18-II; Google unapproved/experimental; sin registro COFEPRIS). Uncertain: "péptidos" como término genérico en landing — tratar como alto riesgo.
- Promesas: "cura", "revierte la diabetes", "elimina", "definitivo", "garantizado", "100%", "sin esfuerzo", "sin dieta ni ejercicio", "rápido", "milagro", "baja X kg en Y días/semanas", "adiós a la insulina", "resultados inmediatos". (RLGSMP 9, 18, 44-I; TikTok; Meta)
- Segunda persona + condición: "¿Tienes diabetes?", "¿Sufres obesidad?", "tu sobrepeso", "tus kilos de más", "tu prediabetes", "¿Te diagnosticaron…?". (Meta personal attributes)
- Vergüenza corporal/inferioridad: "deja de avergonzarte", "cuerpo perfecto", "por fin te verás bien", "lonjas", "gorda/o". (Meta; TikTok; LGS 306-IV)
- Visuales: antes/después de peso, pellizcar grasa, báscula con números, cinta métrica en abdomen, jeringas/plumas/viales, cuerpos semidesnudos enfocados en partes.
- Precio/promos ligados a medicamento: sorteos, rifas, "2x1", "regalo con tu tratamiento" (RLGSMP 44-IV, V).
- Testimonios de pacientes sobre resultados de peso/glucosa sin sustento (RLGSMP 44-VI; GRRUPI).
- "Aprobado por COFEPRIS" como claim (LGS 304).
- Segmentación < 18 años; remarketing/Customer Match basado en salud (Google; Meta datos; LFPDPPP).

**REQUERIR (must include)**
- Nombre del médico responsable + institución del título + cédula profesional (RLGSMP 19).
- Número de permiso/aviso de publicidad COFEPRIS (LGS 304; GRRUPI); bloquear publicación si no existe permiso vigente para esa versión (RLGSMP 79, 83, 86).
- Leyenda "Consulte a su médico" / "Tratamiento sujeto a valoración médica; no todos los pacientes son candidatos" (LGS 310; RLGSMP 7-III).
- Si hay precio de suscripción: monto, periodicidad, renovación automática, cancelación fácil (LFPC 76 Bis).
- Edad mínima 18+ en todas las campañas de peso/diabetes/estética.
- Lenguaje en español claro (RLGSMP 7-I).

**PERMITIDO CON CUIDADO**
- "Consulta médica en línea", "programa de control de peso supervisado por médicos", "acompañamiento para personas que viven con diabetes tipo 2", "plan personalizado basado en tu valoración médica" (evitar implicar condición del usuario), "endocrinólogos certificados", "estudios de laboratorio", "nutrición y hábitos".
- Claims de proceso (seguimiento, laboratorio, telemedicina segura) en vez de resultados.

### Gaps
- La lista de palabras es inferida de las normas citadas; no existe una lista oficial COFEPRIS de palabras prohibidas. Validar con abogado sanitario y con el dictamen de un tercero autorizado (RLGSMP arts. 80, 89-98).
