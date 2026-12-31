# P6 · Comunicación y mantenimiento

Conectar hilo, archivos, búsqueda, envío grupal, registro de incidencia y seguimiento. Habilitar consultas con contexto desde cobros y servicios.

**Dependencias** — P1–P5 para identidad, archivos y referencias de origen. El hilo básico puede iniciarse después de P3.

**Reutilización posterior** — Conversaciones y avisos, contacto a partir de saldos, casos o ayuda.

**Criterio de salida** — Reintentar mensaje sin duplicación, impedir lectura ajena y comprobar el paso de incidencia abierta a resuelta.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U42 ChatBubble, U43 MessageComposer |
| Negocio compartido | B11 MaintenanceSummary, B13 MessageThread |
| Funcionalidad | F048 SearchConversations, F049 SendMessage, F050 SendAttachment, F051 BroadcastNotice, F052 TrackMaintenance, F053 ResolveMaintenance, F054 SharedFiles, F087 ReportIssue |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A09 Chat y mantenimiento | A901–921 | B05, R01, R02, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U12, U13, U14, U15, U16, U17, U18, U19, U21, U23, U24, U25, U26, U34, U44, U45, U48 |
| I06 Mensajes y adjuntos | I601–609 | B05, R07, R08, U01, U02, U03, U04, U05, U07, U08, U09, U12, U13, U14, U15, U18, U19, U23, U25, U26, U44, U45 |
| I07 Ayuda y mantenimiento | I701–712 | F077, R07, U01, U02, U03, U04, U05, U06, U07, U08, U09, U11, U12, U13, U14, U15, U17, U18, U19, U23, U33, U34, U44, U45, U48 |

**Recorridos que podrán verificarse al terminar esta fase** (36) — A02.01, A02.04, A06.04, A07.08, A09.01, A09.02, A09.03, A09.04, A09.05, A09.06, A09.07, A09.08, A09.10, A09.11, I02.03, I03.03, I03.04, I03.06, I04.10, I05.03, I05.07, I06.01, I06.02, I06.03, I06.04, I06.05, I06.06, I07.01, I07.02, I07.03, I07.04, I07.05, I07.06, I07.07, I07.08, I09.06.

## Trabajo sobre el repositorio

Lee [el plan maestro](../../IMPLEMENTACION.md), [el estado](../IMPLEMENTATION_STATUS.md) y [P6.json](P6.json). Usa los pares de esta fase y confirma las salidas a otros módulos con [los recorridos](recorridos.json).

## Revisión del frontend de demostración · 29 de diciembre de 2026

Se implementaron A901–A921, I601–I609 e I701–I712 con datos sintéticos. Los mensajes, archivos, avisos, horarios y solicitudes permanecen en memoria y no se envían, almacenan ni sincronizan entre roles. La selección de archivos conserva solo el nombre temporal, sin leer su contenido. Los permisos y la pertenencia reales requieren servicio.

Se contrastaron los mapas A09, I06 e I07 y los dos PNG de cada vista con [84 capturas propias](../evidencia/P6-visual-2026-12-29.zip), a 390 y 1440 px. Las referencias no se distribuyen en esa evidencia. Se corrigieron el orden de paneles, la bandeja móvil, los diálogos A903–A904, A908, A914, I602–I603, I607 e I705 y problemas de foco con texto al 200 %. Persisten diferencias visuales: se usan fotografías disponibles del proyecto, avisos explícitos de demostración y formularios simplificados; las capturas no suponen equivalencia al píxel. El script `scripts/review-p6.cjs` revisó desbordamiento normal y ampliado y hasta ocho controles por vista con movimiento reducido, sin incidencias; no sustituye una revisión exhaustiva de teclado ni de lectores de pantalla.

En la revisión posterior se volvieron a contrastar los pares afectados: A907–A908, A910–A916, A920–A921 e I703–I712. Los formularios, listas y guías agrupan sus acciones al pie sin fijarlas sobre el contenido; el selector de adjuntos se despliega bajo demanda, devuelve el foco al cerrarse tras una selección válida y los reportes y la renovación muestran su contexto sintético. Los avisos de ejemplo, los textos sin entrega y los selectores de archivos sin subida permanecen deliberadamente distintos de las referencias. La [evidencia posterior](../evidencia/P6-ajustes-2026-12-29.zip) contiene las 84 capturas propias y los resultados de desborde y foco, sin los PNG de referencia.

Hay 42 historias de escenarios, más historias de las piezas compartidas U42/U43 y B11/B13. La auditoría automatizada de historias cubre ambos tamaños y temas. `tests/e2e/p6-messages.spec.ts` comprueba en los dos tamaños errores y recuperación, adjuntos y cierre con Escape, búsquedas, mantenimiento, consulta desde servicios, avisos desde cobros, aislamiento de conversaciones y la entrada I06.07 hasta revisar un comprobante sintético. También comprueba dos pestañas y dos estancias sucesivas. La revisión adicional `node scripts/review-p6-flows.cjs`, con el servidor local en el puerto 3399, completó los recorridos indicados en la tabla en los dos formatos. Estas pruebas no acreditan entrega, autorización, sincronización ni una idempotencia de servidor.

En la versión final pasaron `npm run refs:check`, `npm run check`, `npm run format:check` y `npm run verify`: 17 pruebas de contratos y 113 de navegador, incluida la auditoría de las 42 historias y del selector de adjuntos en dos tamaños y dos temas. Una ejecución anterior detectó contraste insuficiente durante la transparencia de entrada; se retiró esa transparencia y la comprobación volvió a pasar. La revisión automatizada de foco detectó también controles fuera de pantalla con texto ampliado; se ajustó el desplazamiento al enfocar y las 84 capturas finales no registraron desbordes ni controles cubiertos en los pasos medidos. Quedan pruebas físicas de cámara, lectores de pantalla y otros navegadores.

Las entradas desde la ficha y los alquileres crean contactos sintéticos diferenciados; Lucía, Elena y Andrés tienen identidades de ejemplo independientes y Andrés tiene un alquiler de ejemplo asociado. El seguimiento y los avisos de los dos roles son escenarios separados: no se afirma que un reporte de inquilino llegue a administración. Los selectores de cámara, fotos y archivos y las opciones de correo o notificación simulan la elección sin transmitir. Los recorridos de la tabla señalan separadamente lo ensayado y lo que todavía requiere prueba integral o integración.

Los proveedores de mensajes, archivos, identidad, permisos y notificaciones quedan como dependencias posteriores. No iniciar P7 desde este trabajo; los criterios de entrega y autorización reales se comprobarán al integrar esos servicios.

La sesión declaró GPT-6.1 Terra con esfuerzo xhigh; el estado de Fast no pudo verificarse con los datos disponibles de la sesión.

## Control por vista

Cada fila registra la comparación visual de los dos formatos. Las rutas de la tabla de recorridos requieren pruebas independientes; las capturas no acreditan sus transiciones.

| Vista | Estado visual | Operación | Ruta anfitriona prevista | Ejecución |
| --- | --- | --- | --- | --- |
| [A901](../../REFERENCIAS.html#A901) | Mensajes · Mensajes | F048 | `/admin/mensajes` | M/E · bandeja y tres contactos sintéticos |
| [A902](../../REFERENCIAS.html#A902) | Lucía Torres · Chat | F049 | `/admin/mensajes` | M/E · hilo local y compositor de revisión |
| [A903](../../REFERENCIAS.html#A903) | Adjuntar al chat · Adjuntar | F050 | `/admin/mensajes` | M/E · diálogo; selector sin lectura ni subida |
| [A904](../../REFERENCIAS.html#A904) | Enviar a Lucía · Enviar | F050 | `/admin/mensajes` | M/E · diálogo; revisión y fallo simulado |
| [A905](../../REFERENCIAS.html#A905) | Lucía Torres · Enviado | F049 | `/admin/mensajes` | M/E · resultado local; sin entrega |
| [A906](../../REFERENCIAS.html#A906) | Nueva conversación · Buscar | F048 | `/admin/mensajes` | M/E · búsqueda de contactos de ejemplo |
| [A907](../../REFERENCIAS.html#A907) | Aviso a inquilinos · Aviso | F051 | `/admin/mensajes` | M/E · aviso, adjunto desplegable y acciones al pie; sin envío |
| [A908](../../REFERENCIAS.html#A908) | Confirmar envío · Confirmar aviso | F051 | `/admin/mensajes` | M/E · diálogo, adjunto y correo simulados |
| [A909](../../REFERENCIAS.html#A909) | Aviso enviado · Avisado | F051 | `/admin/mensajes` | M/E · resultado sin envío |
| [A910](../../REFERENCIAS.html#A910) | Mensajes · Solicitudes | F052 | `/admin/solicitudes` | M/E · bandeja de solicitudes ilustrativas |
| [A911](../../REFERENCIAS.html#A911) | Solicitud 024 · Reporte | F052 | `/admin/solicitudes` | M/E · contacto y solicitud sintéticos, acciones al pie |
| [A912](../../REFERENCIAS.html#A912) | Coordinar reparación · Programar | F053 | `/admin/solicitudes` | M/E · resumen y programación sin visita real |
| [A913](../../REFERENCIAS.html#A913) | Solicitud 024 · Seguimiento | F052 | `/admin/solicitudes` | M/E · seguimiento ilustrativo y acciones al pie |
| [A914](../../REFERENCIAS.html#A914) | Resolver solicitud · Resolver | F053 | `/admin/solicitudes` | M/E · diálogo con contexto y foto sin subida |
| [A915](../../REFERENCIAS.html#A915) | Solicitudes · Resuelto | F053 | `/admin/solicitudes` | M/E · estado resuelto ilustrativo |
| [A916](../../REFERENCIAS.html#A916) | Nueva incidencia · Incidencia | F087 | `/admin/solicitudes` | M/E · incidencia, adjunto desplegable y aviso sin efectos |
| [A917](../../REFERENCIAS.html#A917) | Lucía Torres · Sin enviar | F049 | `/admin/mensajes` | M/E · fallo y reintento locales |
| [A918](../../REFERENCIAS.html#A918) | Compartidos · Archivos | F054 | `/admin/mensajes` | M/E · nombres compartidos sin archivos |
| [A919](../../REFERENCIAS.html#A919) | Buscar en el chat · Buscar chat | F048 | `/admin/mensajes` | M/E · búsqueda limitada al ejemplo |
| [A920](../../REFERENCIAS.html#A920) | Mantenimiento · Todas | F052 | `/admin/solicitudes` | M/E · lista de casos sintéticos |
| [A921](../../REFERENCIAS.html#A921) | Andrés Soto · Renovacion | F049 | `/admin/mensajes` | M/E · alquiler de Andrés y propuesta sintética |
| [I601](../../REFERENCIAS.html#I601) | Mensajes · Mensajes | F049 | `/mi/mensajes` | M/E · hilo local con datos de ejemplo |
| [I602](../../REFERENCIAS.html#I602) | Enviar un archivo · Adjuntar | F050 | `/mi/mensajes` | M/E · diálogo; selector sin subida |
| [I603](../../REFERENCIAS.html#I603) | Enviar a Diego · Confirmar adjunto | F050 | `/mi/mensajes` | M/E · diálogo; revisión sin envío |
| [I604](../../REFERENCIAS.html#I604) | Mensajes · Mensaje enviado | F049 | `/mi/mensajes` | M/E · resultado local sin entrega |
| [I605](../../REFERENCIAS.html#I605) | Buscar en mensajes · Buscar | F048 | `/mi/mensajes` | M/E · búsqueda y foco locales |
| [I606](../../REFERENCIAS.html#I606) | Archivos compartidos · Compartidos | F054 | `/mi/mensajes` | M/E · nombres compartidos sin archivos |
| [I607](../../REFERENCIAS.html#I607) | Consulta a Diego · Consulta | F049 | `/mi/mensajes` | M/E · consulta de agua contextual sin envío |
| [I608](../../REFERENCIAS.html#I608) | Mensajes · Envio pendiente | F049 | `/mi/mensajes` | M/E · fallo y reintento locales |
| [I609](../../REFERENCIAS.html#I609) | Archivos compartidos · Sin fotos | F050 | `/mi/mensajes` | M/E · estado vacío de fotos |
| [I701](../../REFERENCIAS.html#I701) | Ayuda · Ayuda | F077 | `/mi/ayuda` | M/E · ayuda y datos ilustrativos |
| [I702](../../REFERENCIAS.html#I702) | Buscar en ayuda · Buscar respuesta | F077 | `/mi/ayuda` | M/E · resultados de búsqueda locales |
| [I703](../../REFERENCIAS.html#I703) | Registrar un pago · Guia pago | F077 | `/mi/ayuda` | M/E · guía y acceso a Pagos |
| [I704](../../REFERENCIAS.html#I704) | Reportar un problema · Nuevo reporte | F087 | `/mi/solicitudes` | M/E · inmueble, adjunto desplegable y acciones al pie |
| [I705](../../REFERENCIAS.html#I705) | Revisar reporte · Revisar reporte | F087 | `/mi/solicitudes` | M/E · diálogo de revisión sin transmisión |
| [I706](../../REFERENCIAS.html#I706) | Reporte enviado · Reporte enviado | F087 | `/mi/solicitudes` | M/E · resultado sin solicitud real |
| [I707](../../REFERENCIAS.html#I707) | Mis solicitudes · Solicitudes | F052 | `/mi/solicitudes` | M/E · solicitudes de ejemplo abiertas |
| [I708](../../REFERENCIAS.html#I708) | Solicitud 024 · Seguimiento | F052 | `/mi/solicitudes` | M/E · seguimiento ilustrativo |
| [I709](../../REFERENCIAS.html#I709) | Mis solicitudes · Resuelto | F052 | `/mi/solicitudes` | M/E · cierre ilustrativo sin sincronizar |
| [I710](../../REFERENCIAS.html#I710) | Agua compartida · Guia agua | F077 | `/mi/ayuda` | M/E · reparto fijo de ejemplo |
| [I711](../../REFERENCIAS.html#I711) | Consultar contrato · Guia contrato | F077 | `/mi/ayuda` | M/E · contrato sin archivo disponible |
| [I712](../../REFERENCIAS.html#I712) | Corregir un archivo · Guia correccion | F077 | `/mi/ayuda` | M/E · corrección de pago ilustrativa |

## Referencias locales

[Índice de P6](P6.json) · [Galería](../../REFERENCIAS.html) · [Plan maestro](../../IMPLEMENTACION.md)

[Mapa de A09](../referencias/A09/A-09-00.png) · [Mapa de I06](../referencias/I06/I-06-00.png) · [Mapa de I07](../referencias/I07/I-07-00.png)

## Validación de recorridos

El estado de cada recorrido corresponde a los dos formatos. Anota la prueba y el resultado en la última columna. Registra cualquier paso que siga sin conectar.

| ID | Resultado esperado | Ruta del recorrido | Móvil | Escritorio | Evidencia |
| --- | --- | --- | --- | --- | --- |
| A02.01 | Barra inferior | A201 Inicio → A301 Inmuebles → A701 Cobros → A901 Mensajes | Ejemplo | Ejemplo | Navegación inferior en móvil y lateral en escritorio; review-p6-flows.cjs |
| A02.04 | Atender solicitudes | A201 Foto de perfil → A202 Mi gestión → A910 Solicitudes | Ejemplo | Ejemplo | Mi gestión a solicitudes; requiere inmueble de ejemplo en móvil; review-p6-flows.cjs |
| A06.04 | Conversar | A602 Ficha → A902 Chat → A903 Adjuntar | Ejemplo | Ejemplo | Ficha sintética, chat aislado y adjuntar; p6-messages.spec.ts |
| A07.08 | Avisar a varios | A702 Vencidos → A704 Seleccionar → A705 Avisos enviados → A901 Mensajes | Ejemplo | Ejemplo | Vencidos, selección y mensajes sin envío; review-p6-flows.cjs |
| A09.01 | Iniciar un chat | A901 Mensajes → A906 Buscar → A902 Conversación | Ejemplo | Ejemplo | Nuevo mensaje, búsqueda de Lucía y apertura; p6-messages.spec.ts |
| A09.02 | Resolver una duda | A902 Chat → A903 Adjuntar → A904 Revisar envío → A905 Enviado | Ejemplo | Ejemplo | Adjunto ilustrativo, revisión y resultado local mediante reintento; p6-messages.spec.ts |
| A09.03 | Error al enviar | A904 Enviar → A917 Reintentar → A905 Enviado | Ejemplo | Ejemplo | Fallo simulado y reintento local sin duplicar la burbuja; p6-messages.spec.ts |
| A09.04 | Buscar un mensaje | A902 Chat → A919 Buscar → A905 Ir al mensaje | Ejemplo | Ejemplo | Búsqueda y foco en el mensaje local; p6-messages.spec.ts |
| A09.05 | Ver compartidos | A905 Chat → A918 Archivos → A824 Recibo de agua | Ejemplo | Ejemplo | Compartidos y apertura del recibo ilustrativo; p6-messages.spec.ts |
| A09.06 | Acordar renovación | A901 Mensajes → A921 Andrés → A521 Renovar → A522 Confirmación | Ejemplo | Ejemplo | Andrés, alquiler asociado y confirmación simulada; p6-messages.spec.ts |
| A09.07 | Aviso al edificio | A901 Mensajes → A907 Redactar → A908 Confirmar → A909 Aviso enviado | Ejemplo | Ejemplo | Error, recuperación y resultado sin envío; p6-messages.spec.ts |
| A09.08 | Atender un reporte | A901 Mensajes → A910 Solicitudes → A911 Reporte → A912 Programar → A913 Seguimiento | Ejemplo | Ejemplo | Programación ilustrativa con error y recuperación; p6-messages.spec.ts |
| A09.10 | Cerrar el reporte | A913 Seguimiento → A914 Resolver → A915 Resuelta | Ejemplo | Ejemplo | Resolución ilustrativa con error y recuperación; p6-messages.spec.ts |
| A09.11 | Registrar incidencia | A203 Registrar → A916 Incidencia → A920 Todas → A910 Abiertas | Ejemplo | Ejemplo | Registro ilustrativo desde acciones rápidas, todas y abiertas; review-p6-flows.cjs |
| I02.03 | Abrir un mensaje | I202 Mensaje → I601 Chat con Diego | Ejemplo | Ejemplo | Notificación de ejemplo al chat; review-p6-flows.cjs |
| I03.03 | Entrar desde alquiler | I301 Mi alquiler → I302 Ver contrato → I601 Preguntar | Ejemplo | Ejemplo | Contrato, contacto intermedio y chat; review-p6-flows.cjs |
| I03.04 | Hablar con Diego | I301 Administrador → I304 Contacto → I601 Chat | Ejemplo | Ejemplo | Contacto del alquiler al chat; review-p6-flows.cjs |
| I03.06 | Pedir mantenimiento | I304 Contacto → I704 Reportar → I705 Revisar → I706 Enviar | Ejemplo | Ejemplo | Contacto al reporte y resultado ilustrativo; review-p6-flows.cjs |
| I04.10 | Preguntar por el pago | I410 Ver motivo → I601 Chat con Diego | Ejemplo | Ejemplo | Pago observado, corrección y consulta al chat; review-p6-flows.cjs |
| I05.03 | Preguntar por el agua | I502 Consultar → I607 Escribir → I601 Ver respuesta | Ejemplo | Ejemplo | Consulta de agua y resultado no enviado; p6-messages.spec.ts |
| I05.07 | Ver un documento | I601 Chat → I606 Compartidos → I503 Descargar | Parcial | Parcial | Recibo ilustrativo abierto; descarga real deshabilitada; review-p6-flows.cjs |
| I06.01 | Consultar un cargo | I502 Agua → I607 Consulta → I601 Ver respuesta | Ejemplo | Ejemplo | Consulta de agua y resultado no enviado; p6-messages.spec.ts |
| I06.02 | Compartir un archivo | I601 Chat → I602 Añadir → I603 Revisar → I604 Enviar | Ejemplo | Ejemplo | Adjunto sintético hasta resultado no enviado; p6-messages.spec.ts |
| I06.03 | Si no se envía | I603 Enviar → I608 Reintentar → I604 Enviado | Ejemplo | Ejemplo | Fallo simulado y reintento local; p6-messages.spec.ts |
| I06.04 | Encontrar un mensaje | I601 Lupa → I605 Buscar → I601 Ir al mensaje | Ejemplo | Ejemplo | Búsqueda y foco en mensaje de ejemplo; p6-messages.spec.ts |
| I06.05 | Abrir un recibo | I601 Chat → I606 Archivos → I503 Recibo de agua | Ejemplo | Ejemplo | Compartidos y recibo ilustrativo; descarga deshabilitada; review-p6-flows.cjs |
| I06.06 | Ver las fotos | I601 Chat → I606 Compartidos → I609 Sin fotos | Ejemplo | Ejemplo | Compartidos y estado sin fotos; p6-messages.spec.ts |
| I06.07 | Adjuntar un pago desde mensajes | I602 Adjuntar → I401 Pagos → I404 Comprobante → I406 Adjuntar → I408 Revisar | Parcial | Parcial | `p6-messages.spec.ts`: entrada desde chat y archivo sintético hasta revisión; no se transmite ni se valida permiso real |
| I07.01 | Registrar un pago | I701 Ayuda → I702 Buscar pago → I703 Ver guía → I401 Pagos | Ejemplo | Ejemplo | Búsqueda, guía y entrada a Pagos; p6-messages.spec.ts |
| I07.02 | Corregir un pago | I702 Buscar pago → I712 Ver guía → I410 Ver motivo → I411 Corregir | Ejemplo | Ejemplo | Guía, pago observado y diálogo de corrección; review-p6-flows.cjs |
| I07.03 | Entender el agua | I701 Ayuda → I710 Ver guía → I502 Reparto | Ejemplo | Ejemplo | Guía y entrada al reparto ilustrativo; p6-messages.spec.ts |
| I07.04 | Encontrar el contrato | I701 Ayuda → I711 Ver guía → I302 Ver contrato | Ejemplo | Ejemplo | Guía y contrato de ejemplo sin archivo real; p6-messages.spec.ts |
| I07.05 | Pedir mantenimiento | I701 Ayuda → I704 Nuevo reporte → I705 Revisar → I706 Enviado | Ejemplo | Ejemplo | Reporte ilustrativo, error y edición; p6-messages.spec.ts |
| I07.06 | Seguir la solicitud | I706 Ver solicitud → I708 Seguimiento → I601 Coordinar | Ejemplo | Ejemplo | Resultado, seguimiento ilustrativo y chat; p6-messages.spec.ts |
| I07.07 | Consultar el cierre | I701 Mis solicitudes → I707 Abiertas → I708 Ver avance → I709 Resueltas | Ejemplo | Ejemplo | Solicitudes abiertas, seguimiento y resueltas; review-p6-flows.cjs |
| I07.08 | Hablar con Diego | I701 Ayuda → I601 Mensajes | Ejemplo | Ejemplo | Ayuda al chat; review-p6-flows.cjs |
| I09.06 | Coordinar la entrega | I907 Fin de alquiler → I601 Escribir a Diego | Ejemplo | Ejemplo | `p6-messages.spec.ts`: desde perfil y fin de alquiler al chat aislado; ninguna comunicación real |
