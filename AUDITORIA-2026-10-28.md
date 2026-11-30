# Auditoría general de EleviaMD — 28 de octubre de 2026

Revisión de todo el proyecto en cinco temas: bugs y lógica, seguridad, diseño y usabilidad, rendimiento, y datos y estabilidad.
Cada hallazgo se comprobó leyendo el código. Lo que no se pudo comprobar dice **Por confirmar**.
Las pruebas en vivo se hicieron solo en el beta (https://eleviamd-beta.vercel.app), sin sesión o con usuarios de prueba, y sin crear ni borrar datos.
Este informe no contiene ningún valor de llave ni contraseña real.

## Resumen

1. El proyecto está sano en lo esencial: compila sin errores, todas las tablas tienen reglas de acceso (RLS), las APIs piden sesión, no hay llaves escritas en el código ni en el historial de git, y los pagos no se aplican dos veces.
2. Lo más urgente (Crítico): un médico puede eliminar su propia cuenta y eso borra en cascada las notas, indicaciones, citas y mensajes de **todos sus pacientes**.
3. Riesgo alto en dinero: si Mercado Pago o la base de datos fallan en el momento del aviso de pago, el webhook responde "OK" y el pago cobrado no se aplica nunca. Además se puede vender más inventario del que hay, y un pago de un pedido cancelado se cobra sin que nadie se entere.
4. Riesgo alto en datos de salud: la sincronización "Guardar en la nube" puede pisar el expediente de la nube con uno vacío o viejo (falla de red al abrir, o dos dispositivos abiertos). No hay respaldos documentados.
5. Por confirmar fuera del código: si la cuenta de Gemini ya paga (en el nivel gratuito Google puede usar los datos de salud), que `PAGOS_SIMULADOS` no esté en producción, que el repositorio de GitHub sea privado y el plan de respaldos de Supabase.

**Conteo (sin duplicados): 124 hallazgos — Crítico 1 · Alto 15 · Medio 48 · Bajo 60.**

## Hallazgos

Estados: **Arreglado** (cambio básico ya hecho en el commit de arreglos), **Espera aprobación** (toca permisos, base de datos, dinero, inventario, flujos o diseño visible), **Por confirmar** (no se puede comprobar solo con el código).
Los ID entre paréntesis son los de cada revisión: B = bugs, S = seguridad, D = diseño, R = rendimiento, E = datos. Si varios temas encontraron lo mismo, se juntaron en un solo renglón.

### Crítico

| ID | Área | Qué pasa | Dónde | Cómo se reproduce | Estado |
|---|---|---|---|---|---|
| 1 (E1) | Datos | Cualquier usuario puede eliminar su cuenta, médicos incluidos. Al borrar a un médico, la base borra en cascada las notas clínicas, indicaciones, citas, mensajes, horarios y vínculos de **todos sus pacientes**. La NOM-004 pide conservar el expediente 5 años. | src/app/api/cuenta/route.ts:15; supabase/migrations/20261024130000_portal_medico.sql:5,20,31,41; 20261024150000_telemedicina.sql:6,18,36 | Un médico entra a /cuenta → "Eliminar cuenta": desaparecen las notas e indicaciones de sus pacientes. | Arreglado (decisión del 29 oct): el médico ya no puede eliminar su cuenta; Dirección y Ventas lo dan de baja desde "Médicos de la red". La baja le quita el acceso para siempre y conserva sus notas, indicaciones, citas y mensajes. |

### Alto

| ID | Área | Qué pasa | Dónde | Cómo se reproduce | Estado |
|---|---|---|---|---|---|
| 2 (B1, E9) | Datos | Si la descarga del expediente falla al abrir la app, igual se muestra con datos vacíos o viejos, y el siguiente cambio sube ese expediente completo y **pisa el de la nube**. | src/lib/nube.ts:143-177, 209-220 | Entrar desde un celular nuevo con la red inestable y contestar el cuestionario: la nube queda con un expediente casi vacío. | Espera aprobación |
| 3 (E4) | Datos | "Guardar en la nube" sube el expediente entero sin revisar la versión: con dos dispositivos abiertos, el último que guarda borra lo que capturó el otro. | src/lib/nube.ts:113-126 | Registrar un peso en el celular y luego marcar un hábito en la laptop sin recargar: el peso desaparece. | Espera aprobación |
| 4 (B2, E2) | Datos / Bugs | El webhook de Mercado Pago **siempre responde 200**, aunque falle la consulta a Mercado Pago (sin tiempo límite) o la confirmación en la base. Mercado Pago no reintenta y el pedido o la membresía pagados quedan "pendientes" para siempre. | src/app/api/mercadopago/webhook/route.ts:15-16, 32; src/lib/tienda-servidor.ts:213-215 | Pagar mientras la base o la API de Mercado Pago tienen un error momentáneo. | Arreglado en parte (29 oct): si falla la confirmación en la base o un reembolso, el webhook responde error para que Mercado Pago reintente. Falta lo mismo cuando falla la consulta a Mercado Pago: Espera aprobación. |
| 5 (B3, E5) | Bugs | El inventario se revisa al crear el pedido, pero no se aparta ni se vuelve a revisar al pagar: dos personas pueden pagar la última pieza y el stock queda en 0 sin aviso. | supabase/migrations/20261026090000_membresias_inventario_finanzas.sql:155-205; src/app/api/tienda/pedido/route.ts:26 | Stock 1, dos pacientes crean pedido y pagan: los dos quedan "pagado". | Arreglado (29 oct): las piezas se apartan 30 min al crear el pedido, con bloqueo para compras simultáneas, y se revisan otra vez al pagar; si ya no hay, el pedido se cancela y el pago se reembolsa. |
| 6 (B4) | Bugs | Si un producto del carrito se desactiva, desaparece de la pantalla pero se sigue mandando al servidor: la compra falla siempre y la persona no lo puede quitar. | src/app/(app)/marketplace/carrito/page.tsx:76, 148, 259 | Agregar un producto, desactivarlo en /admin/productos y volver al carrito: "Cotizar envío" siempre falla. | Espera aprobación |
| 7 (E3, S11) | Datos / Seguridad | Al borrar la cuenta de un paciente se borran en cascada sus pedidos, suscripciones pagadas e historia clínica firmada: Finanzas cambia ingresos de meses cerrados. Las fotos de comida y corporales **no se borran** y quedan en el almacenamiento sin dueño. | src/app/api/cuenta/route.ts:12-16; migraciones tienda.sql:27, membresias…sql:25, historia_clinica.sql:6 | Un paciente con compras borra su cuenta: bajan los ingresos de meses anteriores en /admin/finanzas. | Espera aprobación |
| 8 (E6) | Datos | Si alguien paga un pedido ya cancelado (la liga dura 48 h), se cobra sin pedido y nadie se entera. Reembolsos y contracargos no se procesan. | src/app/api/mercadopago/webhook/route.ts:16, 32 | Cancelar un pedido pendiente y pagarlo con la liga anterior. | Arreglado (29 oct): al cancelar desde Gestión se cierra la liga de pago; si aun así llega un pago, no se descuenta inventario y se reembolsa automáticamente. Reembolsos y contracargos hechos desde Mercado Pago siguen sin procesarse: Espera aprobación. |
| 9 (S3, E7) | Seguridad | Los pagos simulados (todo gratis) dependen solo de la variable `PAGOS_SIMULADOS=1`, sin revisar que el entorno sea el beta. | src/lib/tienda-servidor.ts:244; src/app/api/membresia/route.ts:18-33; src/app/api/tienda/pedido/route.ts:46-48 | En el beta está activa (comprobado). En producción no se puede ver desde el código. | Por confirmar (revisar las variables de producción en Vercel) |
| 10 (E8) | Datos | No hay nada sobre respaldos: ningún script, documento ni tarea. Los respaldos de Supabase (si existen) no incluyen los archivos subidos: fotos de comida, escaneos, diseños, fotos de productos. Tampoco hay "descargar mis datos". | (no existe en el repo) | — | Por confirmar (plan de Supabase y PITR) |
| 11 (S2) | Seguridad | La IA usa el nivel gratuito de Gemini, y con la foto de comida se envían condiciones de salud. En ese nivel Google puede usar los datos y no hay contrato de encargado (LFPDPPP). | src/lib/ia-servidor.ts:10-11; src/app/api/comida/route.ts:110-115 | Revisar en Google AI Studio si el proyecto tiene la facturación activada. | Por confirmar |
| 12 (R1) | Rendimiento | La medición de uso del layout raíz arrastra a **todas** las páginas, incluida la landing, el cliente completo de Supabase (244 KB) y el catálogo de 155 recetas (162 KB): unos 110 KB comprimidos de más. | src/components/medicion.tsx:5 → src/lib/nube.ts → store.ts → registro.ts → menu.ts → src/data/recetas/index.ts | Descargar los JS de la landing del beta y buscar el nombre de una receta. | Espera aprobación |
| 13 (R2) | Rendimiento | El panel del médico baja el expediente **completo** de cada paciente (hasta 400 días del anillo) solo para calcular alertas, y la agenda lo hace solo para mostrar nombres. | src/lib/clinica.ts:127; src/app/(medico)/medico/page.tsx:34; agenda/page.tsx:32 | Abrir /medico con pacientes vinculados y revisar el tamaño de la respuesta de `expedientes`. | Espera aprobación |
| 14 (R3) | Rendimiento | La medición manda una petición cada 30 s por usuario activo: unas 120 invocaciones de Vercel, 120 verificaciones de sesión y 120 filas nuevas por hora. | src/components/medicion.tsx:16, 108-112; src/app/api/uso/route.ts:44, 59 | Abrir cualquier página y esperar 2 min con Red abierta: 4 POST a /api/uso. | Espera aprobación |
| 15 (D1) | Diseño | El CRM desborda en escritorio (1408 px en una ventana de 1366): "Nuevo contacto" y la columna "Perdido" quedan cortados. | src/components/admin-shell.tsx:148 | /admin/crm a 1366×768. | Arreglado |
| 16 (D2) | Diseño | En celular, el expediente del paciente en el portal médico tiene scroll horizontal por la lista de laboratorios. | src/app/(medico)/medico/pacientes/[id]/page.tsx:168-185 | /medico → abrir un paciente en celular 390 px. | Arreglado |

### Medio

| ID | Área | Qué pasa | Dónde | Cómo se reproduce | Estado |
|---|---|---|---|---|---|
| 17 (B5) | Bugs | Unas 30 pantallas cargan datos sin manejar el error: si falla una consulta, se quedan en "Cargando" para siempre, sin mensaje ni reintento. | carrito/page.tsx:63, marketplace/page.tsx:36, membresia/page.tsx:32, diabetes/page.tsx:65-82, admin/pedidos:25, admin/crm:34 y ~24 más (lista en la revisión de bugs) | Abrir /marketplace/carrito sin conexión. | Arreglado en parte: aviso general en toda la app cuando una carga falla · Mensaje y reintento en cada pantalla: Espera aprobación |
| 18 (B33) | Bugs | Unos 16 botones de acción fallan sin mostrar nada (cambiar estado de pedido, aprobar médico, tareas del CRM, citas…). Parece que el botón "no funciona". | admin/pedidos:100, 108-114; admin/finanzas:215; admin/medicos:71, 74; crm/tareas:72; tarjeta-cita.tsx:45, 55; y otros | Con un rol sin permiso, cambiar el estado de un pedido: el selector regresa sin explicación. | Arreglado (el aviso general dice que no se pudo guardar) |
| 19 (B6, E14) | Bugs | En /admin/pedidos se puede poner cualquier estado: marcar "pagado" a mano no descuenta inventario ni cuenta en Finanzas, y cancelar uno pagado no regresa el inventario. | src/app/(admin)/admin/pedidos/page.tsx:100 | Cambiar un pedido pendiente a "Pagado": el stock no cambia. | Espera aprobación |
| 20 (B7) | Bugs | Al renovar o cambiar de plan, el plan futuro se aplica de inmediato (descuento y acceso) y el ingreso recurrente (MRR) se cuenta doble. | migración membresías:49-66, 315-318; src/lib/tienda-servidor.ts:96-107 | Con Bienestar vigente, contratar Integral: el descuento de Integral aplica ya y el MRR suma los dos. | Espera aprobación |
| 21 (B11) | Bugs | El envío cotizado no se borra al cambiar cantidades: el total que se ve no es el que se cobra. | src/app/(app)/marketplace/carrito/page.tsx:81-88, 120-130 | Cotizar con 1 pieza, subir a 6 y pagar. | Espera aprobación |
| 22 (B13) | Bugs | La captura manual de composición no acepta coma decimal ("75,5") ni valida rangos: estatura "1.75" (metros) guarda un IMC de 244,898. | src/components/composicion-corporal.tsx:588, 611-627 | Capturar báscula con "Grasa 25,3" o "Estatura 1.75". | Arreglado |
| 23 (B14) | Bugs | Una captura de báscula sin grasa ni cintura muestra "Obesidad" en rojo y "Cintura/talla" en verde, sin números. | src/lib/escaneo-corporal.ts:331-338 | Capturar solo estatura, peso y músculo. | Arreglado |
| 24 (B16) | Bugs | Una fecha imposible en el CSV de glucosa (31/02) truena y aborta toda la importación. | src/lib/diabetes.ts:260, 274 | Importar un CSV con "31/02/2026 10:00,120". | Arreglado |
| 25 (B20, E16) | Bugs / Datos | Guardar los horarios del médico primero borra todos y luego inserta: si el insert falla, el médico se queda sin horarios. | src/lib/agenda.ts:41-44 | En /medico/agenda poner un bloque 10:00–09:00 y guardar. | Espera aprobación |
| 26 (B21, E25) | Bugs | Una orden de compra puede quedar sin partidas pero con total, y cuenta en Finanzas. | src/lib/operacion.ts:76-81 | Crear una OC con el mismo producto en dos renglones. | Espera aprobación |
| 27 (B22) | Bugs | Mermas y ajustes no descuentan del lote: los lotes acaban sumando más que el stock. Una merma mayor al stock se recorta a 0 en silencio. | src/app/(admin)/admin/inventario/page.tsx:117-125 | Registrar una merma de 3 en un producto con lote: el lote no cambia. | Espera aprobación |
| 28 (B12, D9, E13) | Diseño / Datos | Sin internet, o cuando el servidor corta por tiempo, la persona ve "Failed to fetch" o "Unexpected token '<'" en inglés al cotizar, pagar, cambiar de plan, entrar a la videoconsulta o dar de alta médicos o equipo. | src/lib/tienda.ts:111, 171-172; src/lib/agenda.ts:115-116; src/lib/admin.ts:58-59; src/lib/nube.ts:398; admin/equipo/page.tsx:162 | Cortar internet y presionar "Cotizar envío". | Arreglado |
| 29 (D8, E11) | Diseño / Datos | Si falla el guardado en la nube, "Tu cuenta" muestra el error crudo de Supabase, en inglés. Además no se reintenta hasta el siguiente cambio. | src/lib/nube.ts:128, 174 | /cuenta cuando falla la sincronización. | Mensaje: Arreglado · Reintento: Espera aprobación |
| 30 (E10) | Datos | Si la sesión termina sola (vencida o cerrada en otro dispositivo), se borra lo capturado sin conexión sin intentar subirlo. | src/lib/nube.ts:195-203 | Capturar sin internet, cerrar la sesión desde otro dispositivo y reconectar. | Espera aprobación |
| 31 (B8, E12, R19) | Datos | El pedido y sus artículos se guardan en dos pasos sin transacción, y la llamada a Mercado Pago no tiene tiempo límite: puede quedar un pedido pendiente sin artículos o sin cobro. | src/app/api/tienda/pedido/route.ts:35-57; src/lib/tienda-servidor.ts:179, 213, 222 | Mercado Pago o envia.com lentos al pagar. | Espera aprobación |
| 32 (E15) | Datos | El registro de cuentas falla si el nombre que se saca del correo tiene 1 letra (`a@dominio.com`) o más de 120, por la regla de nombre del CRM. | supabase/migrations/20261025160000_crm.sql:7, 95-104 | Registrarse con un correo de una sola letra antes de la @. | Espera aprobación |
| 33 (E17) | Datos | La historia clínica se autoguarda completa sin control de versión: si paciente y médico la editan a la vez, uno pisa al otro. | src/lib/historia.ts:32, 39 | El paciente corrige una respuesta mientras el médico escribe. | Espera aprobación |
| 34 (B25, E18) | Datos | Si falla el guardado del análisis de comida, igual se responde "listo": el análisis no aparece en el historial y la miniatura queda huérfana. | src/app/api/comida/route.ts:146-151 | Error de la base al guardar. | Arreglado |
| 35 (E19) | Datos | Si Oura tarda después de renovar las llaves, la ruta truena y las llaves nuevas se pierden: hay que reconectar el anillo. | src/lib/oura-servidor.ts:77-82, 114, 137-141 | Sincronizar con la llave por vencer y la API de Oura lenta. | Espera aprobación |
| 36 (E20) | Datos | Borrar una nota clínica es definitivo (sin papelera) y, si falla, no se muestra nada. | src/app/(medico)/medico/pacientes/[id]/page.tsx:574 | Borrar una nota por error. | Aviso de error: Arreglado (aviso general) · Borrado lógico: Espera aprobación |
| 37 (E21) | Datos | El carrito, la dirección, las recetas favoritas y todo el expediente de quien usa la app sin cuenta viven solo en el navegador. | src/lib/tienda.ts:126-197; src/app/(app)/plan/menu/page.tsx:370-379 | Usar la app sin cuenta y borrar los datos del navegador. | Espera aprobación |
| 38 (S1) | Seguridad | Las contraseñas de las cuentas del beta (incluida Dirección) están escritas y subidas a git. Son datos ficticios, pero dan acceso completo al beta. | scripts/beta/sembrar.mjs:91; scripts/beta/sembrar-marketing.mjs:22; docs/DESARROLLO.md:49 | Leer esos archivos. | Espera aprobación (confirmar que el repo sea privado) |
| 39 (S4) | Seguridad | Redirección abierta al iniciar sesión: un enlace preparado manda a la persona a otro sitio después de entrar (sirve para phishing). | src/app/(publico)/entrar/page.tsx:31-38 | `/entrar?siguiente=%2F%09%2Fsitio-externo` e iniciar sesión. | Espera aprobación |
| 40 (S5) | Seguridad | Un médico desactivado sigue viendo los correos y la glucosa de sus pacientes y puede entrar a sus videoconsultas. | migraciones portal_medico.sql:111-118, control_diabetes.sql:79-95; src/app/api/videoconsulta/route.ts:38 | Desactivar a un médico y llamar `mis_pacientes` con su sesión. | Espera aprobación |
| 41 (S6) | Seguridad | La regla de citas deja al médico cambiar cualquier columna: el paciente, el horario o la sala. | supabase/migrations/20261024150000_telemedicina.sql:125-126 | Con la sesión del médico, actualizar el `paciente_id` de una cita. | Espera aprobación |
| 42 (S7) | Seguridad | Los límites de uso de la IA viven en la memoria de cada servidor, y menú, ejercicio y revisión no piden plan: con cuentas gratis se puede agotar la cuota de Gemini. | src/lib/ia-servidor.ts:23-31 | Muchos POST en paralelo a /api/menu. | Espera aprobación |
| 43 (S8) | Seguridad | /api/uso no pide sesión y su límite es por un valor que manda el navegador: se puede llenar `eventos_uso` y falsear indicadores y atribución de campañas. | src/app/api/uso/route.ts:16-36, 59 | POST repetidos cambiando el `visitante`. | Espera aprobación |
| 44 (S9) | Seguridad | Los visitantes sin cuenta pueden insertar directamente en `leads` y `solicitudes_especialistas`, sin captcha ni límite, y el trigger del CRM sobrescribe el `lead_id` de contactos existentes. | migraciones create_leads.sql:19-22, create_expedientes.sql:56-57, crm_ajustes.sql:45-61 | POST directo a la API de Supabase con la llave pública. | Espera aprobación |
| 45 (S10) | Seguridad | El candado legal de los anuncios se puede saltar: Marketing escribe la verificación desde el navegador, y la IA revisa la imagen que manda el navegador, no el archivo guardado. | supabase/migrations/20261028150000_marketing_estudio.sql:28-47; src/lib/marketing.ts:174, 248 | Como Marketing, actualizar `verificacion: []` y aprobar. | Espera aprobación |
| 46 (R4) | Rendimiento | Los tableros de indicadores y marketing recorren toda la historia de `eventos_uso` sin filtro de fecha ni índice útil. | migraciones origen_por_primera_visita.sql:19, 29; marketing_medicion.sql:66-72 | Abrir /admin/indicadores con muchos eventos. | Espera aprobación |
| 47 (R5) | Rendimiento | La ficha del paciente en el portal médico pide todo dos veces. | src/app/(medico)/medico/pacientes/[id]/page.tsx:49-64 | Abrir la ficha con Red: dos peticiones a `expedientes`. | Espera aprobación |
| 48 (R6) | Rendimiento | La consulta del rol no se comparte: 3 consultas por componente, 6 por pantalla del portal médico. | src/lib/clinica.ts:51-70 | Contar las peticiones a `medicos`, `administradores` y `equipo` en /medico. | Espera aprobación |
| 49 (R7) | Rendimiento | La página de diabetes baja hasta 8,640 lecturas en 9 peticiones seguidas y las vuelve a bajar después de cada registro. | src/lib/diabetes.ts:333-338; src/app/(app)/diabetes/page.tsx:56-61 | Con datos de sensor, guardar una glucosa. | Espera aprobación |
| 50 (R8) | Rendimiento | Cada cambio pequeño (marcar un hábito) vuelve a subir el expediente entero, con hasta 400 días del anillo. | src/lib/nube.ts:113-126, 224-231 | Marcar un hábito y ver el tamaño del POST. | Espera aprobación |
| 51 (R9) | Rendimiento / Seguridad | "Mis pedidos" y "Mi membresía" no filtran por paciente: una persona del equipo que abre su app de paciente descarga y ve pedidos y suscripciones de todos. | src/lib/tienda.ts:104, 182 | Entrar con un usuario del equipo y abrir /marketplace/pedidos. | Espera aprobación |
| 52 (R10) | Rendimiento | Crear una imagen con IA puede tardar hasta 80 s, pero la ruta se corta a los 60 s y la persona ve un error genérico. | src/lib/marketing-servidor.ts:31-33; src/app/api/marketing/imagen/route.ts:10 | Pedir una imagen con el modelo saturado. | Espera aprobación |
| 53 (R11) | Rendimiento | El chat trae los 500 mensajes más viejos: después de 500, los nuevos ya no aparecen al abrirlo. | src/lib/agenda.ts:124 | Conversación con más de 500 mensajes. | Espera aprobación |
| 54 (D3) | Diseño | En celular, la etiqueta "Entorno beta" tapa los textos de la barra inferior del paciente, y usa colores fuera de la paleta. | src/app/layout.tsx:35 | Cualquier pantalla del paciente en celular, en el beta. | Arreglado |
| 55 (D4) | Diseño | "Mi plan" dice "Tu azúcar está en rango de prediabetes" junto a glucosa 73 y HbA1c 4.5, que son normales (la regla se activa solo por el diagnóstico). | src/lib/motor.ts:201-211 | /plan con paciente.integral. | Arreglado |
| 56 (D5) | Diseño | "Mi progreso" muestra "−33 · Sin cambio" en análisis que sí bajaron. | src/components/progreso/evolucion.tsx:12 | /progreso → Evolución. | Arreglado |
| 57 (D6) | Diseño | No hay página 404 propia: sale la de Next en inglés, sin marca ni forma de volver. | src/app/ (falta not-found.tsx) | Abrir /no-existe. | Arreglado |
| 58 (D7) | Diseño | No hay pantalla de error propia: si una pantalla falla, sale el mensaje genérico de Next en inglés. | src/app/ (falta error.tsx) | Cualquier error al mostrar una pantalla. | Arreglado |
| 59 (D11) | Diseño | En Membresía (escritorio) el precio se parte: "$3,000 MXN /" y "mes" en otra línea. | src/components/planes.tsx:53 | /membresia a 1366 px. | Arreglado |
| 60 (D12) | Diseño | En "Tus pacientes" del médico las columnas no se alinean y una flecha se baja de línea. | src/app/(medico)/medico/page.tsx:138-150 | /medico a 1366 px. | Espera aprobación |
| 61 (D15) | Diseño | En celular, el menú de gestión son hasta 18 íconos sin texto en una fila con scroll oculto: solo se ven unos 5. | src/components/admin-shell.tsx:130 | /admin/crm con dirección en celular. | Espera aprobación |
| 62 (D19) | Diseño | Los números de los ejes de las gráficas quedan de ~5 px en celular. | src/components/graficas.tsx:81, 126, 132 | /admin/indicadores en celular. | Espera aprobación |
| 63 (D20) | Diseño | En la landing en celular hay textos de 9 px: el botón del encabezado y el selector de meses. | src/components/site-header.tsx:42; src/components/planes.tsx:33; src/app/page.tsx:103, 285, 291 | Landing en celular 390 px. | Arreglado |
| 64 (D21) | Diseño | "Conocer más" en cada protocolo de la landing lleva a las preguntas generales, no al producto, y es un toque de 17 px de alto. | src/app/page.tsx:109 | Landing → protocolos → "Conocer más". | Espera aprobación |

### Bajo

| ID | Área | Qué pasa | Dónde | Cómo se reproduce | Estado |
|---|---|---|---|---|---|
| 65 (B9) | Bugs | Beta: en la compra simulada no se revisa si la confirmación falló. | src/app/api/tienda/pedido/route.ts:46-48 | Error de la base durante la compra simulada. | Arreglado (29 oct) |
| 66 (B10) | Bugs | Beta: al cambiar de plan primero cancela el actual y luego activa el nuevo; si falla, la persona queda sin plan. | src/app/api/membresia/route.ts:30-32 | Error al activar en el beta. | Espera aprobación |
| 67 (B15, E22, E28) | Datos | Archivos huérfanos en el almacenamiento: fotos de escaneo cuando falla el guardado, diseños de marketing a medio subir e imágenes de IA regeneradas que nunca se borran. | src/lib/composicion.ts:39-63; src/lib/marketing.ts:172-187; src/app/api/marketing/imagen/route.ts:33 | Regenerar 10 veces una imagen: quedan 9 archivos sin uso. | Espera aprobación |
| 68 (B17) | Bugs | Un CSV de glucosa en inglés con reloj de 24 h puede leerse con día y mes invertidos. | src/lib/diabetes.ts:265-267 | Importar "10-05-2026 14:30" de LibreView en inglés. | Por confirmar |
| 69 (B18) | Bugs | Registrar una glucosa con la fecha vacía truena y dice "Revisa que tu membresía esté vigente" (mensaje equivocado). | src/app/(app)/diabetes/page.tsx:305-317 | Borrar la fecha y guardar. | Arreglado |
| 70 (B19) | Bugs | "Hoy" se calcula en UTC en 6 lugares: de 18:00 a 24:00 en México ya es "mañana" (gastos, OC, chequeos, vigencias). | finanzas/page.tsx:25; membresias/page.tsx:22-23; compras/page.tsx:200; diabetes-panel.tsx:97, 113; tienda-servidor.ts:97; marketing/plan/route.ts:87, 98 | Registrar un gasto a las 20:00: propone la fecha de mañana. | Espera aprobación (afecta fechas de finanzas y vigencias) |
| 71 (B23) | Bugs | Vaciar el campo "Mínimo" del inventario lo guarda en 0 sin avisar. | src/app/(admin)/admin/inventario/page.tsx:94 | Borrar el número y dar clic afuera. | Arreglado |
| 72 (B24) | Bugs | "Valor a costo" sale distinto en Inventario y en Finanzas. | inventario/page.tsx:48 vs migración membresías:322 | Comparar las dos pantallas. | Espera aprobación |
| 73 (B26) | Bugs | La revisión visual de marketing truena si la IA omite un campo. | src/app/api/marketing/revisar/route.ts:76 | Respuesta de la IA sin "regla". | Arreglado |
| 74 (B27) | Bugs | Al unir dos dispositivos, algo borrado en uno reaparece si el otro aún lo tenía. | src/lib/fusion.ts:18-25 | Borrar una medida sin red mientras el otro dispositivo registra algo. | Espera aprobación |
| 75 (B28) | Bugs | Borrar el peso más reciente no actualiza el perfil: el IMC y el menú siguen usando el peso borrado. | src/lib/store.ts:118-121 | Capturar 90 kg por error y borrarlo. | Espera aprobación |
| 76 (B29) | Bugs | "Ventas pagadas" en Pedidos suma solo los últimos 200 pedidos. | src/app/(admin)/admin/pedidos/page.tsx:33 | Con más de 200 pedidos la cifra deja de crecer. | Espera aprobación |
| 77 (B30) | Bugs | El lector de PDF puede leer "1,250" como mil doscientos cincuenta en laboratorios con coma decimal. | src/lib/leer-pdf.ts:110-113 | PDF con "TSH 1,250". | Por confirmar |
| 78 (B31) | Bugs | Un carrito mal guardado en el navegador truena la tienda. | src/lib/tienda.ts:125-133 | `localStorage.setItem("eleviamd:carrito","null")` y recargar. | Arreglado |
| 79 (B32, E27) | Datos | Pedidos y membresías "pendientes de pago" nunca vencen, y cada clic en "Contratar" crea otra suscripción pendiente. | src/lib/tienda-servidor.ts:197-198; src/app/api/membresia/route.ts:27 | Abrir el pago y no pagar varias veces. | Espera aprobación |
| 80 (B34) | Bugs | En membresías, si el monto no coincide, el aviso de pago se ignora sin dejar registro. | src/app/api/mercadopago/webhook/route.ts:23 | Pago de membresía con un monto distinto. | Arreglado |
| 81 (B35) | Bugs | El último día del plan, de 18:00 a 24:00, una parte de la app lo da por vencido y otra por vigente. | migración membresías:64 vs analisis_comida.sql:31-32 | Plan que vence hoy, abrir la app a las 20:00. | Espera aprobación |
| 82 (B36) | Bugs | Un comentario dice "Firestore" donde es Supabase. | src/lib/store.ts:9 | — | Arreglado |
| 83 (E23) | Datos | Las llamadas a Daily (videoconsulta) no tienen tiempo límite. | src/app/api/videoconsulta/route.ts:16-24 | Daily lento a la hora de la cita. | Arreglado |
| 84 (E24) | Datos | El carrito se vacía antes de pagar: si la persona cancela en Mercado Pago y regresa, el carrito está vacío. | src/app/(app)/marketplace/carrito/page.tsx:262 | "Pagar", cancelar en Mercado Pago y regresar. | Espera aprobación (cambia el flujo) |
| 85 (E26) | Datos | Si el servicio de sesiones de Supabase se cae, las APIs dicen "Inicia sesión para continuar" aunque la persona sí tenga sesión. | src/lib/ia-servidor.ts:14-21 | Supabase Auth caído. | Espera aprobación |
| 86 (E29) | Datos | Las migraciones no se pueden volver a correr: crean reglas sin borrarlas antes. Ninguna borra columnas ni tablas. | supabase/migrations/*.sql | Volver a aplicar una migración en el beta. | Espera aprobación |
| 87 (E30) | Datos | `revisar.mjs` ejecuta cualquier SQL en el beta sin candado de solo lectura. Los demás scripts tienen fija la base beta y no pueden tocar producción. | scripts/beta/revisar.mjs:2-4 | `node scripts/beta/revisar.mjs "delete …"`. | Espera aprobación |
| 88 (E31) | Datos | Riesgos menores: borrar un producto borraría su historial de movimientos; si falla el alta de un médico a la mitad, al reintentar no se genera enlace; capturar dos veces el gasto del mismo día lo reemplaza sin avisar. | migración membresías:129, 144; src/app/api/admin/medicos/route.ts:49-70; src/lib/marketing.ts:66 | Capturar dos veces el gasto de un día. | Espera aprobación |
| 89 (S12) | Seguridad | El webhook no valida la firma de Mercado Pago (el daño es bajo porque siempre vuelve a consultar el pago). | src/app/api/mercadopago/webhook/route.ts:8-15 | POST sin firma responde 200. | Espera aprobación |
| 90 (S13) | Seguridad | Un enlace con tokens en `#access_token` abre la sesión de otra persona (login CSRF). | src/lib/nube.ts:322-331 | Abrir /entrar/nueva-contrasena con tokens ajenos. | Espera aprobación |
| 91 (S14) | Seguridad | `plan_diabetes` acepta el id de otra persona y dice si está inscrita en el programa. | supabase/migrations/20261027120000_control_diabetes.sql:7-13 | `rpc('plan_diabetes', {p_usuario: '<otro>'})`. | Espera aprobación |
| 92 (S15) | Seguridad | El paciente puede registrar chequeos o metas de diabetes como si los hubiera hecho su médico. | control_diabetes.sql:26, 53, 64-76 | Insertar un chequeo con `autor` = el médico. | Espera aprobación |
| 93 (S16) | Seguridad | Ventas puede reactivar a un médico desactivado o convertir cualquier cuenta en médico. | src/app/api/admin/medicos/route.ts:36, 47-57 | Dar de alta el correo de un médico desactivado. | Espera aprobación |
| 94 (S17) | Seguridad | Los registros del servidor guardan datos personales (nombre, correo, dirección, texto de la IA). | src/app/actions.ts:86; src/app/api/tienda/pedido/route.ts:61; src/lib/ia-servidor.ts:134 | Formulario con un dato inválido y revisar los logs de Vercel. | Arreglado |
| 95 (S18) | Seguridad | Faltan encabezados de seguridad (CSP, X-Frame-Options): la app se puede meter en un iframe de otro sitio. | next.config.ts | `curl -sI` al beta. | Espera aprobación |
| 96 (S19) | Seguridad | El bucket público `productos` no limita el tipo ni el tamaño de los archivos. | supabase/migrations/20261025090000_tienda.sql:110 | Subir un .svg como foto de producto. | Por confirmar |
| 97 (S20) | Seguridad | El código del médico (6 caracteres hexadecimales) se puede adivinar probando, sin límite de intentos. | supabase/migrations/20261024130000_portal_medico.sql:10, 76-91 | `rpc('vincular_medico')` en un ciclo. | Espera aprobación |
| 98 (S21) | Seguridad | Los scripts del beta se conectan a la base sin verificar el certificado. | scripts/beta/*.mjs (p. ej. sembrar.mjs:10) | Revisar `new pg.Client`. | Espera aprobación |
| 99 (S22) | Seguridad | Ventas, Almacén y Contabilidad pueden marcar pedidos como pagados o activar membresías sin pago, y no queda bitácora. | migraciones equipo_e_indicadores.sql:55, membresias…sql:75-76 | Como Ventas, actualizar una suscripción a "activa". | Espera aprobación |
| 100 (R12) | Rendimiento | El estudio de marketing carga las piezas dos veces y las vistas previas no se cargan de forma diferida. | src/app/(admin)/admin/marketing/estudio/page.tsx:76-95 | Abrir el estudio con Red. | Espera aprobación |
| 101 (R13) | Rendimiento | Para buscar un correo, el alta de médico o de equipo recorre todas las cuentas de 1000 en 1000. | src/app/api/admin/medicos/route.ts:14-21; admin/equipo/route.ts:13 | Alta con miles de cuentas. | Espera aprobación |
| 102 (R14) | Rendimiento | Las solicitudes traen todos los leads sin límite y faltan índices para el tablero de marketing. | src/lib/admin.ts:41; marketing_medicion.sql:10, 81-82 | /admin/pacientes con muchos leads. | Espera aprobación |
| 103 (R15) | Rendimiento | Las reglas de acceso pueden evaluarse fila por fila (aviso "auth_rls_initplan" de Supabase). | supabase/migrations/* | Supabase → Advisors → Performance. | Por confirmar |
| 104 (R16) | Rendimiento | Faltan índices en mensajes no leídos y en citas del médico. | supabase/migrations/20261024150000_telemedicina.sql:31-43 | `explain` con volumen. | Espera aprobación |
| 105 (R17) | Rendimiento | El logo baja un archivo de 31 KB para mostrarse a unos 115 px de ancho, en todas las páginas. | src/components/site-header.tsx:29 y los tres portales | Buscar `logo-light…&w=1920` en el HTML. | Espera aprobación |
| 106 (R18) | Rendimiento | El lector de PDF (1.26 MB) no tiene caché larga ni versión en el nombre. | scripts/copiar-worker-pdf.mjs:5; src/lib/leer-pdf.ts:259 | `curl -I` a /pdf.worker.min.mjs. | Espera aprobación |
| 107 (R20) | Rendimiento | El análisis de comida hace 4 consultas seguidas antes de llamar a la IA; dos podrían ir en paralelo. | src/app/api/comida/route.ts:95-110 | Subir una foto en /comida. | Espera aprobación |
| 108 (R21) | Rendimiento | 8 pantallas piden el usuario al servidor de sesiones solo para saber su id, que ya está en memoria. | diabetes/page.tsx:66; historia-clinica/page.tsx:30; composicion/page.tsx:17 y otros | Abrir /diabetes con Red. | Espera aprobación |
| 109 (R22) | Rendimiento | El historial de escaneos corporales no tiene límite y las miniaturas son fotos completas. | src/lib/composicion.ts:26 | Paciente con muchos escaneos. | Espera aprobación |
| 110 (R23) | Rendimiento | El modelo del escaneo corporal pesa unos 9 MB; hay una versión ligera. | src/lib/escaneo-corporal.ts:32-33 | Abrir el escaneo con datos móviles. | Por confirmar (comparar precisión) |
| 111 (R24) | Rendimiento | 6 archivos sin uso en `public/`: logo.png y 5 SVG de la plantilla de Next. | public/logo.png, file.svg, globe.svg, next.svg, vercel.svg, window.svg | `grep` en src/ no los encuentra. | Arreglado |
| 112 (D10) | Diseño | El mensaje "Algo salió mal." del estudio creativo no dice qué hacer. | src/app/(admin)/admin/marketing/estudio/page.tsx:455 | Una acción que falle. | Arreglado |
| 113 (D13) | Diseño | En Antecedentes, el médico ve claves internas: "prediabetes, hipertension, colesterol" (sin acento). | src/app/(medico)/medico/pacientes/[id]/page.tsx:276 | Expediente de un paciente con condiciones. | Arreglado |
| 114 (D14) | Diseño | El estado del tratamiento se muestra en minúsculas ("activo"). | src/app/(medico)/medico/pacientes/[id]/page.tsx:206, 449 | Expediente → Tratamientos. | Arreglado |
| 115 (D16) | Diseño | En escritorio de 768 px de alto, la barra lateral de gestión esconde 8 secciones tras un scroll sin pista. | src/components/admin-shell.tsx:88 | Cualquier /admin a 1366×768. | Espera aprobación |
| 116 (D17) | Diseño | "Páginas más vistas" mezcla nombres con rutas crudas ("/plan/menu"). | src/app/(admin)/admin/indicadores/page.tsx:46-50 | /admin/indicadores. | Arreglado |
| 117 (D18) | Diseño | "Recurrencia (DAU / MAU)" muestra "0%" cuando es 0.48%, porque redondea a entero. | src/app/(admin)/admin/indicadores/page.tsx:54 | /admin/indicadores, 30 días. | Arreglado |
| 118 (D22) | Diseño | En "Recomendados para ti", cada tarjeta dice "Indicado por tu médico" dos veces. | src/app/(app)/marketplace/page.tsx:54; src/components/tienda.tsx:58 | /marketplace con indicaciones. | Arreglado |
| 119 (D23) | Diseño | La misma sección se llama "Marketplace" y "Tienda EleviaMD". | src/app/(app)/marketplace/page.tsx | /marketplace y /membresia. | Espera aprobación |
| 120 (D24–D28) | Diseño | Colores fuera de la paleta: bandas de glucosa, líneas del escaneo corporal (`#e11d48`), gris `text-neutral-600` en la historia clínica, error de cerrar sesión (`#f3b8b0`), degradado NAD+ (`#c9a58c`). | src/components/glucosa.tsx:10, 73, 154; composicion-corporal.tsx:500; medico/pacientes/[id]/historia/page.tsx:217; cerrar-sesion.tsx:75; src/app/page.tsx:204 | Ver esas pantallas. | Arreglado |
| 121 (D29) | Diseño | En celular, el texto de ejemplo de "Indicación para la IA" queda cortado. | src/app/(admin)/admin/marketing/estudio/page.tsx:255 | Estudio en celular 390 px. | Arreglado |
| 122 (D30) | Diseño | "Campañas" se queda de 4.5 a 6 s en el esqueleto de carga en el beta. | src/app/(admin)/admin/marketing/page.tsx | Abrir /admin/marketing. | Por confirmar |
| 123 (lint) | Bugs | Dos variables sin usar en el generador del beta (avisos del lint). | scripts/beta/sembrar.mjs:391 | `npx eslint`. | Arreglado |
| 124 (local) | Datos | `.env.beta.local` solo tiene variables con prefijo `BETA_`: levantar el proyecto en local "contra el beta" en realidad usa `.env.local` (producción). Durante la auditoría hubo un intento de inicio de sesión fallido por usuario del beta contra producción; no se escribió nada. | docs/DESARROLLO.md (falta la instrucción) | `next dev` con esas variables cargadas. | Espera aprobación (documentar cómo correr local contra el beta) |

### Lo que está bien (comprobado)

- Las 46 tablas tienen RLS, y las 17 APIs que piden sesión responden 401 sin ella (probado en el beta).
- Las APIs que usan la llave de servicio revisan el rol antes de actuar.
- Los archivos `.env*` nunca se subieron a git y no hay llaves escritas en el código.
- Mercado Pago: el pago no se aplica dos veces, el webhook vuelve a consultar el pago y compara el monto, y los precios se calculan en el servidor.
- Las llaves de Oura se guardan cifradas.
- Las citas no se pueden empalmar.
- Gemini y envia.com tienen tiempo límite y mensajes en español.
- Los scripts del beta tienen la base beta fija y no pueden tocar producción.
- Ningún botón de solo ícono está sin etiqueta, y ninguna imagen sin texto alternativo.
- En celular solo desborda una pantalla de 28 medidas (la #16).

## Plan de arreglo (en orden)

Todo lo que sigue, salvo el paso 0, espera tu aprobación.

0. **Hecho** (commit aparte de arreglos básicos): textos, mensajes de error, colores, desbordes, validaciones que truenan y código sin uso. Ver «Arreglos hechos».
1. **Crítico — no perder expedientes de otros** (#1 ya resuelto; falta #7): que al eliminar su cuenta un paciente no se borren sus pedidos, suscripciones e historia clínica firmada, y que sí se borren sus fotos.
2. **Confirmar fuera del código** (#9, #10, #11, #38): que `PAGOS_SIMULADOS` no exista en producción, plan de respaldos y PITR de Supabase, facturación de Gemini y repo privado. Los pasos 1 y 2 se pueden hacer el mismo día.
3. **Pagos y tienda** (#5 y #8 ya resueltos; #4 en parte; faltan #31, #6, #21, #19, #20): webhook que también reintente cuando falla la consulta a Mercado Pago, pedido en una sola transacción, carrito sin productos fantasma, envío que se recotiza, transiciones de pedido controladas y plan futuro que no se aplique antes.
4. **Que no se pierdan datos de salud** (#2, #3, #30, #33, #35): no subir si la descarga falló, guardado con control de versión, conservar lo capturado sin conexión y proteger la historia clínica de ediciones simultáneas.
5. **Permisos** (#40, #41, #45, #44, #39, #51, #99, #92, #93, #91, #97): médico desactivado sin acceso, citas que el médico solo pueda completar, candado legal de marketing en el servidor, formularios públicos por el servidor con límite, redirección segura, "Mis pedidos" filtrado y bitácora de cambios del equipo.
6. **Respaldos** (#10): exportación semanal de la base y de los archivos.
7. **Rendimiento** (#12, #13, #14, #46, #49, #50): landing más ligera, panel del médico con datos resumidos, latido de medición cada pocos minutos e índices.
8. **Inventario y finanzas** (#26, #27, #70, #72, #76, #79): órdenes de compra en una transacción, mermas por lote, fechas en hora de México, un solo "valor a costo" y pendientes que venzan.
9. **Diseño visible** (#61, #62, #60, #64, #115, #119): menú de gestión en celular, gráficas legibles, lista de pacientes alineada, "Conocer más" con destino real y un solo nombre para la Tienda.
10. **Resto de bajos**, según prioridad.

## Arreglos hechos (básicos, sin aprobación)

Van en un commit aparte para poder deshacerlos. Antes de cualquier cambio se hizo un commit de respaldo («Respaldo antes de la auditoría general»). Nada se publicó.

- **Desbordes**: el CRM ya no se corta en escritorio (#15) y el expediente del paciente ya no se desplaza de lado en celular (#16).
- **Textos**: el mensaje de prediabetes ya no contradice los valores normales (#55) y los análisis que siguen en rango dicen «Sigue en rango» (#56). Las condiciones y medicamentos se ven con su nombre en el expediente del médico («Presión alta») (#113) y los estados con mayúscula (#114). Indicadores muestra los nombres de las páginas (#116) y la recurrencia con un decimal (#117). Se quitó el «Indicado por tu médico» repetido (#118), se acortó el texto de ejemplo del estudio (#121) y se cambió «Algo salió mal.» (#112).
- **Mensajes de error**:
  - Página 404 y pantalla de error propias, en español (#57, #58).
  - Mensajes claros sin conexión o cuando el servidor tarda: tienda, membresía, videoconsulta, altas y eliminar cuenta (#28).
  - Errores de «Tu cuenta» en español (#29). El análisis de comida avisa si no se guardó (#34).
  - **Aviso general** en toda la app cuando una carga o una acción falla sin mensaje propio (#17, #18, #36).
- **Validaciones que truenan**:
  - Coma decimal y rangos en la captura de composición (#22).
  - Sin «Obesidad» falsa cuando no hay dato de grasa (#23).
  - CSV de glucosa con fecha imposible (#24) y glucosa con fecha vacía (#69).
  - Mínimo de inventario vacío (#71), revisión de marketing sin campo (#73) y carrito mal guardado (#78).
- **Estabilidad y registros**:
  - Tiempo límite de 10 s en las llamadas a Daily (#83).
  - Registro cuando el monto de una membresía no coincide (#80).
  - Los registros del servidor ya no guardan nombre, correo, dirección ni el texto de la IA (#94).
- **Visual**:
  - Etiqueta del beta sobre la barra inferior y con colores de la paleta (#54).
  - Textos de la landing de 9 px subidos a unos 10–11 px (#63) y precio en una sola línea (#59).
  - Colores fuera de la paleta cambiados a los de la marca (#120).
- **Código sin uso**: 6 archivos de `public/` borrados (#111), comentario corregido (#82) y avisos del lint resueltos (#123).

**Comprobación**:
- Compila sin errores de tipos (`tsc`) y el `build` de producción pasa.
- El lint bajó de 3 avisos a 1; el que queda ya estaba antes (`window.location.assign` en membresía).
- Se levantó en local contra la base beta y se recorrieron 20 pantallas de paciente, médico y gestión, en escritorio y celular: ninguna desborda, no hubo errores de JavaScript y el aviso general no aparece cuando todo está bien.
- Se provocó una falla a propósito y el aviso sí apareció.

## Comparación con auditorías anteriores

No existe una auditoría anterior en el proyecto: esta es la primera, y sirve como punto de partida para la siguiente.
