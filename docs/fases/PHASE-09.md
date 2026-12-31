# P9 · Gastos, reportes y cierre de integración

## Continuación de P2/P3 · 30 de diciembre de 2026

Se revisaron los once recorridos parciales del corte anterior. A02.09 y A03.03 ahora abren una ficha de ocupación ilustrativa desde la ficha disponible A404 y vuelven a su origen sin cambiar la disponibilidad; A03.08 ofrece un acceso identificado al bloqueo de archivo de ejemplo, sin consultar contratos; A05.04 puede pasar desde el diálogo de alta al directorio y volver a elegir espacio y persona; A13.09 ofrece mostrar el resumen oculto de la sesión actual sin cambiar el alcance de la preferencia para próximos ingresos. Los cinco recorridos tienen evidencia de demostración en ambos tamaños; efectos reales siguen pendientes.

Las pruebas `tests/e2e/p23-remaining.spec.ts` pasaron por tramos a 426 y 1400 px: seis casos de ocupación, archivo, alta y privacidad, y dos de ingreso y vencimiento; la última comprobación de ocupación se amplió y volvió a pasar en ambos tamaños. Los 65 IDs quedan en 59 recorridos de demostración documentados y seis parciales: A01.01, A01.02, A01.06, A01.07, I03.07 e I09.04. La sesión recordada es local y vuelve a la cartera vacía A211, el fallo simulado se ejerce al guardar A306, y la descarga de contrato permanece deshabilitada aunque pueda verse el resultado ilustrativo I303.

En la versión final pasaron [refs:check](../evidencia/P23-continuacion-2026-12-30/refs-check.log), [check](../evidencia/P23-continuacion-2026-12-30/check.log) y [format:check](../evidencia/P23-continuacion-2026-12-30/format-check.log). La única ejecución de [verify](../evidencia/P23-continuacion-2026-12-30/verify.log) compiló aplicación, Storybook y demos; se interrumpió sin resumen después de registrar 502 pruebas aprobadas, tres fallos y cinco casos sin resultado. Los fallos fueron recuperación de visitas y alertas a 390 px, diálogo de publicaciones claro a 390 px y accesibilidad P8 oscuro a 390 px; los tres y los cinco casos pendientes [pasaron en un reintento dirigido](../evidencia/P23-continuacion-2026-12-30/reintento-dirigido.log), sobre la misma compilación de producción. No se afirma una ejecución integral limpia en una sola corrida; no se determinó la causa de la interrupción ni de los fallos originales.

## Auditoría posterior · 30 de diciembre de 2026

En el corte anterior se trazaron los 65 IDs en [AUDIT-P2-P3.md](AUDIT-P2-P3.md) y se actualizaron las tablas de P2 y P3 con la secuencia y el tramo de evidencia disponible, sin tratar las menciones literales de estados como pruebas completas. Entonces 54 tenían recorrido de demostración documentado en ambos formatos y 11 quedaban parciales: A01.01, A01.02, A01.06, A01.07, A13.09, A02.09, A03.03, A03.08, A05.04, I03.07 e I09.04. La continuación anterior actualiza estas cifras; ninguna implica validación de servicios.

Se añadieron pruebas dirigidas en Chromium a 426 y 1400 px en `tests/e2e/p23-audit.spec.ts` para los enlaces, formularios y recuperaciones identificados en las tablas. Las invitaciones, suspensión y cierre de sesiones son ilustrativos, y el contrato no se descarga. Para P9 se agruparon acciones inferiores con el patrón compartido y se corrigió el desborde de campos con texto al 200 %; las comprobaciones específicas a 320 y 390 px pasaron. Las cifras históricas de P9 siguen siendo fijas y la foto es una imagen autorizada de ejemplo, no la del mockup; siguen existiendo diferencias de espaciado y controles y no se volvieron a contrastar todos los pares tras ese ajuste.

En la versión actual pasaron [20 pruebas P2/P3](../evidencia/P23-auditoria-2026-12-30/p23-audit.log), [25 pruebas P9](../evidencia/P23-auditoria-2026-12-30/p9-dirigido.log), [refs:check](../evidencia/P23-auditoria-2026-12-30/refs-check.log), [check](../evidencia/P23-auditoria-2026-12-30/check.log) y [format:check](../evidencia/P23-auditoria-2026-12-30/format-check.log). Los navegadores usaron la aplicación de desarrollo local en el puerto 3000 y Storybook local en el 6006, con configuraciones temporales y un trabajador; se pueden repetir los archivos `tests/e2e/p23-audit.spec.ts`, `tests/e2e/p9-reports.spec.ts` y `tests/e2e/p9-stories.spec.ts` con la configuración habitual de Playwright tras compilar la aplicación y Storybook. No se repitió `verify` completo: su ejecución anterior conserva 478/480 y los dos casos fallidos pasaron en el reintento dirigido de producción, por lo que no se afirma una ejecución integral limpia en la versión actual.

## Continuación · 30 de diciembre de 2026

Los 13 recorridos de P9 se recorrieron con datos sintéticos en móvil y escritorio mediante `tests/e2e/p9-reports.spec.ts`. El acceso desde A304 limita el gasto al inmueble elegido, incluso cuando no figura en las muestras iniciales; A717 conserva inmueble, periodo, método, pagos parciales, búsqueda y total de resultados en la vista previa, y permite volver a la lista filtrada. La vista previa congela esos datos y no crea archivos ni transmite información. A913 abre el gasto de reparación de ejemplo. El balance sigue separando ingresos y gastos propios de los gastos repartidos.

Se incorporaron gráfica histórica fija, desglose por categoría, gráficos de ocupación ilustrativa, filtro por chips, foto autorizada de Casa Grau y fila de balance en la vista previa. A1207 y A1209 usan `Overlay`; las pruebas de teclado comprobaron foco inicial, Escape y retorno al disparador para A1209 y A1210 en la aplicación. Las 12 historias de P9 abrieron en ambos temas a 390 y 1440 px; además se comprobaron el diálogo de filtros, movimiento reducido, texto al 200 %, desbordamiento y accesibilidad automática a 320, 600, 960 y 1280 px. Pasaron 23 pruebas dirigidas: 18 de recorridos y cinco de historias y accesibilidad.

Una comprobación independiente con axe-core de A1211 no encontró infracciones WCAG A/AA en tema claro ni oscuro a 390 y 1440 px. El primer intento de esa comprobación falló por crear la página sin un contexto de navegador explícito; se corrigió la preparación y los cuatro casos terminaron sin infracciones detectadas.

La validación final pasó `refs:check`, `check` y `format:check`; `verify` compiló la aplicación, Storybook y las demos, y terminó con **478 pruebas aprobadas y dos fallidas** de 480. Los dos fallos fueron el mismo supuesto de preparación en A02.06/A12.02/A12.07: la prueba esperaba la bienvenida A211, mientras el servidor de producción abrió correctamente el resumen A201 solicitado; se corrigió la prueba para aceptar ambas entradas y el [reintento dirigido](../evidencia/P9-continuacion-2026-12-30/reintento-dirigido.log) pasó en ambos tamaños sobre la compilación de producción. Se repitieron `check` y `format:check` después del ajuste de la prueba; no se repitieron indiscriminadamente las otras 478 pruebas. El [registro de verify](../evidencia/P9-continuacion-2026-12-30/verify.log) conserva los dos fallos originales; no se afirma que exista una suite completa limpia en una sola ejecución final.

Se volvieron a contrastar los 12 pares mediante [24 capturas](../evidencia/P9-continuacion-2026-12-30/) a 426 × 923 y 1400 × 880, incluida A1201 sin aviso superpuesto. Persisten diferencias: las acciones móviles no siempre quedan al pie, la foto disponible no es la del mockup, el espaciado y algunos controles son distintos y la boleta es solo una etiqueta ilustrativa. La gráfica de seis meses, la ocupación y el saldo por cobrar son muestras fijas, no proyecciones de la cartera filtrada; el tablero anterior no ofrece datos de cobros reales y su selector de periodo no controla estos ejemplos. Esos límites visuales y de datos no se presentan como integración de servicios.

En este punto histórico la demostración de P9 quedó recorrida con esos límites; la autorización efectiva, persistencia, conciliación remota, archivos, exportación y disponibilidad real siguen pendientes de contratos de servicio. Entonces se identificaron 65 secuencias P2/P3 sin trazabilidad individual suficiente; la auditoría posterior, al inicio de este documento, actualiza ese resultado por ID.

## Avance parcial · 30 de diciembre de 2026

Se incorporó una primera demostración local de A1201–A1212 en `/admin/reportes`, con navegación desde gestión, registro rápido, inmueble, cobros e incidencia. Los gastos y filtros viven en memoria; la vista previa congela contenido, formato, fechas e importes, y no se crea ni descarga ningún archivo. Se revisaron los 24 PNG de referencia y el mapa A12 en láminas de contacto; esto **no sustituye** la comparación de capturas de la aplicación con cada referencia.

Las seis pruebas dirigidas de `tests/e2e/p9-reports.spec.ts` pasaron a 390 y 1440 px: alta con error y recuperación, confirmación y cancelación de eliminación, filtros con fechas inválidas y recuperación, vista previa y cambio de formato, y enlaces a vencidos y disponibilidad. La primera ejecución de esas pruebas omitió la verificación de acceso y falló; después se corrigió. Otra ejecución mostró un selector ambiguo y una posible pulsación antes de la hidratación en el servidor de desarrollo; el selector se corrigió y la ejecución posterior pasó. La verificación automatizada no equivale a revisión visual ni cubre los 13 recorridos completos.

En esta versión pasaron `npm run refs:check`, `npm run check`, `npm run format:check` y `npm run verify`: la última ejecutó 17 pruebas de contrato, compilaciones y 463 pruebas de navegador, incluidas las seis de P9. El [registro completo](../evidencia/P9-parcial-2026-12-30/verify.log) conserva la salida; el detector de interfaz aplicado a los archivos de P9 no señaló incidencias automáticas. Esto no resuelve las diferencias de diseño ni acredita los recorridos pendientes.

Un intento de automatizar las capturas mediante navegación sintética por historial agotó el tiempo de espera en A1201 tanto con el servidor de desarrollo como con el de producción. Después se obtuvieron mediante navegación real [24 capturas](../evidencia/P9-parcial-2026-12-30/) a 426 × 923 y 1400 × 880. El contraste inicial de los 12 pares muestra diferencias: falta la foto del panel contextual; A1202 no muestra la gráfica histórica, A1203 el desglose por categoría y A1206 los gráficos de ocupación; A1207/A1209 son páginas en vez de hoja o diálogo; A1204/A1205 no incluyen el adjunto ilustrativo; A1211 usa selector en vez de chips y A1212 no incluye la fila de balance. Las acciones móviles no quedan al pie como en las referencias. A1201 tiene un aviso temporal superpuesto en ambas capturas, por lo que se debe repetir sin ese aviso. Estas diferencias impiden declarar cerrada la revisión visual.

**Pendiente de producto y revisión:** corregir las diferencias del contraste y repetir A1201, revisar 320, 600, 960 y 1280 px, ambos temas, teclado y texto ampliado; completar pruebas por ID de los 13 recorridos; verificar la procedencia y retorno de filtros al entrar desde inmueble, reparación y cobros pagados; añadir historias por variante y recuperación; y conciliar el periodo y los datos del tablero con los reportes. La navegación de cobros pagados abre la preparación del reporte, pero todavía no transfiere sus filtros; la ficha del inmueble tampoco restringe el informe al inmueble seleccionado. El filtro de gastos globales solo los incluye cuando están seleccionados los tres inmuebles. Las referencias de filtro y exportación se presentan como pantallas en vez de hojas; la ocupación y el importe por cobrar son ejemplos fijos. No se declara completa la fase.

### Auditoría de evidencia del inventario · corte anterior

Este corte conserva los hallazgos originales. Las cifras y estados posteriores de P2, P3 y P9 están en la auditoría al inicio del documento y en sus tablas actualizadas.

| Tramo | Inventario | Evidencia y límites encontrados |
| --- | --- | --- |
| P1 | 54 vistas, 24 recorridos | `docs/P1.md` registra pasos de interfaz en ambos formatos; los tramos que dependen de otras fases siguen abiertos. |
| P2–P3 | 96 vistas, 65 recorridos | Las notas de cierre informan 26 casos E2E P2/P3 aprobados; las tablas de recorridos mantienen 33 y 32 filas pendientes respectivamente. No hay evidencia por ID suficiente para resolver esa contradicción. |
| P4–P6 | 131 vistas, 96 recorridos previstos | Las fases registran pruebas de demostración y dependencias de servicios; hay filas por tramos y pendientes. La tabla de P6 contiene 37 filas frente a 36 recorridos previstos, por lo que requiere conciliación de identificadores. |
| P7 | 126 vistas, 80 recorridos | La fase registra 126 vistas y 80 recorridos revisados con límites, incluidos recorridos por tramos y servicios pendientes. |
| P8 | 81 vistas, 61 recorridos | La fase registra 162 capturas y 61 recorridos probados, algunos por tramos; persisten diferencias y dependencias documentadas. |
| P9 | 12 vistas, 13 recorridos | Referencias inspeccionadas y seis pruebas dirigidas aprobadas; revisión visual y cobertura por ID pendientes. |

El inventario suma 500 vistas y 339 recorridos previstos, no 500 vistas y 339 recorridos nuevamente verificados en esta sesión. En este corte quedaba pendiente conciliar la evidencia individual antes de declarar el cierre integral.

### Conciliación inicial de P2 y P3 · corte anterior

Se contrastaron las tablas con las notas de cierre y los nombres de pruebas de `tests/e2e/p2.spec.ts` y `tests/e2e/p3.spec.ts`. Hay evidencia automatizada de bloques concretos —por ejemplo, alta de inmueble y corrección de número repetido en P2, y renovación, historial y accesos de ejemplo en P3—, pero las notas de cierre no vinculaban los 26 casos con cada secuencia completa de las 65 filas. En aquel corte los siguientes IDs carecían de conciliación individual suficiente; la auditoría posterior documenta su estado actual:

- P2: A01.01, A01.02, A01.03, A01.06, A01.07, A02.07, A02.08, A02.10, A02.11, A02.14, A02.15, A02.16, A03.01, A03.02, A03.04, A03.05, A03.06, A03.07, A03.09, A03.10, A04.01, A04.02, A04.04, A04.05, A04.06, A04.07, A04.08, A04.10, A04.11, A13.01, A13.05, A13.09 y A13.17.
- P3: A02.02, A02.09, A03.03, A03.08, A04.03, A04.13, A05.01, A05.02, A05.03, A05.04, A05.05, A05.06, A05.07, A05.08, A05.09, A05.10, A05.11, A06.01, A06.02, A06.03, A06.05, A06.06, A06.07, A06.08, A06.09, A06.10, A06.11, A06.12, A13.11, I03.07, I08.08 e I09.04.

La fila adicional de P6 es I06.07: también figura en P4 y la evidencia de P6 amplía ese mismo cruce; no representa un recorrido adicional del inventario de P6. Esta conciliación identifica una brecha de trazabilidad, no invalida las pruebas de bloques documentadas ni demuestra que cada paso carezca de pruebas.

Corrección de la auditoría anterior: I05.06 se señaló por error como dependencia pendiente porque el nombre del estado I508 incluye «Pendientes». La tabla de P5 lo registra como recorrido de ejemplo aprobado en ambos formatos; esa palabra por sí sola no indica una prueba pendiente.

En las tablas previas se identificaron, entre otros, I05.06 con dependencia pendiente; I06.07 con transmisión y permisos pendientes; A10.04, A10.05, A10.07, A10.08, A13.14, V01.06 y V02.12 con dependencias o diferencias consignadas; y A11.07, V01.08, V07.09, V08.07, V08.08, V08.11 y V09.13 con partes independientes o simuladas. Estos identificadores se conservan para el repaso por tramos, no se consideran integraciones de servicio.

Completar gastos del negocio, filtros y descarga. Integrar accesos aplazados del resumen. Revisar los mapas de las tres áreas y el comportamiento instalado.

**Dependencias** — P2–P5 para datos financieros. P6–P8 para la verificación integral del producto.

**Reutilización posterior** — Consultas agrupadas, exportación y pruebas de regresión entre áreas.

**Criterio de salida** — Conciliar periodo e importes de tablero y reporte. Verificar exportaciones restringidas y documentar resultado de los 339 recorridos, incidencias y resolución.

| Alcance | Piezas que se introducen |
| --- | --- |
| Funcionalidad | F068 PortfolioReport, F069 ManageExpense, F070 ExportReport |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A12 Gastos y reportes | A1201–1212 | R01, R03, R04, R05, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U22, U24, U25, U26, U27, U29, U30, U31, U32, U33, U44, U45, U47 |

**Recorridos que podrán verificarse al terminar esta fase** (13) — A02.06, A03.12, A07.13, A09.09, A12.01, A12.02, A12.03, A12.04, A12.05, A12.06, A12.07, A12.08, A12.09.

## Trabajo sobre el repositorio

Lee [el plan maestro](../../IMPLEMENTACION.md), [el estado](../IMPLEMENTATION_STATUS.md) y [P9.json](P9.json). Usa los pares de esta fase y confirma las salidas a otros módulos con [los recorridos](recorridos.json).

## Control por vista

Cada fila representa ambos formatos. Marcar completada solo tras comprobar ambos y sus estados.

| Vista | Estado visual | Operación | Ruta anfitriona prevista | Ejecución |
| --- | --- | --- | --- | --- |
| [A1201](../../REFERENCIAS.html#A1201) | Reportes · Balance | F068 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1202](../../REFERENCIAS.html#A1202) | Ingresos · Ingresos | F068 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1203](../../REFERENCIAS.html#A1203) | Gastos propios · Gastos | F068 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1204](../../REFERENCIAS.html#A1204) | Registrar gasto · Registrar gasto | F069 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1205](../../REFERENCIAS.html#A1205) | Detalle del gasto · Gasto | F069 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1206](../../REFERENCIAS.html#A1206) | Ocupación · Ocupacion | F068 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1207](../../REFERENCIAS.html#A1207) | Exportar reporte · Exportar | F070 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1208](../../REFERENCIAS.html#A1208) | Reporte generado · Listo | F070 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1209](../../REFERENCIAS.html#A1209) | Filtrar reporte · Filtros | F068 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1210](../../REFERENCIAS.html#A1210) | Eliminar gasto · Eliminar | F069 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1211](../../REFERENCIAS.html#A1211) | Movimientos · Movimientos | F068 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |
| [A1212](../../REFERENCIAS.html#A1212) | Vista previa · Reporte | F070 | `/admin/reportes` | Demo contrastada M/E; diferencias documentadas |

## Referencias locales

[Índice de P9](P9.json) · [Galería](../../REFERENCIAS.html) · [Plan maestro](../../IMPLEMENTACION.md)

[Mapa de A12](../referencias/A12/A-12-00.png)

## Validación de recorridos

El estado de cada recorrido corresponde a los dos formatos. Anota la prueba y el resultado en la última columna. Registra cualquier paso que siga sin conectar.

| ID | Resultado esperado | Ruta del recorrido | Móvil | Escritorio | Evidencia |
| --- | --- | --- | --- | --- | --- |
| A02.06 | Reportes del negocio | A202 Mi gestión → A1201 Reportes | Probado demo | Probado demo | p9-reports.spec.ts: management, income and availability |
| A03.12 | Gastos del propietario | A304 Ficha → A1203 Gastos → A1204 Registrar | Probado demo | Probado demo | p9-reports.spec.ts: property entry scopes |
| A07.13 | Filtrar y exportar | A701 Cobros → A717 Pagados → A718 Filtrar → A717 Resultados → A1207 Exportar | Probado demo | Probado demo | p9-reports.spec.ts: filtered collections retain |
| A09.09 | Gasto de reparación | A913 Seguimiento → A1204 Registrar → A1205 Detalle | Probado demo | Probado demo | p9-reports.spec.ts: repair opens |
| A12.01 | Consultar balance | A202 Mi gestión → A1201 Balance → A1209 Filtros → A1201 Resultado | Probado demo | Probado demo | p9-reports.spec.ts: management, income and availability + report filters |
| A12.02 | Comparar ingresos | A1201 Balance → A1202 Ingresos → A701 Cobros | Probado demo | Probado demo | p9-reports.spec.ts: management, income and availability |
| A12.03 | Revisar vencidos | A1201 Balance → A702 Vencidos → A703 Deuda | Probado demo | Probado demo | p9-reports.spec.ts: report links reach collections |
| A12.04 | Gasto propio | A203 Registrar → A1204 Gasto → A1205 Detalle → A1203 Gastos | Probado demo | Probado demo | p9-reports.spec.ts: quick registration |
| A12.05 | Editar movimiento | A1203 Gastos → A1211 Movimientos → A1205 Detalle → A1204 Editar | Probado demo | Probado demo | p9-reports.spec.ts: edit an existing movement |
| A12.06 | Eliminar un gasto | A1205 Detalle → A1210 Confirmar → A1203 Volver | Probado demo | Probado demo | p9-reports.spec.ts: report demo validates |
| A12.07 | Consultar ocupación | A1201 Balance → A1206 Ocupación → A401 Mapa → A402 Vacantes | Probado demo | Probado demo | p9-reports.spec.ts: management, income and availability |
| A12.08 | Exportar a PDF | A1201 Balance → A1207 Contenido → A1208 Archivo listo → A1212 Vista previa | Probado demo | Probado demo | p9-reports.spec.ts: management, income and availability |
| A12.09 | Cambiar formato | A1212 Vista previa → A1207 Hoja de cálculo | Probado demo | Probado demo | p9-reports.spec.ts: report demo validates |
