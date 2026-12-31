# P3 · Personas, estancia y contrato

Registrar persona, crear alquiler, emitir acceso, renovar, cerrar, liquidar garantía y reasignar. Conectar la lectura del contrato del inquilino.

**Dependencias** — P1–P2, identidad de cuenta, vigencia y documentos autorizados.

**Reutilización posterior** — Contrato, vínculo de estancia, visor de documentos y resumen de cobro.

**Criterio de salida** — Impedir cruces de fechas. Tras A518, comprobar I905 y abrir otra estancia sin recuperar documentos previos.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U27 DocumentPreview, U33 FormulaSummary |
| Negocio compartido | B06 ChargeSummary |
| Funcionalidad | F019 BrowseLeases, F020 RegisterLease, F021 ViewContract, F022 AttachAddendum, F023 RenewLease, F024 CloseLease, F025 EditLease, F026 ReassignUnit, F027 BrowseResidents, F028 RegisterTenant, F029 InspectAccess, F030 RenewAccess, F031 SuspendAccess, F032 RevokeTenantSessions, F081 TenantBalance |
| Local | L02 DepositSettlement, L03 HandoverChecklist |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A05 Alquileres y contratos | A501–525 | B01, B02, B05, B14, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U19, U21, U22, U23, U25, U26, U28, U32, U44, U45, U48 |
| A06 Inquilinos y credenciales | A601–618 | B02, B05, B10, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U19, U22, U23, U24, U25, U44, U45, U48 |
| I03 Alquiler y contrato | I301–305 | B01, B02, B05, B14, F082, R07, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U11, U12, U13, U26, U32, U44, U45 |

**Recorridos que podrán verificarse al terminar esta fase** (32) — A02.02, A02.09, A03.03, A03.08, A04.03, A04.13, A05.01, A05.02, A05.03, A05.04, A05.05, A05.06, A05.07, A05.08, A05.09, A05.10, A05.11, A06.01, A06.02, A06.03, A06.05, A06.06, A06.07, A06.08, A06.09, A06.10, A06.11, A06.12, A13.11, I03.07, I08.08, I09.04.

## Cierre del alcance frontend · 29 de diciembre de 2026

P3 queda implementada como demostración local con los componentes compartidos existentes. Los 26 casos E2E de P2/P3 pasaron en ambos tamaños definidos por la suite. Cubren renovación de ejemplo, historial, accesos, vistas del inquilino y directorios de alquileres/personas, además de teclado, Escape y texto ampliado. Las pruebas de cruces de fechas y la separación de documentos se mantienen como validaciones visuales/demostrativas sin crear alquileres, cuentas, accesos ni archivos. No se repitieron capturas ni comparaciones visuales; se conserva el registro de evidencia previa por vista. Persistencia, permisos, descarga de documentos y efectos remotos quedan fuera de este alcance.

## Trabajo sobre el repositorio

A617 se contrastó con sus referencias y se capturó después del ajuste en móvil y escritorio. Se añadieron el aviso de estancias de ejemplo, la acción «Consultar historial» con componentes compartidos y una historia directa. Las dos entradas al historial pasaron en ambos tamaños y la historia abrió en ambos temas. El aislamiento real de acceso requiere servicio.

Se ajustaron los títulos de A501 en escritorio y A617 a sus referencias; `npm run check` pasó después del cambio.

Una ejecución general posterior a estos ajustes aprobó las pruebas de P3, pero terminó con dos fallos de selectores en P2. Los dos casos de P2 pasaron después de corregirlos por separado.

La suite completa se repitió tras corregir los selectores de P2: `npm run verify` pasó 46 pruebas y compiló Storybook.

Después se sustituyó el icono del aviso de A617 por el alias `shieldCheck` del registro compartido. Es un ajuste visual posterior a la última suite completa.

A601/A604/A617 usan ahora la variante de fichas del selector compartido, con la opción activa en primer lugar como en las referencias. Cuatro pruebas de directorios e historial pasaron en móvil y escritorio; la historia de la variante pasó en ambos temas y con texto ampliado. A617 se capturó de nuevo en ambos tamaños. Este bloque es posterior a la última verificación completa.

A604 incorpora una tarjeta de persona sin acceso y un aviso informativo con `Surface`, `ListRow`, `Badge` y `Notice`. Se compararon las capturas posteriores en ambos tamaños; la historia directa abrió en los dos temas y el recorrido de alta, asignación de ejemplo y edición pasó en ambos tamaños. Los accesos y alquileres reales requieren servicio.

A601 se capturó nuevamente en móvil y escritorio con el título de directorio y las fichas actualizadas. Sus historias y las de A604/A617 abrieron en ambos temas; el recorrido de búsqueda, regreso y edición pasó en ambos tamaños. Los datos reales requieren servicio.

Después de los últimos ajustes se abrieron las 83 historias de funcionalidades en claro y oscuro: 166 aperturas sin errores de ejecución. Esta comprobación no sustituye la comparación visual ni la integración real.

I302/I303 se compararon en móvil y escritorio. La vista sin archivo conserva la descarga deshabilitada; el resultado de ejemplo agrupa `Feedback`, `Surface` y `ListRow` y aclara que no se descargó ningún archivo. Ambos recorridos pasaron en los dos tamaños y sus historias abrieron en los dos temas. Los estados con un archivo real y la descarga autorizada siguen pendientes del servicio.

Tras los últimos ajustes de renovación, accesos y reasignación, `npm run verify` pasó 46 pruebas y las 81 historias de funcionalidades abrieron en ambos temas, 162 aperturas en total. Esto verifica ejecución y recorridos automatizados; no cierra por sí solo la revisión visual pendiente ni implementa los efectos de backend. La suite emitió un mensaje de recurso 404 sin identificar que no causó fallos.

La repetición posterior identificó el 404 como una solicitud automática de favicon de Storybook. Se configuró el icono existente y se comprobó la vista previa en desarrollo sin errores, después de la última verificación completa.

A601 busca por nombre o documento y conserva el filtro al volver de la ficha; A604 enlaza con la preparación de un alquiler de ejemplo y A602 presenta las acciones de solicitudes y mensajes hacia P6. Chromium comprobó ambos regresos a 426 y 1400 px. El formulario y los datos siguen en memoria y no crean una estancia. Se contrastaron capturas iniciales de A601, A602 y A604 con sus referencias; faltan temas y estados. La verificación completa anterior al ajuste aprobó 43 pruebas; tras el ajuste pasaron `npm run check` y el recorrido del directorio en ambos tamaños.

A519 se contrastó inicialmente con sus referencias en móvil y escritorio. Los campos, el interruptor y las acciones usan componentes existentes; la operación permanece identificada como demostración. Faltan los estados restantes de la revisión visual.

A521/A522 se contrastaron inicialmente con sus referencias en ambos formatos. El resultado reutiliza `Feedback` para la composición centrada y conserva la aclaración de que no se renovó ningún contrato. Las pruebas del recorrido de renovación pasaron en móvil y escritorio; no se añadió integración de backend.

A513/A514 se contrastaron inicialmente en móvil y escritorio. El resultado añade una tarjeta de aviso de ejemplo con `Surface` y `ListRow`, aclarando que no se envió ninguna notificación. El recorrido de demostración y las capturas posteriores pasaron en ambos tamaños; falta revisar la historia tras el ajuste.

A515/A516 se contrastaron inicialmente con sus referencias en móvil y escritorio. El cierre, las cantidades y el archivo son ejemplos; los pagos y la liquidación real quedan pendientes del servicio.

A517/A518 se contrastaron inicialmente con sus referencias móviles y de escritorio. A518 usa `Feedback` y agrupa el resultado y sus accesos en una composición centrada. El recorrido de cierre y las capturas posteriores pasaron en móvil y escritorio.

A523–A525 se contrastaron inicialmente con sus referencias móviles y de escritorio. A525 usa `Feedback` y agrupa el resultado con sus accesos, sin afirmar que se haya creado una estancia o enviado una invitación. Se añadieron historias directas de revisión y resultado para reasignación y de resultado para cierre; Storybook compiló y las tres abrieron en ambos temas. `npm run check` y `npm run format:check` pasaron.

A525/A618 se capturaron tras los ajustes en móvil y escritorio y el recorrido de demostración llega a la cuenta de ejemplo. Se organizaron los resúmenes con `Surface` y `ListRow`; falta abrir de nuevo las historias después del último ajuste.

La historia directa de A524 se capturó además en móvil y escritorio: el diálogo y su acción principal quedan visibles en ambos tamaños. Los campos sin seleccionar son propios de esa historia aislada. También se añadió la historia directa de revisión A517 y abrió en ambos temas.

La revisión conjunta abrió las 79 historias de funcionalidades en ambos temas, incluidas las variantes de P3: 158 aperturas sin errores de ejecución. Esta comprobación no sustituye la comparación visual de cada vista y estado.

A511 se contrastó en ambos formatos con un archivo de ejemplo seleccionado. Reutiliza `Overlay`, `FileRow` y campos compartidos; el archivo no se guarda ni se envía. Las capturas muestran también la acción para cambiar el archivo seleccionado.

A512 se recompuso como ficha de alquiler por vencer siguiendo las referencias, con resumen, perfil y acción de renovación mediante componentes compartidos. Los plazos se identifican como ejemplos; no se calcula vencimiento real. Se añadió la historia, que abrió sin errores en ambos temas, y Chromium comprobó la entrada a la renovación en ambos tamaños.

A520 se contrastó inicialmente con sus referencias en móvil y escritorio. Presenta el historial sintético y su acceso, identificado como demostración; el archivo real sigue pendiente del servicio.

I301, I304 e I305 se compararon inicialmente con sus referencias y se ajustaron las acciones inferiores y el resumen mensual usando componentes existentes. I303 usa `Feedback` para el resultado de ejemplo. Chromium comprobó el acceso a contrato y resultado en ambos formatos; los importes y documentos no disponibles permanecen identificados como tales.

I302 mantiene la descarga deshabilitada cuando no existe documento y presenta las acciones al pie de la vista. La navegación en ambos tamaños y la prueba de dos pestañas y dos estancias pasaron después del ajuste.

A609, A612, A614, A615 y A618 tienen composiciones diferenciadas de ejemplo y reutilizan `Feedback`, `Badge`, `ListRow` y `Notice`. A618 ofrece la salida al historial sintético. Se añadieron historias para los resultados y la cuenta nueva; las 12 historias de accesos abrieron sin errores en ambos temas. Las pruebas de accesos y del recorrido de reasignación pasaron en móvil y escritorio. La comparación visual completa y los efectos reales siguen pendientes.

A609/A612/A614/A615 se contrastaron en móvil y escritorio. Se agruparon los resultados y el contexto de cuenta, se añadió el aviso de actividad y se corrigió la selección lateral correspondiente; el recorrido de ejemplo volvió a abrir en ambos tamaños. Los resultados aclaran que no se enviaron invitaciones ni se modificaron accesos o sesiones.

A603/A605 se contrastaron inicialmente en ambos formatos. La edición incorpora el perfil y el contexto de la persona con `Avatar`; el registro usa el icono compartido de confirmación. `npm run check` y el recorrido integral del formulario pasaron en ambos tamaños; las historias actualizadas se abrieron sin errores en ambos temas.

A613 y A616 incorporan etiquetas y tres filas de cuentas inactivas de ejemplo, sin crear accesos. Se contrastaron capturas en móvil y escritorio y las filas usan `Surface` y `ListRow` compartidos. `npm run check`, `npm run format:check` y los recorridos de acceso pasaron en ambos tamaños; falta repetir sus historias tras el último ajuste.

**Inicio parcial** · A501/A512/A520 y A601/A604/A617 muestran directorios y filtros con registros sintéticos identificados como demostración. Se añadieron rutas y navegación desde el menú de administración, y las historias de ambos directorios. `npm run check` pasó y Chromium comprobó la entrada, filtros y búsqueda a 426 y 1400 px. Los detalles y el alta de alquiler, contratos y acceso siguen pendientes; todavía falta comparar cada vista con sus referencias en ambos formatos y comprobar sus temas. P2 continúa abierto.

A602/A603/A605 ofrecen ficha, alta y edición de inquilino con componentes compartidos. Los cambios se conservan solo en memoria mientras la vista privada está montada; no crean cuentas ni envían invitaciones. Las pruebas Chromium a 426 y 1400 px cubren formulario incompleto, recuperación, alta y edición. Falta integrar las estancias, verificar la continuidad de sesión y comparar los diseños ejecutados en ambos temas y formatos.

A502 y A510 muestran una ficha y una vista previa de contrato de ejemplo sin archivo adjunto. Se añadió su historia y Chromium comprobó la navegación en ambos tamaños. Las fechas y el documento reales, así como la autorización de acceso, dependen del servicio; las acciones de renovación, cierre y adenda aún no están conectadas.

A503–A508 ofrecen un recorrido visual de selección de espacio y persona, condiciones, archivo y revisión. La confirmación informa que no se crea ninguna reserva ni se envían archivos o invitaciones. Se puede registrar una persona de demostración durante el recorrido sin perder el espacio elegido. Chromium comprobó el alta incompleta y su recuperación a 426 y 1400 px. No hay persistencia de alquileres ni comprobación real de cruces con contratos existentes.

I301/I302/I304/I305 muestran información de la estancia activa y estados sin datos o archivo real, con historias reutilizando componentes compartidos. I907 conserva su función de P1 y enlaza al detalle y al contrato. Chromium comprobó la entrada a I301/I302 en ambos tamaños y el acceso a I302 antes y después del cambio de estancia en dos pestañas. La descarga I303, cobros reales y comprobación de permisos del documento siguen pendientes.

A513/A514 y A521/A522 presentan la renovación; A515–A518 presentan entrega, garantía y revisión de cierre. Ambos recorridos terminan indicando que son demostraciones y no modifican contratos, pagos ni accesos. Se añadieron historias; Chromium comprobó renovación y cierre, incluida la corrección de un descuento inválido, a 426 y 1400 px. La revocación real y el cambio de estancia dependen del servicio y aún no constituyen el criterio de salida de P3.

A511 y A519 muestran adenda y edición de condiciones; A523–A525 muestran la reasignación posterior al cierre de ejemplo. Sus historias están añadidas y Chromium recorrió ambos flujos en los dos tamaños, incluida la corrección de un importe inválido. Los archivos seleccionados no se guardan; no se modifica ninguna cuenta ni se envía invitación. La autorización, persistencia y efectos reales siguen pendientes del servicio.

A606–A616 y A618 ofrecen vistas de ejemplo de accesos, invitaciones, actividad, renovación y suspensión. Se conectaron al directorio, la ficha, el alquiler y el resultado de reasignación, y se añadieron historias. Chromium comprobó las pestañas y los recorridos de clave, suspensión y sesiones a 426 y 1400 px. No se generan claves, ni se envían invitaciones, ni se modifican cuentas o sesiones; faltan la integración del servicio y la comparación visual completa en ambos temas y formatos.

A509 aparece automáticamente ante un cruce con un periodo ficticio del espacio de muestra y permite volver al formulario con el borrador conservado. Chromium comprobó el conflicto y la corrección a 426 y 1400 px; no realiza una comprobación de disponibilidad real. También se repararon los adaptadores de las historias de P3: Storybook compiló y 26 historias se abrieron sin errores de JavaScript en ambos temas. Esto no sustituye la comparación visual con cada referencia.

A509 se contrastó inicialmente con sus referencias en móvil y escritorio. El aviso es explícitamente ficticio; el enlace al contrato vigente queda pendiente de la selección y autorización del documento real.

La ficha del inquilino de ejemplo conecta con su alquiler y contrato de ejemplo; Chromium comprobó el recorrido en ambos tamaños. Se compararon A606 y A607 con sus referencias móvil y escritorio y se ajustaron las acciones y filas de actividad. Las capturas posteriores muestran las acciones dentro del área visible; faltan la revisión de todos sus estados y temas y la comparación de las demás vistas.

El historial sintético A412/A413 se conecta desde alquileres cerrados, ficha de alquiler, cierre de demostración y personas anteriores. Chromium comprobó las entradas desde A502, A518, A520 y A617 en ambos tamaños y el regreso desde el cierre y los alquileres cerrados. El historial y los documentos reales siguen sujetos al servicio y sus permisos.

I302 incluye un resumen informativo de la estancia y muestra deshabilitada la descarga cuando no existe archivo. I303 se puede abrir como ejemplo de resultado e informa que no se descargó ningún archivo. Chromium verificó ambos estados a 426 y 1400 px. La descarga real y la confirmación de archivo guardado siguen pendientes del servicio.

A608, A610 y A611 se compararon inicialmente con sus referencias en móvil y escritorio. Las tres usan el `Overlay` compartido; A610 muestra el campo y la copia deshabilitada porque no se generó una clave. En A608 Chromium y axe comprobaron Enter, foco, Escape, retorno y reglas WCAG automatizadas a 320 px con tamaño raíz al 200 % y movimiento reducido. La comparación de temas y las pruebas completas de teclado y texto ampliado siguen pendientes.

A501, A502 y A510 se compararon inicialmente con ambos PNG. A501 incorpora cuatro alquileres sintéticos coherentes con el directorio, búsqueda específica y acción inferior; A502 utiliza las variantes de importe y estado compartidas; A510 e I302 usan `Surface` para mantener el panel de resumen también en móvil. Chromium repitió los recorridos de alquiler y contrato en ambos tamaños. Faltan nuevas capturas tras los últimos ajustes y la revisión completa de estados y temas.

A503 y A504 se compararon inicialmente con sus referencias: el selector ofrece tres espacios sintéticos con las fotos de muestra permitidas y el registro de persona reutiliza el formulario existente. `ListRow` admite contenido visual opcional con historia propia; los espacios reales de la sesión no reciben fotos de muestra. Chromium volvió a recorrer el alta en ambos tamaños. Faltan capturas del ajuste final de acciones, revisión de temas y contraste del resto de pasos.

A505 y A506 se compararon inicialmente con sus referencias en ambos tamaños. A506 utiliza `FileRow` y `Button` compartidos; se añadió una historia de documento. Chromium comprobó seleccionar, quitar y volver a seleccionar un archivo sintético en móvil y escritorio, sin guardarlo ni enviarlo. Al regresar al paso anterior se descarta la selección; faltan capturas del ajuste y revisión de temas.

Se revisaron las referencias A507 y A508 y se completó el resumen con el espacio, las condiciones y el estado de acceso de demostración. Las capturas iniciales se contrastaron en ambos tamaños; las fechas de calendario ahora se presentan en español sin conversión de zona. El resultado enlaza a invitaciones de ejemplo y señala que no se realizó una reserva. El recorrido volvió a pasar en Chromium a ambos tamaños; faltan nuevas capturas tras el ajuste de fechas y los estados de temas.

A511 usa ahora la fila de archivo compartida. Chromium comprobó el estado incompleto, el archivo sintético y la limpieza de la selección al volver a abrir el diálogo, en ambos tamaños; no se guardó ni se envió el archivo. Falta contrastar capturas y temas con las referencias.

A513/A514 y A521/A522 se revisaron inicialmente frente a sus referencias. La renovación usa `FileRow` y el selector compartido, con un archivo sintético probado en los dos tamaños; el resultado sigue indicando que no se renovó ningún contrato. Chromium comprobó también la entrada desde «Por vencer» y el resultado A522 en móvil y escritorio. Faltan las capturas comparativas finales y los temas.

A515–A518 tuvieron una comparación inicial en ambos tamaños. Se incorporó una selección temporal de comprobante y se ajustó la lista de entrega a las referencias; las capturas posteriores muestran el diálogo y el resultado de demostración. Chromium comprobó el cierre de ejemplo con comprobante y la corrección del descuento a 426 y 1400 px. Faltan revisión de temas y ensayos completos de accesibilidad.

A520 se comparó inicialmente en ambos tamaños y muestra el historial sintético sin aplicar una búsqueda oculta. Chromium comprobó el cambio de pestaña y la conservación de la búsqueda mientras el directorio permanece abierto. Faltan el contraste final tras el ajuste y la revisión de temas.

Se contrastaron inicialmente las referencias A523–A525 con capturas en ambos tamaños. Se añadió la selección temporal de contrato y el resumen de accesos de ejemplo, y se compactaron el formulario y el diálogo para evitar recortes en escritorio. Chromium comprobó la selección del archivo, la confirmación y el regreso desde la cuenta y el historial; el resultado conserva nombre y fecha solo en memoria. No se guarda el archivo ni se cambia ningún acceso. Faltan capturas del último ajuste y revisión de temas.

Lee [el plan maestro](../../IMPLEMENTACION.md), [el estado](../IMPLEMENTATION_STATUS.md) y [P3.json](P3.json). Usa los pares de esta fase y confirma las salidas a otros módulos con [los recorridos](recorridos.json).

## Control por vista

Cada fila representa ambos formatos. Marcar completada solo tras comprobar ambos y sus estados.

| Vista | Estado visual | Operación | Ruta anfitriona prevista | Ejecución |
| --- | --- | --- | --- | --- |
| [A501](../../REFERENCIAS.html#A501) | Alquileres · Alquileres | F019 | `/admin/alquileres` | Comparación inicial; servicio pendiente |
| [A502](../../REFERENCIAS.html#A502) | Alquiler vigente · Activo | F019 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A503](../../REFERENCIAS.html#A503) | Nuevo alquiler · Elegir espacio | F020 | `/admin/alquileres/nuevo` | Comparación inicial; servicio pendiente |
| [A504](../../REFERENCIAS.html#A504) | Nuevo alquiler · Asignar | F020 | `/admin/alquileres/nuevo` | Comparación inicial; servicio pendiente |
| [A505](../../REFERENCIAS.html#A505) | Nuevo alquiler · Condiciones | F020 | `/admin/alquileres/nuevo` | Comparación inicial; servicio pendiente |
| [A506](../../REFERENCIAS.html#A506) | Nuevo alquiler · Adjuntar contrato | F020 | `/admin/alquileres/nuevo` | Comparación inicial; servicio pendiente |
| [A507](../../REFERENCIAS.html#A507) | Revisar alquiler · Revisar | F020 | `/admin/alquileres/nuevo` | Comparación inicial; servicio pendiente |
| [A508](../../REFERENCIAS.html#A508) | Alquiler programado · Creado | F020 | `/admin/alquileres/nuevo` | Comparación inicial; servicio pendiente |
| [A509](../../REFERENCIAS.html#A509) | Revisa las fechas · Fechas cruzadas | F020 | `/admin/alquileres/nuevo` | Comparación inicial; servicio pendiente |
| [A510](../../REFERENCIAS.html#A510) | Contrato vigente · Contrato | F021 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A511](../../REFERENCIAS.html#A511) | Adjuntar adenda · Adenda | F022 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A512](../../REFERENCIAS.html#A512) | Por vencer · Por vencer | F019 | `/admin/alquileres` | Comparación inicial; servicio pendiente |
| [A513](../../REFERENCIAS.html#A513) | Renovar alquiler · Renovar | F023 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A514](../../REFERENCIAS.html#A514) | Renovación · Renovado | F023 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A515](../../REFERENCIAS.html#A515) | Finalizar estancia · Entrega | F024 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A516](../../REFERENCIAS.html#A516) | Devolver garantía · Garantia | F024 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A517](../../REFERENCIAS.html#A517) | Confirmar cierre · Cierre | F024 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A518](../../REFERENCIAS.html#A518) | Estancia cerrada · Cerrado | F024 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A519](../../REFERENCIAS.html#A519) | Editar condiciones · Editar | F025 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A520](../../REFERENCIAS.html#A520) | Alquileres cerrados · Cerrados | F019 | `/admin/alquileres` | Comparación inicial; servicio pendiente |
| [A521](../../REFERENCIAS.html#A521) | Renovar alquiler · Renovar 101 | F023 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A522](../../REFERENCIAS.html#A522) | Renovación · Renovacion 101 | F023 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A523](../../REFERENCIAS.html#A523) | Nuevo inquilino del 302 · Reasignar | F026 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A524](../../REFERENCIAS.html#A524) | Revisar nueva estancia · Nueva estancia | F026 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A525](../../REFERENCIAS.html#A525) | Nuevo alquiler · Reasignado | F026 | `/admin/alquileres/:id` | Comparación inicial; servicio pendiente |
| [A601](../../REFERENCIAS.html#A601) | Inquilinos · Directorio | F027 | `/admin/inquilinos` | Visual de demostración revisada; servicio pendiente |
| [A602](../../REFERENCIAS.html#A602) | Ficha de inquilina · Ficha | F027 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A603](../../REFERENCIAS.html#A603) | Registrar inquilino · Nuevo | F028 | `/admin/inquilinos` | Comparación inicial; servicio pendiente |
| [A604](../../REFERENCIAS.html#A604) | Sin asignar · Sin asignar | F027 | `/admin/inquilinos` | Visual de demostración revisada; servicio pendiente |
| [A605](../../REFERENCIAS.html#A605) | Editar datos · Editar | F028 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A606](../../REFERENCIAS.html#A606) | Accesos por espacio · Accesos | F029 | `/admin/inquilinos` | Comparación inicial; servicio pendiente |
| [A607](../../REFERENCIAS.html#A607) | Acceso del 302 · Cuenta | F029 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A608](../../REFERENCIAS.html#A608) | Renovar acceso · Renovar | F030 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A609](../../REFERENCIAS.html#A609) | Invitación enviada · Invitacion | F030 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A610](../../REFERENCIAS.html#A610) | Clave temporal · Clave | F030 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A611](../../REFERENCIAS.html#A611) | Suspender acceso · Suspender | F031 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A612](../../REFERENCIAS.html#A612) | Cuenta suspendida · Restaurar | F031 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A613](../../REFERENCIAS.html#A613) | Invitaciones · Pendientes | F029 | `/admin/inquilinos` | Comparación inicial; servicio pendiente |
| [A614](../../REFERENCIAS.html#A614) | Actividad del 302 · Sesiones | F032 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A615](../../REFERENCIAS.html#A615) | Sesiones cerradas · Desconectado | F032 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [A616](../../REFERENCIAS.html#A616) | Cuentas inactivas · Otros | F029 | `/admin/inquilinos` | Comparación inicial; servicio pendiente |
| [A617](../../REFERENCIAS.html#A617) | Anteriores · Anteriores | F027 | `/admin/inquilinos` | Visual de demostración revisada; servicio pendiente |
| [A618](../../REFERENCIAS.html#A618) | Cuenta del 302 · Acceso nuevo | F029 | `/admin/inquilinos/:id` | Comparación inicial; servicio pendiente |
| [I301](../../REFERENCIAS.html#I301) | Mi alquiler · Mi alquiler | F082 | `/mi/alquiler` | Comparación inicial; servicio pendiente |
| [I302](../../REFERENCIAS.html#I302) | Mi contrato · Contrato | F021 | `/mi/alquiler` | Visual sin archivo revisada; servicio pendiente |
| [I303](../../REFERENCIAS.html#I303) | Mi contrato · Contrato guardado | F021 | `/mi/alquiler` | Ejemplo visual revisado; descarga real pendiente |
| [I304](../../REFERENCIAS.html#I304) | Mi administrador · Contacto | F082 | `/mi/alquiler` | Comparación inicial; servicio pendiente |
| [I305](../../REFERENCIAS.html#I305) | Alquiler de julio · Cargo mensual | F081 | `/mi/alquiler` | Comparación inicial; servicio pendiente |

## Referencias locales

[Índice de P3](P3.json) · [Galería](../../REFERENCIAS.html) · [Plan maestro](../../IMPLEMENTACION.md)

[Mapa de A05](../referencias/A05/A-05-00.png) · [Mapa de A06](../referencias/A06/A-06-00.png) · [Mapa de I03](../referencias/I03/I-03-00.png)

## Validación de recorridos

El estado de cada recorrido corresponde a los dos formatos. Anota la prueba y el resultado en la última columna. Registra cualquier paso que siga sin conectar.

| ID | Resultado esperado | Ruta del recorrido | Móvil | Escritorio | Evidencia |
| --- | --- | --- | --- | --- | --- |
| A02.02 | Gestión de alquileres | A201 Foto de perfil → A202 Mi gestión → A501 Alquileres → A601 Inquilinos | Pasó demo | Pasó demo | p23-audit.spec.ts:16: foto en móvil y botón de gestión en escritorio; alquileres y directorio |
| A02.09 | Buscar por número | A201 Lupa → A204 Buscar 302 → A403 Espacio → A502 Alquiler | Pasó demo | Pasó demo | p23-remaining.spec.ts: búsqueda → A404 disponible → ocupación de ejemplo A403 → alquiler de ejemplo A502 y retorno |
| A03.03 | Abrir un inmueble | A301 Inmuebles → A304 Los Olivos → A403 Dpto. 302 → A502 Alquiler | Pasó demo | Pasó demo | p23-remaining.spec.ts: inmueble sintético → A404 → ocupación de ejemplo A403 → alquiler de ejemplo A502; disponibilidad original conservada |
| A03.08 | Alquileres vigentes | A308 Administrar → A311 Archivo bloqueado → A501 Ver alquileres | Pasó demo | Pasó demo | p23-remaining.spec.ts: acceso explícito al bloqueo ilustrativo y alquileres; bloqueo por contratos reales requiere servicio |
| A04.03 | Gestión del 302 | A403 Dpto. 302 → A502 Alquiler → A607 Accesos | Pasó demo | Pasó demo | p23-audit.spec.ts:120: A403-A502-A607 con datos de demostración |
| A04.13 | Nuevo alquiler | A404 Dpto. 301 → A503 Elegir espacio → A504 Inquilino | Pasó demo | Pasó demo | p23-audit.spec.ts:120: A404-A503-A504 con unidad de ejemplo |
| A05.01 | Consultar contrato | A501 Alquileres → A502 Vigente → A510 Contrato → A511 Adenda | Pasó demo | Pasó demo | p3.spec.ts:199-220: alquiler, contrato y adenda temporal |
| A05.02 | Editar condiciones | A502 Vigente → A519 Condiciones → A502 Guardar | Pasó demo | Pasó demo | p3.spec.ts:221-228: edición de condiciones y regreso |
| A05.03 | Nuevo alquiler | A501 Alquileres → A503 Espacio → A504 Inquilino → A505 Condiciones → A506 Contrato | Pasó demo | Pasó demo | p3.spec.ts:153-180: espacio, persona, condiciones y contrato |
| A05.04 | Registrar a la persona | A504 Inquilino → A603 Crear ficha → A604 Sin asignar → A503 Espacio → A504 Asignar | Pasó demo | Pasó demo | p23-remaining.spec.ts: desde el diálogo de A504 se abre A603, valida y guarda en memoria; A604 → A503 → A504 exige elegir nuevamente el espacio |
| A05.05 | Confirmar reserva | A506 Contrato → A507 Revisar → A508 Reservado → A613 Invitación | Pasó demo | Pasó demo | p23-audit.spec.ts:237: revisión, confirmación y lista de invitaciones ilustrativas |
| A05.06 | Fechas superpuestas | A505 Condiciones → A509 Corregir fecha → A505 Reintentar | Pasó demo | Pasó demo | p3.spec.ts:167-180: cruce sintético y corrección de fechas |
| A05.07 | Renovar el 302 | A502 Vigente → A513 Nuevas fechas → A514 Renovado | Pasó demo | Pasó demo | p3.spec.ts:229-239: renovación ilustrativa sin contrato real |
| A05.08 | Vence este mes | A501 Alquileres → A512 Por vencer → A521 Renovar 101 → A522 Renovado | Pasó demo | Pasó demo | p3.spec.ts:33-50: alquiler por vencer y renovación ilustrativa |
| A05.09 | Cerrar estancia | A502 Vigente → A515 Entrega → A516 Garantía → A517 Revisar cierre → A518 Acceso revocado | Pasó demo | Pasó demo | p3.spec.ts:240-270: cierre y garantia ilustrativos; no revoca accesos |
| A05.10 | Cambiar de inquilino | A518 Cierre → A523 Nuevo inquilino → A524 Revisar acceso → A525 Invitación → A618 Nueva cuenta | Pasó demo | Pasó demo | p3.spec.ts:270-293: reasignación ilustrativa; no crea estancia ni acceso |
| A05.11 | Consultar archivo | A501 Alquileres → A520 Cerrados → A412 Historial → A413 Ver estancia | Pasó demo | Pasó demo | p3.spec.ts:135-150: cerrados, historial y estancia anterior |
| A06.01 | Datos personales | A601 Inquilinos → A602 Ficha → A605 Editar → A602 Guardar | Pasó demo | Pasó demo | p3.spec.ts:342-352: ficha creada, edición y guardado en memoria |
| A06.02 | Registrar persona | A203 Registrar → A603 Datos → A604 Sin asignar → A503 Elegir espacio | Pasó demo | Pasó demo | p23-audit.spec.ts:335: alta rápida, persona sin asignar y alquiler de ejemplo |
| A06.03 | Ver contrato | A602 Ficha → A502 Alquiler → A510 Contrato | Pasó demo | Pasó demo | p3.spec.ts:307-320: ficha, alquiler y contrato de muestra |
| A06.05 | Revisar la cuenta | A601 Inquilinos → A606 Accesos → A607 Dpto. 302 | Pasó demo | Pasó demo | p3.spec.ts:76-86: directorio, lista de accesos y ficha sintetica |
| A06.06 | Renovar por correo | A607 Cuenta → A608 Renovar → A609 Enlace enviado → A613 Pendientes | Pasó demo | Pasó demo | p23-audit.spec.ts:373: enlace e invitaciones ilustrativas; no envía correo |
| A06.07 | Entrega presencial | A607 Cuenta → A608 Renovar → A610 Clave temporal | Pasó demo | Pasó demo | p3.spec.ts:86-98: entrega temporal ilustrativa; no genera clave |
| A06.08 | Suspender y reactivar | A607 Cuenta → A611 Suspender → A612 Reactivar → A609 Invitación | Pasó demo | Pasó demo | p23-audit.spec.ts:373: suspensión y reactivación ilustrativas |
| A06.09 | Cerrar sesiones | A607 Cuenta → A614 Actividad → A615 Cierre remoto | Pasó demo | Pasó demo | p3.spec.ts:102-108: actividad y cierre ilustrativo de sesiones |
| A06.10 | Cuentas sin ocupante | A606 Accesos → A616 Inactivas → A503 Nuevo alquiler | Pasó demo | Pasó demo | p23-audit.spec.ts:373: inactivos y nuevo alquiler |
| A06.11 | Estancias anteriores | A601 Inquilinos → A617 Anteriores → A412 Historial → A413 Contrato previo | Pasó demo | Pasó demo | p23-audit.spec.ts:360: anteriores, historial y detalle de estancia |
| A06.12 | Reasignación del 302 | A518 Revocar acceso → A523 Nueva estancia → A524 Revisar → A525 Renovar → A618 Acceso vigente | Pasó demo | Pasó demo | p3.spec.ts:270-293: reasignación y cuenta de ejemplo; sin revocación |
| A13.11 | Consultar ayuda | A1310 Ayuda → A1311 Renovar clave → A606 Accesos | Pasó demo | Pasó demo | p23-audit.spec.ts:413: ayuda, guía y accesos |
| I03.07 | Preparar la entrega | I907 Fin de alquiler → I302 Contrato → I303 Descargar | Parcial | Parcial | p23-audit.spec.ts:427: vista previa, descarga deshabilitada y resultado ilustrativo sin archivo; documento y descarga reales requieren servicio |
| I08.08 | Volver al alquiler | I801 Perfil → I301 Mi alquiler → I302 Ver contrato | Pasó demo | Pasó demo | p23-audit.spec.ts:444: perfil, alquiler intermedio y contrato ilustrativo |
| I09.04 | Guardar documentos | I907 Fin de alquiler → I302 Contrato → I303 Descargar | Parcial | Parcial | p23-audit.spec.ts:427: vista previa, descarga deshabilitada y resultado ilustrativo sin archivo; documento y descarga reales requieren servicio |
