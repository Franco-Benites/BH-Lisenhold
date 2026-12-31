# Estado de implementación

**Punto de partida de esta entrega** · P0 y P1 implementadas como frontend de prueba. El portal inicial permite recorrer 54 vistas en móvil y escritorio con un adaptador local. Ver [la revisión de P1](P1.md) y [la guía de inicio](../README.md).

| Fase | Vistas de negocio previstas | Estado |
| --- | --- | --- |
| [P0](fases/PHASE-00.md) | 0 | Sistema base, 15 piezas, pruebas y ejemplos |
| [P1](fases/PHASE-01.md) | 54 | 54 pares ejecutados en Chromium. Integración remota pendiente |
| [P2](fases/PHASE-02.md) | 48 | Frontend de demostración; auditoría por ID con cuatro recorridos parciales; sin backend |
| [P3](fases/PHASE-03.md) | 48 | Frontend de demostración; auditoría por ID con dos recorridos parciales; sin backend |
| [P4](fases/PHASE-04.md) | 51 | Frontend de demostración revisado; dependencias de servicio y P6 pendientes |
| [P5](fases/PHASE-05.md) | 38 | Frontend de demostración revisado en ambos formatos; servicios reales pendientes |
| [P6](fases/PHASE-06.md) | 42 | Frontend de demostración revisado y cerrado con límites; integración real pendiente |
| [P7](fases/PHASE-07.md) | 126 | Frontend de demostración cerrado con límites: 126 vistas y 80 recorridos verificados; servicios y P8 pendientes |
| [P8](fases/PHASE-08.md) | 81 | Frontend de demostración revisado y cerrado con límites: 81 pares contrastados y 61 recorridos probados, algunos por tramos; servicios reales pendientes |
| [P9](fases/PHASE-09.md) | 12 | Demostración recorrida con límites visuales y de datos; servicios no integrados |

## Continuar aquí

Mantén este bloque al día para el siguiente agente. El [plan completo](../IMPLEMENTACION.md) define el orden y la [galería](../REFERENCIAS.html) permite consultar los diseños de las nueve fases de negocio.

| Campo | Último dato |
| --- | --- |
| Fase activa | [P9](fases/PHASE-09.md), demostración recorrida con límites y auditoría histórica por ID documentada. |
| Bloque actual | A1201–A1212 con filtros transferidos, gastos en memoria, 13 recorridos y vista previa sin descarga. |
| Último bloque de producto | [P7](fases/PHASE-07.md) · Publicaciones y visitante de demostración revisados; mapa esquemático, alternativas de medios ausentes y servicios no integrados. |
| Próxima acción | Integrar y verificar con servicios autorizados la autenticación, cartera persistente, fallos de red y documentos de las seis filas parciales; conservar deshabilitada la descarga mientras no haya archivo autorizado. |
| Pruebas | Pasaron `refs:check`, `check` y `format:check`; los ocho casos nuevos de P2/P3 pasaron también sobre producción. [verify](evidencia/P23-continuacion-2026-12-30/verify.log) se interrumpió sin resumen tras 502 aprobaciones, tres fallos y cinco casos sin resultado; los ocho casos [pasaron en reintento dirigido](evidencia/P23-continuacion-2026-12-30/reintento-dirigido.log). No hay una ejecución integral limpia en una sola corrida. |
| Archivos y evidencia | [Mapa de auditoría por ID](fases/AUDIT-P2-P3.md), tablas de [P2](fases/PHASE-02.md), [P3](fases/PHASE-03.md) y [P9](fases/PHASE-09.md), `tests/e2e/p23-audit.spec.ts` y `tests/e2e/p9-stories.spec.ts`. |
| Límites de la demostración | No hay backend, exportaciones reales ni autorización de servidor; los datos y efectos son ficticios y temporales. Los indicadores fijos y las diferencias visuales de P9 están detallados en su fase. |

El catálogo V101 tiene la búsqueda y los filtros en la cabecera, etiquetas completas compactas y el mapa dentro del flujo. Se volvieron a contrastar V101 y V203 en móvil y escritorio y se actualizaron las capturas de los resultados filtrados; siguen pendientes diferencias de tarjetas y composición, además de las fotos no autorizadas. Pasaron 14 pruebas dirigidas del ajuste y, después del último cambio de estilos, cuatro pruebas de accesibilidad en ambos temas y tamaños con texto ampliado y movimiento reducido; también pasó el build.

El resumen de cartera y el historial de ocupación tienen nuevas composiciones visuales. A412/A413 se pueden recorrer desde la ficha de un espacio o la administración del inmueble con una estancia sintética identificada como demostración; los alquileres y documentos reales requieren integración posterior. La comprobación `npm run check` y ambos accesos al historial en Chromium pasaron; la comparación visual completa sigue pendiente.

A305 reutiliza el estilo y los iconos compartidos para el selector de tipo. El registro, la validación y la recuperación del borrador pasaron en móvil y escritorio; se compararon A305–A307 en móvil. Una captura adicional de escritorio no terminó por un fallo de navegación del script, así que esa revisión visual sigue pendiente.

A302 incorpora el resumen de inmuebles y espacios libres calculado a partir de los datos de demostración ya presentes. A302/A303 cuentan con historias directas y se contrastaron inicialmente en móvil y escritorio. El directorio de escritorio se recompuso con tarjetas y cuadrícula de disponibilidad; se capturó después del ajuste. A303 incorpora el interruptor de archivados y permite llegar a la restauración de los datos locales; se probó en ambos tamaños. Las cuatro historias de cartera actualizadas abrieron en ambos temas y se comprobó el filtro; quedan diferencias visuales.

A617 incorpora el aviso de estancia de ejemplo y la acción de consulta del historial. Se capturó en móvil y escritorio, ambas entradas al historial pasaron en los dos tamaños y su nueva historia abrió en ambos temas. Después de la última suite se cambió el icono del aviso por el alias de escudo del registro compartido. El acceso y los datos reales requieren servicio.

A601/A604/A617 incorporan la variante de fichas del selector compartido y sus opciones siguen el orden de las referencias. Cuatro pruebas de directorios e historial pasaron en ambos tamaños; la historia de la variante abrió en ambos temas y se probó a 320 px con texto ampliado. El ajuste es posterior a la última verificación completa.

A604 se contrastó nuevamente en móvil y escritorio después de incorporar la tarjeta y el aviso compartidos. La historia directa abrió en ambos temas y el recorrido de alta y asignación de ejemplo pasó en ambos tamaños; la integración real sigue pendiente.

A601 se volvió a capturar en ambos tamaños con el título de directorio y las fichas actualizadas. Sus historias y las de A604/A617 abrieron en ambos temas; la búsqueda, el regreso y la edición pasaron en los dos tamaños.

Tras los últimos ajustes se abrieron las 83 historias de funcionalidades en claro y oscuro: 166 aperturas sin errores de ejecución. Esta comprobación no sustituye la revisión visual de cada estado ni las integraciones de backend.

A211/A212/A312/A405 se contrastaron en móvil y escritorio. A212 incorpora la acción de mostrar montos y A405 presenta iconos compartidos en los selectores; se comprobaron sus recorridos en ambos tamaños. Las historias de las cuatro vistas abrieron en ambos temas. Estos cambios son posteriores a la última suite completa.

I302/I303 se contrastaron en móvil y escritorio. La descarga sigue deshabilitada sin archivo y el resultado se identifica como ejemplo; ambos recorridos y sus historias se comprobaron en los dos tamaños y temas. La descarga real y sus permisos requieren servicio.

A202/A203 se contrastaron nuevamente en ambos tamaños. Sus nuevas historias se comprobaron en ambos temas con teclado, Escape, retorno del foco, movimiento reducido y texto ampliado; sus destinos de fases posteriores permanecen pendientes.

A204/A205 se volvieron a contrastar en ambos tamaños y usan la variante de fichas compartida. Sus historias pasaron en ambos temas con texto ampliado, movimiento reducido y recuperación por teclado; la búsqueda real requiere servicio.

A206/A207 se contrastaron nuevamente en móvil y escritorio. Sus historias de avisos y estado vacío pasaron en ambos temas con texto ampliado, movimiento reducido y recuperación por teclado; los avisos reales requieren servicio.

A208 se contrastó en ambos tamaños con el selector de iconos compartidos. Su historia interactiva pasó en ambos temas con texto ampliado, movimiento reducido, Escape y retorno del foco; las métricas reales requieren servicio.

A209/A210 se contrastaron nuevamente en ambos tamaños. Los gráficos y barras se identifican como ejemplos; sus historias pasaron en ambos temas con texto ampliado y foco por teclado, y el mapa se abrió en los dos tamaños. Las métricas reales requieren servicio.

A301/A302 muestran la portada local elegida y conservan una alternativa neutra sin foto; se probó con un PNG sintético en ambos tamaños y se añadió su historia en ambos temas. A303 incluye el selector con iconos y archivados, y su historia pasó con teclado, texto ampliado y retorno del foco. El encabezado móvil del directorio aún difiere de las referencias.

A304 presenta la portada local con el nombre superpuesto y los espacios en una cuadrícula reutilizada. Se verificó con y sin foto en ambos tamaños, junto con la navegación entre espacios; la historia con portada pasó en ambos temas y con texto ampliado. La ocupación real y los destinos posteriores requieren integración.

Las historias de A311/A312 son interactivas y se probaron en ambos temas con texto ampliado, movimiento reducido, Escape y retorno del foco. El archivo y la restauración locales pasaron en ambos tamaños; A311 sigue aislada en Storybook hasta contar con alquileres reales.

La repetición de Storybook identificó el 404 como una solicitud automática de favicon. Se configuró `brand.svg` como icono de la vista previa y se comprobó en desarrollo sin errores de consola. Este ajuste se hizo después de la última verificación completa.

A412/A413 se contrastaron inicialmente en móvil y escritorio. A413 coloca «Volver al historial» al pie con tokens compartidos y el contexto lateral identifica los espacios en lugar del registro; se revisaron capturas posteriores y los accesos al historial pasaron en ambos tamaños. El historial y los documentos reales requieren servicio.

A419 ofrece una vista de ejemplo que permite revisar A403 y A420 sin afirmar que un espacio esté ocupado realmente. Las acciones de alquiler, acceso, servicios y cobros requieren fases posteriores; su integración y las comprobaciones visuales están pendientes.

P3 incorpora directorios, alta y edición de personas, ficha y vista previa de contrato, un recorrido visual para preparar un alquiler y vistas de la estancia del inquilino. Los datos son sintéticos o temporales; no se crea una reserva ni se envían archivos o invitaciones. Las rutas protegidas y recorridos principales se probaron en Chromium a 426 y 1400 px; la vista de contrato sin archivo se comprobó también en dos pestañas y dos estancias. Persistencia, cruces de fechas, accesos, documentos reales y comparación visual completa siguen pendientes.

A604 ofrece la salida a la preparación de un alquiler de ejemplo; A601 busca también por documento y conserva el filtro al volver de la ficha, y A602 incluye las salidas de solicitudes y mensajes hacia la fase posterior. Chromium comprobó el filtro y la salida A604 → A503 con sus regresos en ambos tamaños. Se contrastaron capturas iniciales de A601, A602 y A604 con sus referencias; faltan temas y estados. La selección de persona y las operaciones reales no se guardan en el servicio.

A202 y A203 se compararon en móvil y escritorio; se ajustaron iconos con el registro compartido. `npm run check` y las pruebas de apertura y recuperación de los menús pasaron; siguen pendientes tamaños adicionales y revisión de componentes en ambos temas. El portal privado usa el tema claro según el plan.

La búsqueda de cartera incluye personas y contratos de demostración, y enlaza sus fichas, historial o vista sin archivo. Se comprobaron el filtro, retorno y acceso al contrato en Chromium de móvil y escritorio, y el aislamiento entre sesiones en escritorio; falta conectar el servicio. La historia actualizada se abrió en ambos temas sin errores.

A204/A205 se contrastaron inicialmente con sus referencias en ambos formatos. El estado sin resultados usa la composición compartida y permite limpiar la búsqueda; Chromium comprobó la recuperación en móvil y el recorrido de espacios en ambos tamaños. La historia del estado vacío y su recuperación se abrieron en ambos temas sin errores.

A206/A207 tienen cuatro avisos de ejemplo y un estado visual sin pendientes. Se compararon inicialmente en móvil y escritorio, se probó el regreso a la lista y se abrieron sus historias en ambos temas. Los avisos reales siguen pendientes de integración.

A208 se comparó inicialmente en ambos formatos y usa `Metric` para el resumen anual. La apertura y el regreso del diálogo pasaron; su historia se abrió sin errores en ambos temas.

A209/A210 incorporan barra y gráfico circular con datos de ejemplo identificados; las piezas y vistas tienen historias que se abrieron sin errores en ambos temas. Se realizó una comparación visual inicial y pasó la prueba de disponibilidad de la sesión. Los indicadores reales siguen pendientes del servicio.

A201 incluye las filas de ejemplo de «Para hoy», sin modificar los inmuebles de la sesión. Se revisaron capturas posteriores en ambos formatos y se ajustó la superposición de acciones.

A305–A307 y A405 tuvieron una comparación visual inicial; se ajustaron las acciones de portada y la confirmación del alta. Las pruebas del formulario y su recuperación pasaron en ambos tamaños.

A408/A409 incorporan iconos del registro compartido. A410 reutiliza `Feedback`, `ListRow` y `Badge` para mostrar el espacio creado y sus acciones; se revisaron capturas en móvil y escritorio y el registro completo pasó en ambos tamaños. Las fotos ausentes no se sustituyen por una imagen ficticia.

A404/A417/A418 muestran importe, estado y salida «Crear alquiler» con piezas compartidas; sus historias por tipo se abrieron sin errores en ambos temas. Las pruebas de espacios, la captura de A417 y la entrada a A503 pasaron en móvil y escritorio; faltan capturas de las demás variantes.

A411/A421/A422 usan iconos compartidos y tienen historias por tipo, abiertas en ambos temas tras el último ajuste. Se adaptó la disposición a cada tipo, se capturaron las tres variantes en móvil y escritorio y el recorrido de edición y recuperación pasó en ambos tamaños. Galería y actualización del anuncio requieren integración.

A414/A415 se contrastaron inicialmente en ambos formatos y se ajustaron el diálogo y el resumen de mantenimiento. Sus historias se abrieron en ambos temas; la edición de fechas y los efectos reales requieren integración.

A311/A312 cuentan con historias de archivo bloqueado y disponible, comprobadas en ambos temas. El bloqueo por alquiler real aún requiere integración; la variante bloqueada está disponible como ejemplo en Storybook.

A301/A304 se ajustaron con las acciones de las referencias y se añadieron historias de directorio y ficha, abiertas en ambos temas. La validación y navegación de inmuebles pasaron.

A401/A402 se compararon inicialmente en ambos formatos; se ajustó la cuadrícula y se añadió la salida de creación de alquiler. Las historias de disponibilidad se abrieron en ambos temas; la ocupación real sigue pendiente del servicio.

La verificación general detectó un recorrido de P3 desactualizado por la nueva ficha «Por vencer» y un problema de presentación de dos historias con diálogos. Se corrigieron; el recorrido pasó en móvil y escritorio y la prueba completa de Storybook pasó. La verificación general debe repetirse antes del cierre.

A519 se comparó inicialmente con sus referencias en móvil y escritorio. La edición es una vista de demostración y no guarda cambios reales.

A521/A522 se compararon inicialmente en ambos formatos; el resultado de renovación reutiliza `Feedback`. El recorrido de demostración pasó en móvil y escritorio.

A517/A518 se contrastaron inicialmente con sus referencias móviles y de escritorio. A518 reutiliza `Feedback` y centra el resultado con sus accesos; el recorrido de cierre pasó después del ajuste en móvil y escritorio. Falta revisar capturas posteriores.

A523–A525 se contrastaron inicialmente con sus referencias móviles y de escritorio. A525 reutiliza `Feedback` y agrupa el resumen y sus accesos; mantiene explícito que no se creó ninguna estancia. Las historias directas de revisión y resultado abrieron en ambos temas. Faltan capturas posteriores a los ajustes.

Se añadió una historia directa para el resultado A518, comprobada en ambos temas. Storybook compiló después de añadir las historias.

A511 se comparó en móvil y escritorio con un archivo de ejemplo seleccionado, usando el diálogo y la fila de archivo compartidos. El adjunto no se guarda ni se envía.

A512 se ajustó a la ficha de alquiler por vencer de las referencias y se añadió su historia, que se abrió en ambos temas sin errores. La entrada a renovación pasó en móvil y escritorio.

I301, I304 e I305 tuvieron una comparación visual inicial y ajustes con componentes compartidos; I303 utiliza el estado de resultado compartido. El recorrido de contrato y ejemplo pasó en ambos tamaños.

I302 conserva la descarga deshabilitada sin documento y ubica sus acciones al pie. La prueba de dos pestañas y dos estancias volvió a pasar tras el ajuste.

A609/A612/A614/A615/A618 tienen composiciones diferenciadas con datos de ejemplo y el historial sintético enlazado. Las historias de acceso se abrieron en ambos temas y los recorridos específicos pasaron en móvil y escritorio; faltan las comparaciones visuales completas y el servicio.

A603/A605 tuvieron una comparación inicial en ambos formatos; la edición incluye perfil y contexto usando `Avatar`. Pasaron `npm run check` y el recorrido integral del formulario en ambos tamaños; las historias actualizadas se abrieron en ambos temas.

Los pasos iniciales de registro de inmueble y espacio cuentan con historias propias, abiertas en ambos temas sin errores.

A309/A310/A313/A314 tuvieron una comparación inicial y ajustes con componentes compartidos. El archivo y la restauración de demostración pasaron en móvil y escritorio; se añadieron historias que aún requieren abrirse en ambos temas.

A613/A616 recibieron ajustes de presentación con etiquetas y cuentas de ejemplo. Las pruebas de acceso pasaron en ambos tamaños; faltan capturas y revisión de las historias actualizadas.

Las pantallas de renovación y cierre también se pueden recorrer como demostración: no renuevan contratos, devuelven garantías ni revocan accesos. Sus verificaciones visuales y la integración con el servicio permanecen pendientes.

También están disponibles como demostración las vistas de adenda, edición de condiciones y reasignación; sus recorridos se probaron en Chromium a 426 y 1400 px. No guardan archivos, no cambian cuentas y no envían invitaciones.

Las vistas de accesos, invitaciones y sesiones de A606–A616 y A618 están conectadas con datos de ejemplo. Chromium comprobó los recorridos de clave, suspensión y sesiones en ambos tamaños. No se crean credenciales ni se aplican cambios reales; la revisión visual completa y la integración con el servicio siguen pendientes.

A509 detecta un cruce con un periodo ficticio del espacio de muestra y conserva el borrador al corregirlo; la validación real queda pendiente del servicio. Se repararon los adaptadores de historias de P3 y se verificó la apertura de 26 historias en temas claro y oscuro; falta contrastarlas visualmente con sus referencias.

El alta de alquiler permite registrar una persona de ejemplo sin perder la selección del espacio. La validación del formulario y su recuperación se comprobaron en Chromium a 426 y 1400 px; los datos de la persona permanecen solo en memoria.

`npm run verify` pasó con 38 pruebas después de recompilar; después se ajustó la presentación de A606/A607. Las capturas ajustadas muestran sus acciones dentro del área visible; la revisión de todos sus estados y la comparación visual completa siguen pendientes. P2 y P3 permanecen abiertas.

Las salidas de espacios ocupados y archivo hacia alquileres están conectadas con el directorio de demostración. Chromium comprobó A419 → A501 y el regreso en móvil y escritorio; faltan pruebas específicas de las otras conexiones. Tras los ajustes posteriores a `verify`, pasaron `npm run check`, `npm run format:check` y las pruebas específicas de accesos y del recorrido de espacio.

El historial A412/A413 también se conecta con alquileres y personas anteriores mediante una estancia sintética. Se probaron las entradas desde A502, A518, A520 y A617 en ambos tamaños; falta contrastar visualmente el conjunto.

I302 muestra un resumen informativo y mantiene deshabilitada la descarga sin archivo; I303 ofrece un ejemplo explícito de resultado sin descarga. Ambos estados pasaron en Chromium a ambos tamaños. Se repitió también la prueba de dos pestañas y dos estancias sin recuperar datos previos. La descarga real sigue pendiente hasta contar con un documento autorizado.

A608, A610 y A611 se compararon inicialmente en ambos tamaños con sus referencias. La clave y su copia permanecen deshabilitadas en la demostración; faltan los ensayos completos de teclado, ampliación y temas.

A501 y A510 tuvieron una comparación inicial con sus referencias y se ajustaron usando componentes compartidos. Las comprobaciones de alquiler y contrato pasaron en ambos tamaños; faltan capturas de los ajustes y la comparación de sus demás estados.

A503/A504 se compararon inicialmente y se añadieron tres espacios de ejemplo con fotos permitidas y una variante de fila con imagen en Storybook. El selector solo ofrece personas sin asignar. Chromium volvió a recorrer el alta en ambos tamaños; faltan capturas del ajuste final y el resto de la revisión visual.

A505/A506 tuvieron comparación inicial en móvil y escritorio. El adjunto usa `FileRow` con historia de documento; se comprobó seleccionar, retirar y volver a seleccionar sin enviar ni guardar el archivo. Al regresar se descarta la selección. Faltan capturas del ajuste y revisión de temas.

A507/A508 se contrastaron inicialmente en los dos tamaños y el resumen presenta fechas de calendario en español sin desplazar el día. Las pruebas del recorrido y de formato de fechas pasaron; quedan las capturas del último ajuste y la revisión de temas.

El material de trabajo incluye 500 pares, 32 mapas, 3 guías y 339 secuencias previstas. Contar referencias disponibles es independiente de verificar las vistas en ejecución.

## Cierre de P0

- [x] Registro central de iconos, temas, tipografía Inter local y variables CSS compartidas.
- [x] Quince componentes con historias y controles. Los casos adaptables conservan contenido al cambiar el ancho.
- [x] Radix para foco, menú, Escape, diálogo y restauración. El menú de ambientes del laboratorio prueba navegación por teclado. El menú de acciones de P1 está en la biblioteca compartida.
- [x] Laboratorio con cuatro composiciones, imágenes y estados sintéticos. HTML portátil reproducible.
- [x] Contratos de fallo para validación, red, acceso, conflicto y escritura de resultado incierto.
- [x] Manifiesto web, iconos de instalación y metadatos. P1 añade una pantalla pública de contingencia y reintento.
- [x] Índice visual y ficha de cada fase. P1 incluye 41 primeras necesidades, de las cuales 16 son operaciones. Esos números describen planificación.

## Cierre de P1 · 28 de diciembre de 2026

- Los módulos A01, A13, I01, I08 e I09 están disponibles en móvil y escritorio. Se implementaron las 41 piezas previstas. El seguimiento de los 54 pares está en [PHASE-01](fases/PHASE-01.md).
- Se probaron 108 estados visuales, dos pestañas, dos estancias sucesivas, acceso directo, pérdida de red y recuperación de borradores. En perfiles se corrigió el solapamiento del nombre con la portada y se aislaron los estilos móviles de las acciones del escritorio.
- La variante portátil es una demostración local. La aplicación de producción de Next.js conserva únicamente una pantalla de contingencia y recursos públicos en su caché de emergencia.
- Antes de utilizar datos reales faltan el servicio de sesiones, validación de permisos en el servidor, proveedores de correo, archivos y notificaciones. Quedan las pruebas físicas de instalación, cámara, lectores de pantalla y navegadores adicionales.

## P4 · continuación del 29 de diciembre de 2026

P4 tiene 51 vistas de demostración navegables de cobros, comprobantes, inicio y avisos; se contrastaron en móvil y escritorio y se revisó el foco con texto ampliado. El alcance frontend queda cerrado con los límites y las evidencias de [PHASE-04](fases/PHASE-04.md). Los datos son sintéticos: no se transmiten archivos ni se registran pagos, envían mensajes o sincronizan estados entre roles. La constancia descargable y los permisos dependen del servicio; I06.07 se ensayó posteriormente desde P6 hasta la revisión de un comprobante sintético, sin integración real. Al cierre de ese bloque no se había iniciado P5.

## Cómo mantener este archivo

En cada entrega indica fecha, módulo, IDs terminados por dispositivo, pruebas pasadas, comportamientos simulados, hallazgos y dependencias pendientes. Mantén los archivos numerados de `frontend` como línea base y lleva el progreso en `fases`.

