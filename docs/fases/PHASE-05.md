# P5 · Agua, electricidad y gastos comunes

Registrar recibo, elegir base, revisar, publicar y explicar cuota. Abrir historial y ajuste con la versión anterior.

**Dependencias** — P2–P4, integrantes por periodo, medidores, cobros y decisión de redondeo.

**Reutilización posterior** — Series de consumo, fórmula y desgloses para servicio, cobros y reportes.

**Criterio de salida** — Reproducir los tres casos de agua, bloquear falta de lectura, preservar suma en céntimos y ocultar datos de otros inquilinos.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U31 BarChart |
| Negocio compartido | B08 MeterSeries |
| Funcionalidad | F039 BrowseUtilities, F040 DistributeWater, F041 RecordElectricity, F042 DistributeExpense, F043 AdjustDistribution, F044 ConsumptionHistory, F045 ConfigureUtilities, F046 ViewUtilityBill, F047 ExportConsumption, F086 ChargeBreakdown |
| Local | L06 MissingBillNotice |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A08 Agua, luz y gastos comunes | A801–830 | B05, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U18, U21, U22, U23, U24, U25, U26, U27, U32, U33, U44, U45, U48 |
| I05 Agua, luz y consumos | I501–508 | B06, R07, R09, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U23, U24, U26, U27, U32, U33, U44, U45 |

**Recorridos que podrán verificarse al terminar esta fase** (22) — A02.03, A03.11, A08.01, A08.02, A08.03, A08.04, A08.05, A08.06, A08.07, A08.08, A08.09, A08.10, A08.11, A08.12, A13.13, I02.05, I02.06, I05.01, I05.02, I05.04, I05.05, I05.06.

## Trabajo sobre el repositorio

Lee [el plan maestro](../../IMPLEMENTACION.md), [el estado](../IMPLEMENTATION_STATUS.md) y [P5.json](P5.json). Usa los pares de esta fase y confirma las salidas a otros módulos con [los recorridos](recorridos.json).

## Avance parcial anterior · 29 de diciembre de 2026

Registro histórico: las omisiones y fallos de esta sección se abordaron en la continuación descrita más abajo.

Se inició el acceso de inquilino a I501–I503 con datos ilustrativos, detalle de agua y vista de recibo sin descarga real. Se consultaron los pares y el mapa I05; falta contrastar capturas de la implementación, completar la navegación de I501 y probar temas, texto ampliado y accesibilidad. No se cierran las vistas ni los recorridos. Quedan pendientes A801–A830, I504–I508 y las integraciones indicadas en la tabla.

`refs:check`, `check` y `format:check` pasaron. `verify` compiló la aplicación, Storybook y demos, pero terminó con 73 de 76 pruebas de navegador: dos perdieron trazas al lanzar por error otra instancia de Playwright y la prueba de P5 en escritorio usó un selector ambiguo. Tras corregir el selector, `tests/e2e/p5-water.spec.ts` pasó en 426 y 1400 px, con movimiento reducido, activación por teclado, retroceso y descarga deshabilitada. Esto no sustituye la comparación visual ni verifica I501. La suite completa debe repetirse sin ejecuciones simultáneas.

Las dos pruebas anteriores afectadas por las trazas también pasaron al repetirlas individualmente; la suite completa no se repitió.

## Continuación · 29 de diciembre de 2026

Se añadieron composiciones iniciales y navegación para A801–A830 e I501–I508. Los ejemplos de igualdad, personas, consumo, lectura menor y lectura faltante son escenarios fijos: no se calculan repartos arbitrarios, no se registra ni publica información, y los documentos y exportaciones sin archivo se deshabilitan. Se añadieron gráficos con tablas textuales y diálogos compartidos para A804, A811–A812, A815, A818, A821, A827–A828 y A830.

Se consultaron los pares de referencia A08 e I05 y los dos mapas. Se contrastaron las capturas actuales de las 38 rutas con ambas referencias y se corrigieron diferencias relevantes de composición y controles: resúmenes destacados, filas, resultados, formularios, avisos, preferencias, formatos de exportación y consumos. A803 conserva el resumen o la ayuda como fondo cuando se abre desde allí y A804 es un diálogo anidado; Atrás, Adelante, Escape y retorno del foco se comprobaron en ambos formatos. A802, A814, A817 y A822 mantienen campos limitados a escenarios ilustrados y las preferencias se conservan solo en memoria.

Los selectores de un solo caso, avisos explícitos de demostración, resultados sin publicación y descargas deshabilitadas son diferencias deliberadas frente a las referencias que presuponen datos y servicios reales. La tabla de datos desplegable acompaña los gráficos para hacer accesibles sus valores; las fotografías de ejemplo del proyecto y el navegador sustituyen imágenes y controles específicos del dispositivo de referencia. Los mensajes y las salidas a P6 siguen pendientes.

La última ejecución de `scripts/review-p5.cjs` examinó las 38 rutas a 320, 426, 600, 960, 1280 y 1400 px: 228 estados, sin incidencias automáticas detectadas de desborde, foco o axe, con texto al 200 % y movimiento reducido. El script abre las hojas desde sus controles y utiliza navegación por historial para los demás estados. Las capturas posteriores a los cambios y el JSON de auditoría se conservan en [P5-visual-2026-12-29.zip](../evidencia/P5-visual-2026-12-29.zip); incluye capturas adicionales `A803-inicio` desde el resumen. La revisión visual se hizo por comparación de capturas, no mediante medición de coincidencia píxel a píxel.

La ejecución final de `npm run verify` pasó con 17 pruebas de contratos y 89 pruebas de navegador. Incluyó 152 auditorías automáticas de las 38 historias de P5 en ambos temas y dos anchos; también pasaron `npm run refs:check`, `npm run check` y `npm run format:check`. La selección y retirada de un archivo sintético, la recuperación de lectura incompleta, la opción de aviso, el selector de formato y el acceso a la tabla del gráfico con teclado se comprobaron en 426 y 1400 px.

El criterio de fase sobre suma y aislamiento se cubre solo con los valores sintéticos mostrados: no se verificó un cálculo general con redondeo ni autorización entre inquilinos contra un servicio. Las decisiones de redondeo, permisos, archivos, saldos, publicación y exportación reales son dependencias posteriores, no efectos de esta demostración.

Las pruebas de `tests/e2e/p5-utilities.spec.ts` y `tests/e2e/p5-water.spec.ts` comprueban los recorridos indicados en la tabla, estados erróneos y recuperación, la selección anidada con Escape y retorno de foco, así como descargas deshabilitadas. El acceso a Mi gestión desde la foto de A201 se comprobó en ambos tamaños. Las comparaciones visuales y estas pruebas no equivalen a validar pagos, publicación, permisos del servicio ni la interacción con lectores de pantalla reales.

## Control por vista

Cada fila resume el contraste de la versión actual en ambos formatos; los nombres corresponden a los archivos del ZIP de evidencia. Las acciones reales y los datos del servicio no se verificaron.

| Vista | Estado visual | Operación | Ruta anfitriona prevista | Ejecución |
| --- | --- | --- | --- | --- |
| [A801](../../REFERENCIAS.html#A801) | Servicios · Servicios | F039 | `/admin/servicios` | M: A801-426.png; E: A801-1400.png · Selector de inmueble, tarjetas, periodo y accesos; valores de ejemplo |
| [A802](../../REFERENCIAS.html#A802) | Registrar recibo · Nuevo recibo | F040 | `/admin/servicios` | M: A802-426.png; E: A802-1400.png · Selectores, importes, consumo y selección temporal de archivo |
| [A803](../../REFERENCIAS.html#A803) | Repartir agua · Repartir | F040 | `/admin/servicios` | M: A803-inicio-426.png; E: A803-inicio-1400.png · Hoja con participantes, método y cuota destacada; conserva el origen |
| [A804](../../REFERENCIAS.html#A804) | Elegir departamentos · Participantes | F040 | `/admin/servicios` | M: A804-426.png; E: A804-1400.png · Diálogo anidado, selección de cinco espacios y total ilustrativo |
| [A805](../../REFERENCIAS.html#A805) | Reparto por personas · Por personas | F040 | `/admin/servicios` | M: A805-426.png; E: A805-1400.png · Tarifa por persona, residentes y montos fijos por espacio |
| [A806](../../REFERENCIAS.html#A806) | Reparto por consumo · Por medidor | F040 | `/admin/servicios` | M: A806-426.png; E: A806-1400.png · Tarifa por consumo, lecturas y montos fijos por espacio |
| [A807](../../REFERENCIAS.html#A807) | Falta una lectura · Incompleto | F040 | `/admin/servicios` | M: A807-426.png; E: A807-1400.png · Lecturas, diferencia, aviso y recuperación con lectura de ejemplo |
| [A808](../../REFERENCIAS.html#A808) | Detalle del reparto · Detalle | F040 | `/admin/servicios` | M: A808-426.png; E: A808-1400.png · Detalle por espacio, total y aviso de diferencia ilustrativa |
| [A809](../../REFERENCIAS.html#A809) | Agua distribuida · Repartido | F040 | `/admin/servicios` | M: A809-426.png; E: A809-1400.png · Resultado centrado con aclaración de que no se publicó ni guardó |
| [A810](../../REFERENCIAS.html#A810) | Lectura de luz · Luz | F041 | `/admin/servicios` | M: A810-426.png; E: A810-1400.png · Periodo, lectura anterior, caso válido o menor, tarifa y archivo temporal |
| [A811](../../REFERENCIAS.html#A811) | Revisa la lectura · Lectura invalida | F041 | `/admin/servicios` | M: A811-426.png; E: A811-1400.png · Diálogo de lectura menor con contexto y salidas de corrección |
| [A812](../../REFERENCIAS.html#A812) | Luz del Dpto. 302 · Confirmar luz | F041 | `/admin/servicios` | M: A812-426.png; E: A812-1400.png · Resumen, fórmula y opción de aviso simulada sin envío |
| [A813](../../REFERENCIAS.html#A813) | Luz registrada · Luz registrada | F041 | `/admin/servicios` | M: A813-426.png; E: A813-1400.png · Resultado centrado y desglose de importes ilustrativos |
| [A814](../../REFERENCIAS.html#A814) | Gasto compartido · Comun | F042 | `/admin/servicios` | M: A814-426.png; E: A814-1400.png · Campos de gasto y cuota fija destacada por departamento |
| [A815](../../REFERENCIAS.html#A815) | Confirmar gasto · Distribuir comun | F042 | `/admin/servicios` | M: A815-426.png; E: A815-1400.png · Confirmación con detalle y opción de aviso simulada |
| [A816](../../REFERENCIAS.html#A816) | Historial de servicios · Historial | F039 | `/admin/servicios` | M: A816-426.png; E: A816-1400.png · Historial agrupado, selector de inmueble y salida a exportación |
| [A817](../../REFERENCIAS.html#A817) | Corregir reparto · Corregir | F043 | `/admin/servicios` | M: A817-426.png; E: A817-1400.png · Contexto del recibo, pagos de ejemplo y aviso de ajuste |
| [A818](../../REFERENCIAS.html#A818) | Confirmar ajuste · Ajuste | F043 | `/admin/servicios` | M: A818-426.png; E: A818-1400.png · Diferencia destacada, periodo y totales del ejemplo |
| [A819](../../REFERENCIAS.html#A819) | Consumos · Consumos | F044 | `/admin/servicios` | M: A819-426.png; E: A819-1400.png · Gráfico de agua, meses comparados y tabla accesible desplegable |
| [A820](../../REFERENCIAS.html#A820) | Configurar servicios · Ajustes | F045 | `/admin/servicios` | M: A820-426.png; E: A820-1400.png · Interruptores y selector de preferencias conservadas en memoria |
| [A821](../../REFERENCIAS.html#A821) | Residentes por espacio · Residentes | F040 | `/admin/servicios` | M: A821-426.png; E: A821-1400.png · Diálogo con residentes por espacio y validación del valor fijo |
| [A822](../../REFERENCIAS.html#A822) | Cambio de medidor · Medidor | F040 | `/admin/servicios` | M: A822-426.png; E: A822-1400.png · Fecha, lecturas y foto de ejemplo sin lectura ni envío |
| [A823](../../REFERENCIAS.html#A823) | Recibos · Recibos | F039 | `/admin/servicios` | M: A823-426.png; E: A823-1400.png · Filtros, recibos ilustrativos y selección temporal de archivos |
| [A824](../../REFERENCIAS.html#A824) | Recibo de agua · Agua PDF | F046 | `/admin/servicios` | M: A824-426.png; E: A824-1400.png · Vista previa de agua y descarga deshabilitada sin archivo |
| [A825](../../REFERENCIAS.html#A825) | Recibo de luz · Luz PDF | F046 | `/admin/servicios` | M: A825-426.png; E: A825-1400.png · Vista previa de luz y descarga deshabilitada sin archivo |
| [A826](../../REFERENCIAS.html#A826) | Consumos · Luz consumos | F044 | `/admin/servicios` | M: A826-426.png; E: A826-1400.png · Gráfico de luz, meses comparados y tabla accesible desplegable |
| [A827](../../REFERENCIAS.html#A827) | Revisar por persona · Revision personas | F040 | `/admin/servicios` | M: A827-426.png; E: A827-1400.png · Resumen por persona, total e indicación de base ilustrativa |
| [A828](../../REFERENCIAS.html#A828) | Revisar por consumo · Revision medidor | F040 | `/admin/servicios` | M: A828-426.png; E: A828-1400.png · Resumen por medidor, suma de lecturas y total ilustrativo |
| [A829](../../REFERENCIAS.html#A829) | Reparto guardado · Reparto alternativo | F040 | `/admin/servicios` | M: A829-426.png; E: A829-1400.png · Resultado alternativo centrado sin afirmar publicación real |
| [A830](../../REFERENCIAS.html#A830) | Exportar consumos · Informe | F047 | `/admin/servicios` | M: A830-426.png; E: A830-1400.png · Diálogo con servicios y formatos seleccionables; descarga deshabilitada |
| [I501](../../REFERENCIAS.html#I501) | Servicios · Servicios | F039 | `/mi/servicios` | M: I501-426.png; E: I501-1400.png · Resumen mensual, agua, luz, recibos y ejemplo sin recibos |
| [I502](../../REFERENCIAS.html#I502) | Detalle del agua · Agua | F086 | `/mi/servicios` | M: I502-426.png; E: I502-1400.png · Desglose de agua y fórmula destacada de ejemplo |
| [I503](../../REFERENCIAS.html#I503) | Recibo de agua · Recibo agua | F046 | `/mi/servicios` | M: I503-426.png; E: I503-1400.png · Vista previa de agua sin archivo descargable |
| [I504](../../REFERENCIAS.html#I504) | Detalle de la luz · Luz | F086 | `/mi/servicios` | M: I504-426.png; E: I504-1400.png · Lecturas y fórmula destacada de luz de ejemplo |
| [I505](../../REFERENCIAS.html#I505) | Recibo de luz · Recibo luz | F046 | `/mi/servicios` | M: I505-426.png; E: I505-1400.png · Vista previa de luz sin archivo descargable |
| [I506](../../REFERENCIAS.html#I506) | Consumos · Consumo agua | F044 | `/mi/servicios` | M: I506-426.png; E: I506-1400.png · Consumo de agua, comparación y tabla accesible desplegable |
| [I507](../../REFERENCIAS.html#I507) | Consumos · Consumo luz | F044 | `/mi/servicios` | M: I507-426.png; E: I507-1400.png · Consumo de luz, comparación y tabla accesible desplegable |
| [I508](../../REFERENCIAS.html#I508) | Servicios · Sin recibo | F046 | `/mi/servicios` | M: I508-426.png; E: I508-1400.png · Estado pendiente centrado y recuperación hacia historial |

## Referencias locales

[Índice de P5](P5.json) · [Galería](../../REFERENCIAS.html) · [Plan maestro](../../IMPLEMENTACION.md)

[Mapa de A08](../referencias/A08/A-08-00.png) · [Mapa de I05](../referencias/I05/I-05-00.png)

## Validación de recorridos

El estado de cada recorrido corresponde a los dos formatos. Anota la prueba y el resultado en la última columna. Registra cualquier paso que siga sin conectar.

| ID | Resultado esperado | Ruta del recorrido | Móvil | Escritorio | Evidencia |
| --- | --- | --- | --- | --- | --- |
| A02.03 | Gestión de servicios | A201 Foto de perfil → A202 Mi gestión → A801 Servicios | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts; foto y acceso de escritorio |
| A03.11 | Servicios y gastos | A304 Ficha → A801 Servicios → A814 Gasto común | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.01 | Registrar agua | A801 Servicios → A802 Recibo → A803 Repartir → A804 Participantes → A803 Volver | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.02 | Partes iguales | A803 Por igual → A808 Ver detalle → A809 Confirmar → A816 Historial | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.03 | Por residentes | A803 Personas → A805 Cálculo → A821 Residentes → A827 Revisar → A829 Confirmar | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.04 | Por consumo | A803 Consumo → A806 Lecturas → A828 Revisar → A829 Confirmar | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts; incluye A807 |
| A08.05 | Lectura incompleta | A806 Lecturas → A807 Diferencia → A806 Recalcular → A828 Revisar | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.06 | Registrar luz | A801 Servicios → A810 Lectura → A812 Cálculo → A813 Agregar → A701 Cobros | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.07 | Lectura menor | A810 Lectura → A811 Advertencia → A822 Medidor nuevo → A810 Actualizar | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.08 | Gasto común | A801 Servicios → A814 Importe → A815 Distribuir → A816 Historial | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.09 | Ajuste tras el pago | A816 Historial → A824 Recibo de agua → A817 Corregir → A818 Ajuste | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.10 | Archivos de luz | A801 Servicios → A823 Recibos → A825 Ver archivo → A826 Consumos | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.11 | Comparar y exportar | A801 Servicios → A819 Agua → A826 Luz → A830 Exportar | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A08.12 | Configurar servicios | A801 Servicios → A820 Preferencias → A801 Guardar | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| A13.13 | Ayuda sobre servicios | A1310 Ayuda → A803 Repartir agua | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| I02.05 | Revisar los servicios | I201 Agua → I502 Reparto → I503 Ver recibo | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-water.spec.ts |
| I02.06 | Consultar la luz | I201 Luz → I504 Lecturas → I505 Ver recibo | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| I05.01 | Abrir Servicios | I801 Perfil → I501 Servicios → I401 Total del mes | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| I05.02 | Revisar agua | I501 Agua → I502 Cálculo → I503 Recibo de agua | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| I05.04 | Revisar luz | I501 Luz → I504 Lecturas → I505 Recibo de luz | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| I05.05 | Comparar seis meses | I501 Consumos → I506 Agua del edificio → I507 Luz del 302 | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
| I05.06 | Sin recibo publicado | I508 Pendientes → I204 Historial → I501 Servicios | Pasó · ejemplo | Pasó · ejemplo | tests/e2e/p5-utilities.spec.ts |
