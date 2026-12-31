# Auditoría de los diseños y sus versiones

**BH-Lisenhold** · Arquitectura frontend · 01 / 14 · 28 de diciembre de 2026

## Resultado para decidir antes de programar

Los paquetes por perfil contienen **500 pares de vistas**, con 250 del administrador, 82 del inquilino y 168 del visitante. Cada par representa un estado o presentación. Una sola operación puede ocupar varios pares. Los 32 módulos de las guías describen 339 recorridos y 846 pasos entre vistas, incluidos retornos y repeticiones.

La decisión más rentable es **centralizar cada tarea con su estado**. La bienvenida A211 y el registro rápido A203 llevan al mismo formulario A305. Conservar el usuario del espacio al cambiar de inquilino requiere el cuidado inverso. La misma ficha del departamento puede seguir visible en administración, pero los datos privados de la estancia que terminó deben dejar de estar disponibles.

### Cómo interpretar la evidencia

- **Observación**. Imagen, etiqueta, color, paso de una guía o coincidencia comprobada. Se puede buscar por ID en 02. A305M indica administrador, módulo 03, vista 05, móvil. E indica escritorio. I y V identifican inquilino y visitante. Los rangos son inclusivos.
- **Inferencia**. Un conjunto de dibujos se interpreta como la misma pieza o intención. Por ejemplo, las fichas de comprobantes muestran el mismo tipo de documento. Una etiqueta o un icono por sí solos no demuestran que se pueda pulsar.
- **Propuesta**. Nombres, rutas, niveles, eventos, tamaños normalizados, reglas de acceso, prioridades y comportamiento en ejecución. Son decisiones revisables para la primera implementación. Los PNG no incluyen una aplicación en funcionamiento.

## Qué se abrió y qué se contó

| Paquete | Imágenes | Aporte al análisis |
| --- | --- | --- |
| BH-Lisenhold-Administrador.zip | 514 | 500 pantallas, 13 mapas y guía |
| BH-Lisenhold-Inquilino.zip | 174 | 164 pantallas, 9 mapas y guía |
| BH-Lisenhold-Visitante.zip | 347 | 336 pantallas, 10 mapas y guía |
| BH-Lisenhold-Interfaces-V2.zip | 10 | 10 antecedentes. Nueve coinciden con imágenes por perfil |
| BH-Lisenhold-Mockups.zip | 7 | 7 láminas compuestas, 18 paneles |
| BH-Lisenhold-Mapas-Administrador.zip | 14 | Redistribuye los mapas y la guía de administración |
| BH-Lisenhold-Mapas-Visitante.zip | 11 | Redistribuye los mapas y la guía del visitante |

Los ZIP aportan 1 077 referencias. Se suman 35 PNG individuales y diez referencias de estilo en WebP. En total, 1 122 registros de entrega, 1 052 contenidos distintos y 70 repeticiones exactas. El material de trabajo añade 1 162 referencias, 45 de ellas distintas de todo lo anterior. Los 2 284 registros se reducen a 1 097 archivos únicos por SHA-256.

**Método.** Se inventariaron los nombres originales, se leyeron los miembros de los siete archivos y se decodificó cada imagen de contenido único. Se usaron láminas de revisión a escala por lote, dimensiones, color y comparación con la fuente gráfica disponible. Se cotejaron las vistas construidas por dibujo con la salida guardada. Los controles se extrajeron del primer plano y se complementaron por lectura visual en las imágenes originales. Se desglosaron paneles, miniaturas y recorridos de las láminas. Se conservó la ruta de cada copia.

El texto de 02 procede de las etiquetas recuperadas y puede omitir fragmentos de las imágenes. En los 22 originales sin traza de dibujo se anotaron acciones y familias visibles. Las celdas de traza vacías señalan falta de esa medición. En imágenes con superposición, el fondo del par se documenta aparte. El archivo 14 da denominadores y excepciones.

### Qué versión guió la decisión

Se privilegia el paquete completo de cada perfil para fijar los estados y sus nombres. Se utiliza su guía para la secuencia y la imagen para resolver el aspecto. La cronología por sí sola no prueba aprobación del producto. La precedencia es una convención de este análisis.

| Referencia | Observación | Decisión propuesta |
| --- | --- | --- |
| V1-01-01 a V1-07-07 | Los 18 paneles incluyen resumen, alta compacta, acceso, reparto, consulta, QR y visita virtual. El catálogo inicial es claro y WhatsApp destaca en la ficha. | Conservar las tareas. Utilizar el desglose posterior y la ficha oscura con visita y contacto separados. |
| V2-02-03 | El inicio del inquilino incorpora el detalle de agua. I201E e I502E distribuyen los conceptos entre dos contextos. | Reutilizar el desglose bajo demanda. Evitar hacer dos cálculos de la cuota. |
| X46 y V1-02-02 | El primer móvil dificulta leer el vencimiento. Hay otra composición del mismo resumen. | Garantizar que fecha y saldo soporten texto ampliado. |
| W0908 y W0909 frente a V109 | Los borradores muestran la lista tras leer el código. La pareja vigente identifica el QR antes de abrirlo. | Resolver el destino de catálogo o de anuncio una sola vez y definir una salida para código inválido. |
| R28–R37 | Referencias de estilo con controles de red social y diseños de otros productos dentro del encuadre. | Tomar jerarquía y alcance inferior. Excluir botones de la red social, reacciones y contadores. |
| A1007M/E y V401M/E | Ambos pares son idénticos byte por byte por dispositivo. Son 1 000 usos y 998 imágenes de pantalla distintas. | Una ficha pública y un modo de vista previa sin efectos reales. Mantener los dos perfiles en la matriz. |
| A1019 frente a V101 | La vista de catálogo desde administración es clara. La portada del visitante usa superficies oscuras. | Delimitar catálogo de gestión y previsualización pública. Esta última debe reproducir el tema del visitante. |
| I903E | La imagen final conserva el monitor en Este dispositivo. La fuente gráfica disponible vuelve a dibujar un teléfono. | Dar prioridad al PNG y obtener el dispositivo actual de los datos de sesión. |
| I901–903 | El equipo activo depende del formato del ejemplo. | Evitar una regla que asuma que escritorio equivale al equipo actual. |

## Comparación por módulo

**Pares** cuenta estados móviles con su equivalente de escritorio. Las tres columnas siguientes pueden solaparse. **Captura** indica al menos un campo, código, opción, rango, fecha u hora. **Búsqueda** incluye campo de búsqueda, panel de filtros o rango. **Hoja** cuenta una superposición adaptada. Las agrupaciones son inferencias sobre evidencia visual.

| ID | Módulo | Pares | Captura | Búsqueda | Hoja | Flujos | Operaciones |
| --- | --- | --- | --- | --- | --- | --- | --- |
| A01 | Acceso y recuperación | 8 | 5 | 0 | 0 | 7 | F001, F002, F003, F004 |
| A02 | Inicio y acciones rápidas | 12 | 3 | 2 | 3 | 16 | F005, F006, F007, F008, F009 |
| A03 | Gestión de inmuebles | 14 | 3 | 1 | 5 | 12 | F010, F011, F012, F013 |
| A04 | Espacios y disponibilidad | 22 | 12 | 1 | 4 | 13 | F014, F015, F016, F017, F018 |
| A05 | Alquileres y contratos | 25 | 13 | 2 | 5 | 11 | F019, F020, F021, F022, F023, F024, F025, F026 |
| A06 | Inquilinos y credenciales | 18 | 6 | 1 | 3 | 12 | F027, F028, F029, F030, F031, F032 |
| A07 | Cobros y comprobantes | 28 | 13 | 3 | 10 | 13 | F033, F034, F035, F036, F037, F038 |
| A08 | Agua, luz y gastos comunes | 30 | 16 | 0 | 10 | 12 | F039, F040, F041, F042, F043, F044, F045, F046, F047 |
| A09 | Chat y mantenimiento | 21 | 10 | 3 | 4 | 11 | F048, F049, F050, F051, F052, F053, F054, F087 |
| A10 | Publicaciones y catálogo | 23 | 9 | 2 | 8 | 12 | F055, F056, F057, F058, F059, F060 |
| A11 | Agenda de visitas | 16 | 11 | 0 | 6 | 10 | F061, F062, F063, F064, F065, F066, F067 |
| A12 | Gastos y reportes | 12 | 3 | 1 | 3 | 9 | F068, F069, F070 |
| A13 | Ajustes y seguridad | 21 | 11 | 1 | 5 | 17 | F071, F072, F073, F074, F075, F076, F077, F078, F079, F080 |
| I01 | Primer ingreso y recuperación | 8 | 7 | 0 | 0 | 6 | F001, F002 |
| I02 | Inicio y avisos | 5 | 0 | 0 | 0 | 9 | F004, F008, F081 |
| I03 | Alquiler y contrato | 5 | 0 | 0 | 0 | 7 | F021, F081, F082 |
| I04 | Pagos y comprobantes | 18 | 3 | 0 | 7 | 10 | F036, F081, F083, F084, F085 |
| I05 | Agua, luz y consumos | 8 | 0 | 0 | 0 | 7 | F039, F044, F046, F086 |
| I06 | Mensajes y adjuntos | 9 | 3 | 1 | 3 | 7 | F048, F049, F050, F054 |
| I07 | Ayuda y mantenimiento | 12 | 3 | 2 | 1 | 8 | F052, F077, F087 |
| I08 | Perfil y preferencias | 10 | 4 | 0 | 1 | 8 | F071, F073, F074, F076 |
| I09 | Sesiones y fin de estancia | 7 | 0 | 0 | 2 | 7 | F003, F075, F079, F082, F088 |
| V01 | Acceso por QR y catálogo | 11 | 0 | 10 | 1 | 11 | F004, F060, F089, F090 |
| V02 | Búsqueda y filtros | 16 | 5 | 15 | 8 | 14 | F060, F091 |
| V03 | Mapa y ubicación | 12 | 0 | 9 | 3 | 9 | F092, F093, F094 |
| V04 | Detalles del alquiler | 12 | 4 | 11 | 1 | 12 | F057, F095 |
| V05 | Fotos y recorrido 360° | 25 | 1 | 0 | 4 | 12 | F096, F097 |
| V06 | Guardados y comparación | 16 | 2 | 9 | 7 | 10 | F058, F098, F099, F100 |
| V07 | Consultas y alertas | 18 | 8 | 12 | 6 | 12 | F101, F102, F103 |
| V08 | Solicitud de visita | 21 | 10 | 12 | 9 | 11 | F104 |
| V09 | Seguimiento de visitas | 26 | 9 | 16 | 10 | 14 | F065, F105, F106, F107, F108, F109, F110 |
| V10 | Ayuda y accesibilidad | 11 | 4 | 9 | 2 | 10 | F076, F077, F080, F111, F112 |

## Hallazgos que cambian el diseño técnico

| Evidencia | Lectura | Decisión y prueba de aceptación |
| --- | --- | --- |
| A201M/E, A209–212 | Con S/ 12 600 de S/ 15 000 se muestra 84 %. La ocupación es otra métrica, 12 de 15. | Cada resumen lleva periodo y unidad. Cambiar periodo actualiza ambos. Ocultar importes debe alcanzar el texto accesible. |
| A301, A304 y A401–404 | Una misma numeración de puerta puede repetirse en distintos inmuebles. Se combinan tarjetas, ocupación y disponibilidad. | Usar identidad de inmueble y espacio. Una unidad libre puede estar bloqueada o fuera de publicación. |
| A203, A211, A304E, A305–307 | El alta de inmueble tiene varias entradas y dos pasos. La barra contextual puede seguir ofreciendo Nuevo inmueble durante el alta. | Una operación F010. Si ya está abierta, recuperar el borrador y evitar otro formulario. |
| A515–518, A523–525, I905 | El identificador olivos302 permanece cuando termina el acceso. | Separar cuenta, espacio, persona y estancia. Probar cambio de inquilino en dos pestañas y acceso por enlace anterior. |
| I404–413 y A707–713 | Subir un archivo, verificar el abono y abrir una constancia tienen efectos diferentes. | Compartir el resumen de evidencia y el visor. Nadie puede confirmar su propio comprobante desde el portal de inquilino. |
| A803, A808–809 e I502 | Hay confirmación tanto en el reparto como en el detalle. El recibo corresponde al edificio y la cuota a la estancia. | Una sola confirmación efectiva con desglose previo y suma exacta. El inquilino ve su cálculo sin la lista de vecinos. |
| I201 y A707 | La referencia del cobro suma S/ 1 200 de renta, S/ 48 de agua y S/ 62 de luz. | Conciliar total, conceptos, periodo y saldo en una lectura común. Revisar S/ 1 310 tanto al enviar como al aplicar. |
| A901–921, I601–609 y V701–708 | Conversación interna con adjuntos y contacto externo del visitante se parecen. | Compartir identidad visual y canal. Mantener separado el historial privado. Abrir WhatsApp tampoco acredita un envío. |
| V301–306 y V512–519, V525 | Hay denegación de ubicación, fallo del recorrido y alternativas. | Cargar mapa y recorrido cuando se abran. La lista, las fotos y la descripción deben seguir disponibles. |
| V801, V805, V808–811 y V903 | Solicitar visita precede a los datos. El envío real sucede en revisión y requiere confirmación del propietario. | Rotular Continuar en el selector. Diferenciar solicitud recibida, turno ocupado y visita confirmada. |
| V1004–1005 | Borrar historial conserva guardados y visitas. | Separar almacenamiento por finalidad y comprobar que el borrado respeta el alcance indicado. |

## Familias y límites del recuento

| Familia propuesta | PNG con presencia | Ejemplos auditables | Uso compartido |
| --- | --- | --- | --- |
| Button | 960 | A1001M, A1001E, I101M, I101E, V1001M, V1001E | Dispara una acción |
| ListRow | 494 | A1001M, A1001E, I201M, I201E, V1001M, V1001E | Une rótulo y dato o destino |
| Badge | 233 | A1001M, A1001E, I201M, I201E, V1003M, V1003E | Muestra una condición |
| Alert | 426 | A1003M, A1003E, I101M, I101E, V1003M, V1003E | Explica una condición en contexto |
| ResultState | 136 | A1009M, A1009E, I107M, I107E, V1009M, V1009E | Explica resultado o ausencia |
| Overlay | 262 | A1010M, A1010E, I404M, I404E, V1005M, V1005E | Interrumpe para una tarea |
| FormField | 240 | A1004M, A1004E, I101M, I101E, V1007M, V1007E | Asocia etiqueta, entrada y ayuda |
| Select | 98 | A1106M, A1106E, I108M, I108E, V205M, V205E | Elige una opción |
| SegmentedControl | 137 | A1001M, A1001E, I201M, I201E, V1002M, V1002E | Cambia vista o valor |
| ActionMenu | 84 | A1005M, A1005E, I406M, I406E, V1001M, V1001E | Agrupa destinos o fuentes |
| SearchField | 145 | A1019M, A1007E, I605M, I605E, V1001M, V1001E | Captura consulta |
| FilterPanel | 18 | A1209M, A1209E, V205M, V205E | Combina criterios de consulta |
| NavigationBar | 349 | A201M, A1001E, I201M, I201E, V1001E | Ordena destinos principales |
| ListingCard | 58 | A1001M, A1001E, V101M, V101E | Resume un anuncio en una colección |
| ComparisonTable | 8 | V606M, V606E | Compara atributos por columna |
| FileRow | 92 | A1022M, A1022E, I302M, I302E | Resume un adjunto |
| DocumentPreview | 22 | A1212M, A1212E, I302M, I302E | Permite inspeccionar documento |
| MessageComposer | 18 | A902M, A901E, I601M, I601E | Redacta y envía |
| Skeleton | 2 | V108M, V108E | Anticipa contenido |
| QrDisplay | 10 | A1010M, A1010E, V109M, V109E | Presenta código compartible |

La cantidad de apariciones representa **presencia por vista y dispositivo**, con una marca por componente. Tres tarjetas en el mismo PNG suman una presencia de esa familia. Para las llamadas de dibujo repetidas se dispone de la hoja Detalle visual. Las guías y copias no crean nuevos usos. Los componentes de nivel 4 identifican al responsable principal del estado, aunque una pantalla incluya accesos a otras operaciones.

De 198 unidades propuestas, 34 tienen presencia en los tres perfiles y 52 en dos. La matriz registra 518 etiquetas distintas de botón o acción directa. La misma palabra puede significar cosas diferentes. Los controles de menú, pestañas, filas, iconos y alertas se consultan también en 02. Un sistema general de tablas de datos con paginación, un centro de avisos efímeros global o un editor universal de formularios no quedan justificados por este material.

**Para rastrear una conclusión**, buscar la vista en 02 → Vistas, contrastar ambos formatos en Adaptación y Controles, localizar el PNG en Archivos y seguir el ID de operación en 06 → Operaciones y 08. En 07 → Referencias están los usos completos del componente, incluso cuando la celda de la matriz muestra ejemplos.

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
