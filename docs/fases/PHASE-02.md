# P2 · Cartera, espacios e inicio

Implementar la primera tarea completa A211 → A305 → A306 → A307 → A405. Incorporar barra inferior, búsqueda, filtros, disponibilidad y agenda de acciones rápidas.

**Dependencias** — P0–P1 y contratos de propiedad, espacio y métricas.

**Reutilización posterior** — F010, F015, navegación inferior, filtros, selección de periodo y avisos.

**Criterio de salida** — Crear desde bienvenida y registro rápido con la misma validación. Verificar reintento, número repetido, bloqueo y regreso al filtro original.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U24 ChipGroup, U28 StepIndicator, U29 ProgressBar, U30 DonutChart, U35 PhotoStrip, U47 FilterPanel, U48 StatusTicket, U49 SelectableGrid |
| Negocio compartido | B12 NoticeSummary |
| Área | R02 AdminBottomNavigation, R05 AdminOccupancy, R06 AdminUnitGrid |
| Funcionalidad | F005 DashboardSummary, F006 QuickActions, F007 SearchPortfolio, F008 NotificationInbox, F009 SelectPeriod, F010 RegisterProperty, F011 BrowseProperties, F012 EditProperty, F013 ArchiveProperty, F014 BrowseUnits, F015 RegisterUnit, F016 EditUnit, F017 OccupancyHistory, F018 BlockUnit |
| Local | L01 FirstPropertyIntro |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A02 Inicio y acciones rápidas | A201–212 | B01, B05, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U13, U14, U15, U17, U19, U22, U23, U25, U32, U44, U45 |
| A03 Gestión de inmuebles | A301–314 | B01, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U12, U13, U14, U15, U16, U17, U21, U22, U23, U25, U32, U44, U45 |
| A04 Espacios y disponibilidad | A401–422 | B01, B02, B05, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U18, U21, U22, U23, U25, U26, U32, U44, U45 |

**Recorridos que podrán verificarse al terminar esta fase** (33) — A01.01, A01.02, A01.03, A01.06, A01.07, A02.07, A02.08, A02.10, A02.11, A02.14, A02.15, A02.16, A03.01, A03.02, A03.04, A03.05, A03.06, A03.07, A03.09, A03.10, A04.01, A04.02, A04.04, A04.05, A04.06, A04.07, A04.08, A04.10, A04.11, A13.01, A13.05, A13.09, A13.17.

## Cierre del alcance frontend · 29 de diciembre de 2026

P2 queda implementada como demostración local con los componentes compartidos existentes. La verificación final aprobó 17 pruebas unitarias y los 26 casos E2E de P2/P3, incluidos inicio, alta de inmueble y espacio, validación, recuperación, número repetido, búsqueda, filtros y navegación. Los builds de Next.js, Storybook y las demos también pasaron. No se repitieron capturas ni comparaciones visuales; se conserva el registro de evidencia previa por vista. Persistencia remota, permisos y bloqueo dependiente de alquileres quedan fuera de este alcance. A311 continúa como variante sintética de Storybook.

## Trabajo sobre el repositorio

A302 muestra el resumen de inmuebles y espacios libres a partir de los datos locales existentes. A302/A303 tienen historias directas y se contrastaron inicialmente en móvil y escritorio. Después, el directorio de escritorio se recompuso con tarjetas y cuadrícula de disponibilidad y se capturó en ambos tamaños; el recorrido de registro de espacio pasó en ambos. A303 incorporó el interruptor de archivados y se probó su filtro y acceso a restauración en ambos tamaños. `npm run check` pasó, y las cuatro historias de cartera actualizadas abrieron en ambos temas con el filtro comprobado. Falta revisar el ajuste fino. La última verificación general pasó 46 pruebas antes de estos ajustes.

La siguiente verificación general terminó con 44 pruebas aprobadas y dos fallidas porque la prueba de registro contaba también elementos de la presentación oculta. Se ajustó el selector para contar el botón visible y las dos pruebas afectadas pasaron por separado.

La verificación completa se repitió tras corregir los selectores: `npm run verify` pasó 46 pruebas y `npm run format:check` pasó.

Después se ajustó la posición del aviso «Filtro activo: completos» en la cuadrícula de escritorio. El filtro y su disposición se comprobaron en móvil y escritorio; el ajuste es posterior a la última suite completa.

Se agregó una variante de fichas al selector compartido y su historia interactiva. En ambos temas se comprobó la selección y la ausencia de desborde a 320 px con texto al 200 %. Esta variante se incorporó para las vistas de inquilinos de P3 después de la última suite completa.

A211, A212, A312 y A405 se compararon en móvil y escritorio. A212 incorpora una acción para mostrar montos, comprobada en ambos tamaños. A405 reutiliza el estilo de selector y los iconos del registro para inmueble, tipo y piso; el recorrido de alta y recuperación pasó en ambos tamaños. Se añadió una historia de bienvenida y las historias de las cuatro vistas abrieron en ambos temas. A312 aclara que la demostración no comprueba alquileres reales. Estos ajustes son posteriores a la última verificación completa.

Las historias de A211/A212 se comprobaron además en ambos temas a 320 px con texto al 200 %, movimiento reducido y activación por teclado. Los datos de cobranza reales siguen pendientes del servicio.

Las historias de A311/A312 ahora permiten cerrar, reabrir y recorrer sus acciones de ejemplo. Se comprobaron en ambos temas a 320 px con texto ampliado, movimiento reducido, Escape y retorno del foco. El archivo y la restauración locales pasaron en móvil y escritorio; el bloqueo real depende del servicio y A311 solo está disponible en Storybook.

A202/A203 se volvieron a capturar y contrastar en móvil y escritorio. Se añadieron historias directas para ambos menús y se comprobaron en ambos temas a 320 px con texto al 200 %, movimiento reducido, Escape y retorno del foco. Los destinos de fases posteriores siguen pendientes.

A204/A205 se contrastaron nuevamente en móvil y escritorio. La búsqueda usa la variante de fichas compartida; las historias con resultados y sin resultados abrieron en ambos temas y se probaron con texto ampliado, movimiento reducido y recuperación por teclado. Las pruebas de búsqueda y aislamiento entre sesiones pasaron; la consulta real requiere servicio.

A206/A207 se capturaron y contrastaron nuevamente en ambos tamaños. Las historias de avisos y estado vacío se comprobaron en ambos temas a 320 px con texto al 200 %, movimiento reducido y recuperación por teclado. Los avisos y destinos reales requieren sus servicios y fases.

A209/A210 se contrastaron nuevamente en ambos tamaños. El resumen de cobros usa el color compartido para confirmados y la ocupación incluye tres barras estáticas identificadas como ejemplos, sin calcular alquileres reales. Las historias pasaron en ambos temas con texto ampliado y foco por teclado; el acceso al mapa se comprobó en móvil y escritorio. Los indicadores reales requieren servicio.

A208 se contrastó en ambos tamaños después de incorporar el selector con iconos compartidos. Su historia interactiva pasó en ambos temas con texto ampliado, movimiento reducido, Escape, aplicación y retorno del foco. La selección de periodo pasó también en el recorrido de sesión; las métricas reales requieren servicio.

A301/A302 muestran las portadas locales cuando existen y mantienen un estado neutro cuando no hay foto; se comprobó un PNG sintético en móvil y escritorio y se añadió una historia con portada, probada en ambos temas con texto ampliado y foco. A303 reutiliza el selector con iconos, incluye archivados y se contrastó en ambos tamaños; su historia pasó en ambos temas con texto ampliado, selección, Escape y retorno del foco. Las consultas reales requieren servicio. El encabezado móvil del directorio aún difiere de las referencias.

A304 muestra el nombre del inmueble, la portada elegida con su contexto y una cuadrícula de espacios, reutilizando la presentación compartida. Se comprobó con y sin foto en ambos tamaños, la navegación entre dos espacios y la historia con portada en ambos temas y texto ampliado. Los estados reales de ocupación y destinos posteriores requieren integración.

Se contrastaron capturas de A202 y A203 a 426 y 1400 px con sus referencias y se corrigieron iconos de anuncios, gasto y cierre de sesión con el registro compartido. `npm run check` y los recorridos Chromium de apertura y recuperación de los menús pasaron. A203 no presenta desborde horizontal a 320, 600, 960 y 1280 px; faltan los demás controles y las variantes compartidas en ambos temas antes de cerrar las vistas. El portal privado utiliza el tema claro según el plan.

La búsqueda A204/A205 consulta ahora también las personas sintéticas de la sesión y abre su ficha o historial de ejemplo. Al buscar un número de la muestra también ofrece el contrato de ejemplo sin archivo. Chromium comprobó en móvil y escritorio el filtro de personas, la apertura, el regreso con texto conservado y el acceso al contrato; en escritorio también se comprobó la limpieza al iniciar otra sesión. La historia de búsqueda actualizada se abrió en ambos temas sin errores. Falta revisar las referencias completas; la búsqueda real requiere servicio.

A204/A205 se contrastaron inicialmente a 426 y 1400 px. El estado sin resultados ahora usa `Feedback`, el icono de búsqueda y una acción inferior para limpiar; se añadió su historia. Chromium comprobó la limpieza y la recuperación en móvil, y el recorrido de espacios y búsquedas en ambos tamaños. La historia del estado vacío y su recuperación se abrieron sin errores en ambos temas. Faltan revisar los tamaños intermedios.

A206/A207 se contrastaron inicialmente en móvil y escritorio. Se muestran cuatro avisos sintéticos y la vista sin pendientes usa `Feedback` y permite regresar a todos los avisos. Chromium comprobó marcar como leídos y recuperar la lista en ambos tamaños; las dos historias se abrieron sin errores en ambos temas. Los avisos reales y sus destinos posteriores siguen pendientes del servicio y de sus fases.

A208 se contrastó inicialmente en móvil y escritorio y se añadió el resumen anual con `Metric`; también se agregó una historia del selector. La prueba de apertura y regreso del diálogo pasó en Chromium y la historia se abrió sin errores en ambos temas.

A209/A210 incluyen composiciones con barra de progreso y gráfico circular de ejemplo, identificadas explícitamente como datos visuales sintéticos. Se añadieron ambas piezas compartidas con historias de valor y vacío; no calculan cobros ni ocupación real. Las capturas iniciales se contrastaron en móvil y escritorio; `npm run check` y la prueba de disponibilidad de la sesión pasaron. Las historias de los gráficos y del resumen se abrieron sin errores en ambos temas; faltan los estados restantes de la revisión visual.

A201 incorpora las filas visuales de «Para hoy» con datos de ejemplo y destinos de fases posteriores; conserva el listado de inmuebles de la sesión. Las capturas posteriores se revisaron en móvil y escritorio y se retiró la superposición de acciones sobre el contenido. El ajuste pasó `npm run check` y `npm run format:check` antes del último cambio de presentación.

A305–A307 y A405 se contrastaron inicialmente con las capturas disponibles. A306 sitúa las acciones inferiores y A307 reutiliza `Feedback` para centrar la confirmación y la dirección. Se repitieron las capturas del alta y las pruebas de validación y recuperación en móvil y escritorio; faltan revisar las variantes restantes de estos pasos.

A408/A409 incorporan iconos compartidos para características e importes. A410 usa `Feedback`, `ListRow` y `Badge` para la confirmación, con acciones inferiores; se revisaron capturas en móvil y escritorio sin foto de ejemplo ficticia. El registro completo y la restauración pasaron en ambos tamaños tras corregir un selector de prueba desactualizado.

A404/A417/A418 incorporan el importe y estado con `Text` y `Badge`, una salida visual hacia anuncios y la acción «Crear alquiler» hacia el formulario existente. Se agregaron historias por tipo de espacio y se abrieron sin errores en ambos temas. Las pruebas de registro, edición, bloqueo y regreso pasaron en móvil y escritorio. Una captura de A417 y la navegación hacia A503 se comprobaron en ambos tamaños; faltan capturas de las demás variantes.

A311/A312 tienen historias para archivo bloqueado y disponible, abiertas sin errores en ambos temas. A311 incorpora la fila «Revisar alquileres» de la referencia. El bloqueo por alquileres reales sigue pendiente del servicio; el estado bloqueado se puede revisar en Storybook con datos de ejemplo.

A301 y A304 se contrastaron inicialmente en ambos formatos. El directorio coloca sus acciones al pie y la ficha incorpora los accesos visuales de alquileres, servicios, historial, inquilinos y gastos. Se añadieron historias para ambas vistas, abiertas sin errores en ambos temas; `npm run check` y las pruebas del alta y navegación de inmuebles pasaron. Los destinos conservan sus límites de demostración.

A401/A402 se contrastaron inicialmente en móvil y escritorio. El mapa utiliza una cuadrícula adaptable con colores de los tokens y la lista de libres incluye la salida visual para crear un alquiler. Las historias de mapa, libres y ocupados se abrieron en ambos temas; las pruebas de espacios pasaron antes del último ajuste de presentación de la cuadrícula. Se conserva la distinción entre disponibilidad y ocupación real.

Los pasos iniciales de registro de inmueble y espacio tienen historias propias; ambas se abrieron sin errores en claro y oscuro. Los formularios reutilizan los componentes existentes y sus adaptadores de demostración.

A309/A310 y A313/A314 se contrastaron inicialmente en móvil y escritorio. La edición incorpora los iconos compartidos y el resultado de restauración usa `Feedback`; se añadieron historias para edición, portada, archivo y restauración, abiertas en ambos temas. El recorrido de archivo y restauración pasó en ambos tamaños, al igual que `npm run check` y `npm run format:check`.

A411/A421/A422 incorporan iconos compartidos y acciones inferiores. Se añadieron historias para los tres tipos; Storybook compiló y se abrieron en ambos temas después del último ajuste. A411 agrupa dormitorios y baños en dos columnas; A421/A422 muestran superficie, alquiler y tipo de baño, preservando los valores no visibles. Las tres variantes se capturaron en móvil y escritorio y el recorrido de edición y recuperación pasó en ambos tamaños. Si el espacio tiene foto, se muestra en la edición compacta; se comprobó con un archivo sintético en ambos tamaños. Las imágenes ausentes no se sustituyen por fotos ficticias; galería y actualización del anuncio requieren integración.

A414/A415 se compararon inicialmente con sus referencias en móvil y escritorio. El diálogo incorpora iconos y el estilo de área de texto existentes; el estado de mantenimiento muestra motivo, fecha legible y etiqueta de bloqueo. Se capturaron los ajustes y se comprobó el desbloqueo local en ambos tamaños; se añadieron historias para las dos variantes y se abrieron en ambos temas. `npm run check` y `npm run format:check` pasaron. La edición de fechas y los efectos reales requieren integración.

A404/A417/A418 se contrastaron inicialmente en móvil y escritorio. Cuando existe una foto, la ficha muestra el contexto sobre la portada con `Image` y tokens; se comprobó con un archivo sintético en ambos tamaños. Sin foto se conserva el estado neutro. La galería y los anuncios requieren integración.

A416 se contrastó inicialmente en móvil y escritorio y se corrigieron los iconos de «Todos» y «Habitación» con el registro compartido. El filtro se aplicó en ambos tamaños y pasó `npm run check`; su historia directa abrió en ambos temas.

A406 se contrastó inicialmente en móvil y escritorio. Se corrigió el icono de habitación y se añadió una historia directa del selector, abierta en ambos temas.

A407 se contrastó inicialmente en móvil y escritorio. El campo de número usa el icono compartido y señala el duplicado; el aviso reutiliza `Notice` de error. Se comprobaron la corrección y conservación del número en ambos tamaños. La comprobación real de duplicados queda para el servicio.

A409 se contrastó inicialmente en ambos formatos. Al seleccionar fotos muestra miniaturas con `Image` y conserva los nombres y la opción de quitar; los archivos siguen solo en memoria. Se comprobó la selección con un PNG sintético en ambos tamaños. Se añadieron historias para A408/A409, abiertas en ambos temas.

La revisión conjunta abrió las 79 historias de funcionalidades en ambos temas, incluidas las variantes de P2: 158 aperturas sin errores de ejecución. Esta comprobación no sustituye la comparación visual de cada vista y estado.

**Avance visual adicional** · Se actualizó el resumen de cartera y se incorporaron las vistas A412/A413 desde la ficha de un espacio y desde la administración del inmueble, con una estancia sintética identificada como demostración. `npm run check` y ambos accesos al historial en Chromium pasaron. Quedan pendientes la comparación visual de ambas resoluciones y la integración de alquileres y permisos con el servicio.

A412/A413 se contrastaron inicialmente en móvil y escritorio. A413 sitúa la acción de regreso al pie y el contexto lateral identifica los espacios en lugar del registro; las capturas posteriores se revisaron en ambos tamaños y `npm run check` pasó. El historial real y sus documentos requieren integración.

Se añadieron A403 y A420 como vistas de ejemplo accesibles desde A419. Las pruebas Chromium a 426 y 1400 px cubrieron la entrada, un dato inválido y la recuperación; otra prueba confirmó el regreso a la cartera con selecciones obsoletas. Se compararon capturas iniciales con las referencias en ambos tamaños: las imágenes de espacios sin foto quedan neutras y se requiere repetir la revisión sin la animación inicial. La ocupación, los datos del contrato y sus acciones dependen de las fases posteriores.

A403/A420 se volvieron a capturar en móvil y escritorio sin animación. Sus acciones se alinearon al pie cuando hay espacio disponible; el contenido sigue desplazable. `npm run check` y `npm run format:check` pasaron. El estado de ocupación y los contratos reales siguen pendientes del servicio.

A419 se contrastó inicialmente en móvil y escritorio. El panel lateral de A401/A402/A419 muestra ahora los espacios de la cartera en lugar del registro; se comprobó la navegación hasta A403/A420 en ambos tamaños y desde el panel lateral a la ficha en escritorio. La ocupación mostrada se identifica como ejemplo hasta integrar alquileres.

A202 y A203 incluyen las opciones de sus referencias mediante `ListRow`, `Overlay` y una cuadrícula adaptable; los destinos de fases posteriores siguen indicados como pendientes. La apertura y recuperación de A203 pasaron en Chromium. A410 incorpora la acción para preparar un anuncio y A312 lleva a A313 al archivar. La comprobación `npm run check` pasó; queda pendiente la comparación visual completa de estos menús y las conexiones de fases posteriores.

A203 se comparó inicialmente en 426 y 1400 px con movimiento reducido; se ajustaron la cuadrícula y los iconos usando variables existentes. A202 usa `Avatar` y componentes compartidos, y una prueba Chromium comprobó la apertura y sus accesos. Queda pendiente volver a comprobar el ajuste final de A203 y revisar A202 visualmente en ambos formatos; la captura automática de A202 no se completó por esperas de inicio de sesión.

Se conectaron las salidas de A419 y A311 al directorio de alquileres de ejemplo y la edición A420 a la ficha de ejemplo. Chromium comprobó desde A419 la entrada a A501 y el regreso a A419 a 426 y 1400 px; las otras dos conexiones aún necesitan una prueba específica. Los alquileres reales y sus permisos siguen dependiendo del servicio.

**Avance parcial** · El ingreso normal abre A211; tras registrar un inmueble, Inicio muestra A201 con datos de demostración. A203 y A301 abren F010 (A305–A307); F015 incluye A405, A408–A410, números únicos, importe en céntimos y reintento. A301–A303 ofrecen búsqueda y filtros, y A304 muestra los espacios del inmueble. Los adaptadores conservan datos solo en memoria. Las pruebas en Chrome cubren validación, duplicado, reintento de red, doble pulsación, historial, filtros y salida de sesión a 426 y 1400 px. Se revisaron capturas iniciales y se corrigió el panel de contexto, pero faltan comparaciones visuales completas; ninguna vista se declara cerrada. Pendientes: A406/A407 como diálogos de referencia, cancelación con protección del borrador, búsqueda y filtros completos, resto de inmuebles y espacios, historias y enlaces de fases posteriores.

**Avance adicional, 28 de diciembre de 2026** ? A308?A314 permiten editar, cambiar la portada, archivar y restaurar en el adaptador de demostraci?n. A404/A414/A415 consultan y bloquean espacios por mantenimiento; A202 abre gesti?n con destinos disponibles. A406 selecciona el tipo y A407 permite corregir un duplicado o confirmar el descarte para abrir la ficha existente. A204/A205 buscan inmuebles y espacios de la sesi?n, con texto y filtro aislados al cerrar sesi?n. A206/A207 muestran avisos sintéticos, admiten marcar como leídos con reintento y permiten configurar avisos; el servicio y los destinos reales siguen pendientes. El selector de periodo ofrece los ?ltimos doce meses de demostraci?n y conserva su selecci?n durante la verificaci?n de seguridad; las m?tricas a?n no est?n integradas. A401/A402/A416 muestran y filtran los espacios registrados; A411/A421/A422 editan precio y caracter?sticas sin cambiar la identidad; A417/A418 muestran la variante seg?n el tipo. El tipo de ba?o se registra expl?citamente o queda sin especificar. La ficha usa la foto aportada al espacio y el panel de escritorio muestra el inmueble y sus espacios reales de la sesi?n. La disponibilidad no se presenta como ocupaci?n: la conexi?n con alquileres de P3 y la comprobaci?n de permisos en servidor siguen pendientes. Las fotos se validan en memoria; no se persisten. La b?squeda de personas requiere P3; la protecci?n general de borradores, la actualizaci?n de anuncios y las reglas de renta vigente siguen pendientes. Se a?adieron pruebas de navegaci?n e historial y una revisi?n independiente de sus correcciones. Ninguna vista se declara cerrada sin su comparaci?n visual completa en ambos formatos.

Lee [el plan maestro](../../IMPLEMENTACION.md), [el estado](../IMPLEMENTATION_STATUS.md) y [P2.json](P2.json). Usa los pares de esta fase y confirma las salidas a otros módulos con [los recorridos](recorridos.json).

## Control por vista

Cada fila representa ambos formatos. «Parcial» indica una representación de demostración disponible, todavía sin completar toda la revisión visual y funcional; A311 se presenta por ahora en Storybook. Marcar completada solo tras comprobar ambos formatos y sus estados.

| Vista | Estado visual | Operación | Ruta anfitriona prevista | Ejecución |
| --- | --- | --- | --- | --- |
| [A201](../../REFERENCIAS.html#A201) | Resumen · Inicio | F005 | `/admin/inicio` | Comparación inicial; integración pendiente |
| [A202](../../REFERENCIAS.html#A202) | Mi gestión · Menu | F006 | `/admin/inicio` | Visual revisada; destinos posteriores pendientes |
| [A203](../../REFERENCIAS.html#A203) | ¿Qué deseas registrar? · Crear | F006 | `/admin/inicio` | Visual revisada; destinos posteriores pendientes |
| [A204](../../REFERENCIAS.html#A204) | Buscar · Buscar | F007 | `/admin/inicio` | Visual de demostración revisada; servicio pendiente |
| [A205](../../REFERENCIAS.html#A205) | Buscar · Sin resultados | F007 | `/admin/inicio` | Visual de demostración revisada; servicio pendiente |
| [A206](../../REFERENCIAS.html#A206) | Notificaciones · Avisos | F008 | `/admin/avisos` | Visual de demostración revisada; servicio pendiente |
| [A207](../../REFERENCIAS.html#A207) | Notificaciones · Avisos leidos | F008 | `/admin/avisos` | Visual de demostración revisada; servicio pendiente |
| [A208](../../REFERENCIAS.html#A208) | Cambiar periodo · Periodo | F009 | `/admin/inicio` | Visual de demostración revisada; métricas pendientes |
| [A209](../../REFERENCIAS.html#A209) | Resumen · Cobranza | F005 | `/admin/inicio` | Visual de demostración revisada; métricas pendientes |
| [A210](../../REFERENCIAS.html#A210) | Resumen · Ocupacion | F005 | `/admin/inicio` | Visual de demostración revisada; métricas pendientes |
| [A211](../../REFERENCIAS.html#A211) | Hola, Diego · Primer inmueble | F005 | `/admin/inicio` | Visual de demostración revisada; servicio pendiente |
| [A212](../../REFERENCIAS.html#A212) | Resumen · Privacidad | F005 | `/admin/inicio` | Visual de demostración revisada; métricas pendientes |
| [A301](../../REFERENCIAS.html#A301) | Inmuebles · Inmuebles | F011 | `/admin/inmuebles` | Comparación inicial; integración pendiente |
| [A302](../../REFERENCIAS.html#A302) | Inmuebles · Vacantes | F011 | `/admin/inmuebles` | Comparación inicial; integración pendiente |
| [A303](../../REFERENCIAS.html#A303) | Filtrar inmuebles · Filtros | F011 | `/admin/inmuebles` | Visual de demostración revisada; servicio pendiente |
| [A304](../../REFERENCIAS.html#A304) | Los Olivos · Ficha | F011 | `/admin/inmuebles/:id` | Visual de demostración revisada; integración pendiente |
| [A305](../../REFERENCIAS.html#A305) | Nuevo inmueble · Crear | F010 | `/admin/inmuebles/nuevo` | Comparación inicial; integración pendiente |
| [A306](../../REFERENCIAS.html#A306) | Foto del inmueble · Portada | F010 | `/admin/inmuebles/nuevo` | Comparación inicial; integración pendiente |
| [A307](../../REFERENCIAS.html#A307) | Inmueble registrado · Creado | F010 | `/admin/inmuebles/nuevo` | Comparación inicial; integración pendiente |
| [A308](../../REFERENCIAS.html#A308) | Administrar inmueble · Administrar | F012 | `/admin/inmuebles/:id` | Comparación inicial; integración pendiente |
| [A309](../../REFERENCIAS.html#A309) | Editar inmueble · Editar | F012 | `/admin/inmuebles/:id` | Comparación inicial; integración pendiente |
| [A310](../../REFERENCIAS.html#A310) | Cambiar portada · Foto | F012 | `/admin/inmuebles/:id` | Comparación inicial; integración pendiente |
| [A311](../../REFERENCIAS.html#A311) | Archivar Los Olivos · Bloqueo | F013 | `/admin/inmuebles/:id` | Variante en Storybook; servicio pendiente |
| [A312](../../REFERENCIAS.html#A312) | Archivar Casa Prado · Archivar | F013 | `/admin/inmuebles/:id` | Visual de demostración revisada; servicio pendiente |
| [A313](../../REFERENCIAS.html#A313) | Archivados · Archivados | F013 | `/admin/inmuebles` | Comparación inicial; integración pendiente |
| [A314](../../REFERENCIAS.html#A314) | Mis inmuebles · Restaurado | F013 | `/admin/inmuebles` | Comparación inicial; integración pendiente |
| [A401](../../REFERENCIAS.html#A401) | Disponibilidad · Mapa | F014 | `/admin/espacios` | Comparación inicial; integración pendiente |
| [A402](../../REFERENCIAS.html#A402) | Espacios libres · Disponibles | F014 | `/admin/espacios` | Comparación inicial; integración pendiente |
| [A403](../../REFERENCIAS.html#A403) | Dpto. 302 · Ocupado | F014 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A404](../../REFERENCIAS.html#A404) | Dpto. 301 · Disponible | F014 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A405](../../REFERENCIAS.html#A405) | Nuevo espacio · Crear | F015 | `/admin/espacios/nuevo` | Visual de demostración revisada; servicio pendiente |
| [A406](../../REFERENCIAS.html#A406) | Tipo de espacio · Tipos | F015 | `/admin/espacios/nuevo` | Comparación inicial; integración pendiente |
| [A407](../../REFERENCIAS.html#A407) | Número repetido · Duplicado | F015 | `/admin/espacios/nuevo` | Comparación inicial; integración pendiente |
| [A408](../../REFERENCIAS.html#A408) | Características · Caracteristicas | F015 | `/admin/espacios/nuevo` | Comparación inicial; integración pendiente |
| [A409](../../REFERENCIAS.html#A409) | Precio y fotos · Precio | F015 | `/admin/espacios/nuevo` | Comparación inicial; integración pendiente |
| [A410](../../REFERENCIAS.html#A410) | Espacio creado · Creado | F015 | `/admin/espacios/nuevo` | Comparación inicial; integración pendiente |
| [A411](../../REFERENCIAS.html#A411) | Editar espacio · Editar | F016 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A412](../../REFERENCIAS.html#A412) | Historial de ocupación · Historial | F017 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A413](../../REFERENCIAS.html#A413) | Estancia anterior · Anterior | F017 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A414](../../REFERENCIAS.html#A414) | Bloquear espacio · Bloquear | F018 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A415](../../REFERENCIAS.html#A415) | En mantenimiento · Reactivar | F018 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A416](../../REFERENCIAS.html#A416) | Filtrar espacios · Filtro | F014 | `/admin/espacios` | Comparación inicial; integración pendiente |
| [A417](../../REFERENCIAS.html#A417) | Habitación 303 · Habitacion | F014 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A418](../../REFERENCIAS.html#A418) | Minidepa 102 · Minidepa | F014 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A419](../../REFERENCIAS.html#A419) | Espacios ocupados · Ocupados | F014 | `/admin/espacios` | Comparación inicial; integración pendiente |
| [A420](../../REFERENCIAS.html#A420) | Editar espacio · Editar 302 | F016 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A421](../../REFERENCIAS.html#A421) | Editar habitación · Editar habitacion | F016 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |
| [A422](../../REFERENCIAS.html#A422) | Editar minidepa · Editar mini | F016 | `/admin/espacios/:id` | Comparación inicial; integración pendiente |

## Referencias locales

[Índice de P2](P2.json) · [Galería](../../REFERENCIAS.html) · [Plan maestro](../../IMPLEMENTACION.md)

[Mapa de A02](../referencias/A02/A-02-00.png) · [Mapa de A03](../referencias/A03/A-03-00.png) · [Mapa de A04](../referencias/A04/A-04-00.png)

## Validación de recorridos

El estado de cada recorrido corresponde a los dos formatos. Anota la prueba y el resultado en la última columna. Registra cualquier paso que siga sin conectar.

| ID | Resultado esperado | Ruta del recorrido | Móvil | Escritorio | Evidencia |
| --- | --- | --- | --- | --- | --- |
| A01.01 | Ingreso habitual | A101 Ingresar → A201 Resumen | Parcial | Parcial | p23-remaining.spec.ts: equipo recordado ingresa sin desafío tras vencimiento y llega a A211; A201 requiere cartera persistente |
| A01.02 | Nuevo dispositivo | A101 Ingresar → A102 Verificar código → A201 Resumen | Parcial | Parcial | p23-remaining.spec.ts: ingreso con desafío simulado llega a A211; falta A201 con cartera persistente y autenticación real |
| A01.03 | Primer inmueble | A101 Ingresar → A102 Verificar código → A211 Bienvenida → A305 Crear inmueble | Pasó demo | Pasó demo | p2.spec.ts:251-269: ingreso, desafío y bienvenida hasta crear inmueble |
| A01.06 | Sesión vencida | A107 Volver a entrar → A101 Ingresar → A201 Resumen | Parcial | Parcial | p23-remaining.spec.ts: vencimiento simulado, A101 y nuevo ingreso a A211; el adaptador reinicia la cartera y no acredita A201 |
| A01.07 | Sin conexión | A305 Crear inmueble → A108 Reintentar → A305 Retomar datos → A306 Continuar | Parcial | Parcial | p2.spec.ts:251-322 simula fallo y recuperación en guardado de A306; A305 no hace una operación de red |
| A02.07 | Cuenta y seguridad | A202 Mi gestión → A1301 Ajustes → A1306 Seguridad | Pasó demo | Pasó demo | p23-audit.spec.ts:16: gestión, ajustes y seguridad |
| A02.08 | Registro rápido | A201 Botón + → A203 Elegir registro → A305 Crear inmueble | Pasó demo | Pasó demo | p23-audit.spec.ts:16: registro rápido desde A201 hasta A305 |
| A02.10 | Sin coincidencias | A204 Búsqueda → A205 Sin resultados → A204 Probar de nuevo | Pasó demo | Pasó demo | p2.spec.ts:811-829: busqueda sin coincidencias y nueva consulta |
| A02.11 | Revisar avisos | A201 Campana → A206 Avisos → A207 Marcar leídos | Pasó demo | Pasó demo | p2.spec.ts:795-810: avisos y marcar leídos; red simulada solo movil |
| A02.14 | Ocupación | A201 Resumen → A210 Ocupación → A401 Mapa | Pasó demo | Pasó demo | p2.spec.ts:752-765: resumen, ocupacion y mapa |
| A02.15 | Ocultar importes | A201 Ícono del ojo → A212 Montos ocultos → A201 Mostrar | Pasó demo | Pasó demo | p23-audit.spec.ts:16: oculta y muestra montos en resumen |
| A02.16 | Primer uso | A211 Bienvenida → A305 Datos → A306 Portada → A307 Inmueble listo | Pasó demo | Pasó demo | p2.spec.ts:251-322: bienvenida, datos, portada y registro |
| A03.01 | Con vacantes | A301 Inmuebles → A302 Con vacantes → A402 Espacios libres | Pasó demo | Pasó demo | p23-audit.spec.ts:120: A301-A302-A401-A402 con inmueble y departamento sintéticos |
| A03.02 | Filtrar por distrito | A301 Inmuebles → A303 Filtrar → A302 Resultados | Pasó demo | Pasó demo | p2.spec.ts:841-860: distrito y vacantes, resultado disponible |
| A03.04 | Registrar inmueble | A203 Registrar → A305 Datos → A306 Portada → A307 Guardar → A405 Crear espacio | Pasó demo | Pasó demo | p23-audit.spec.ts:16: registro rápido desde A201 hasta A405 |
| A03.05 | Editar inmueble | A304 Ficha → A308 Administrar → A309 Editar → A304 Guardar | Pasó demo | Pasó demo | p2.spec.ts:906-919: ficha, administración, edición y guardado |
| A03.06 | Cambiar la foto | A304 Ficha → A308 Administrar → A310 Portada → A304 Guardar | Pasó demo | Pasó demo | p2.spec.ts:920-943: portada invalida, correccion y guardado |
| A03.07 | Historial y ocupación | A304 Ficha → A308 Administrar → A412 Historial → A413 Estancia previa | Pasó demo | Pasó demo | p23-audit.spec.ts:120: A304-A308-A412-A413; datos sintéticos |
| A03.09 | Archivar sin contratos | A308 Administrar → A312 Archivar → A313 Archivados | Pasó demo | Pasó demo | p2.spec.ts:947-958: archivo de inmueble sin contratos |
| A03.10 | Recuperar inmueble | A303 Ver archivados → A313 Restaurar → A314 Confirmación → A301 Inmuebles | Pasó demo | Pasó demo | p23-audit.spec.ts:265: filtro de archivados, selección y restauración local |
| A04.01 | Explorar vacantes | A301 Inmuebles → A401 Mapa → A402 Libres → A416 Filtrar | Pasó demo | Pasó demo | p23-audit.spec.ts:120: A301-A302-A401-A402-A416 con departamento sintético |
| A04.02 | Departamento ocupado | A401 Mapa → A419 Ocupados → A403 Dpto. 302 → A420 Editar | Pasó demo | Pasó demo | p2.spec.ts:528-560: mapa, ocupados, detalle y edición de ejemplo |
| A04.04 | Departamento libre | A402 Libres → A404 Dpto. 301 → A411 Editar → A404 Guardar | Pasó demo | Pasó demo | p23-audit.spec.ts:120: A402-A404-A411-A404 con departamento 302 de ejemplo |
| A04.05 | Habitación | A402 Libres → A417 Habitación 303 → A421 Editar → A417 Guardar | Pasó demo | Pasó demo | p23-audit.spec.ts:265: A402-A417-A421-A417, habitación 303 |
| A04.06 | Minidepartamento | A402 Libres → A418 Minidepa 102 → A422 Editar → A418 Guardar | Pasó demo | Pasó demo | p2.spec.ts:566-603: filtro, minidepartamento, edición y guardado |
| A04.07 | Crear espacio | A203 Registrar → A405 Ubicación → A406 Tipo → A408 Características → A409 Precio y fotos | Pasó demo | Pasó demo | p23-audit.spec.ts:265: A203-A405-A406-A408-A409, registro de habitación |
| A04.08 | Número repetido | A405 Número → A407 Corregir → A405 Reintentar | Pasó demo | Pasó demo | p2.spec.ts:625-665: número repetido, corrección y reintento |
| A04.10 | Consultar historial | A403 Ocupado → A412 Historial → A413 Estancia anterior | Pasó demo | Pasó demo | p23-audit.spec.ts:120: A403-A412-A413; datos sintéticos |
| A04.11 | Mantenimiento | A404 Disponible → A414 Bloquear → A415 Liberar → A404 Disponible | Pasó demo | Pasó demo | p23-audit.spec.ts:120: A404-A414-A415-A404; datos sintéticos |
| A13.01 | Editar perfil | A202 Mi gestión → A1301 Ajustes → A1302 Perfil → A1321 Foto → A1302 Guardar | Pasó demo | Pasó demo | p23-audit.spec.ts:16: gestión, perfil, foto y guardado local |
| A13.05 | Configurar avisos | A206 Notificaciones → A1305 Preferencias → A1301 Ajustes | Pasó demo | Pasó demo | p23-audit.spec.ts:16: avisos, preferencias y guardado local |
| A13.09 | Ocultar saldos | A1306 Seguridad → A212 Montos ocultos → A201 Mostrar | Pasó demo | Pasó demo | p23-remaining.spec.ts: preferencia de próximo inicio y acción explícita para ocultar el resumen actual; luego muestra montos |
| A13.17 | Salir de la cuenta | A202 Mi gestión → A1313 Cerrar sesión → A101 Ingresar | Pasó demo | Pasó demo | p23-audit.spec.ts:16: cierre de sesión local desde gestión |
