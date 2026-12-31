# Sistema de diseño y variantes

**BH-Lisenhold** · Arquitectura frontend · 05 / 14 · 28 de diciembre de 2026

## Identidad y jerarquía

El azul identifica la acción principal y el destino activo. En el área privada el fondo claro deja que destaquen los importes, documentos y alertas. En el catálogo, la superficie oscura enmarca fotografías y recorridos. La transparencia se reserva para controles sobre imágenes y navegación superpuesta que necesiten separar planos.

**Evidencia** equivale a valores de las fuentes gráficas conservadas o a elementos visibles. **Propuesta** equivale a decisiones de implementación. Una coordenada del lienzo no demuestra una medida física ni un punto de quiebre real.

## Color observado y nombres semánticos propuestos

Los valores proceden de las paletas de dibujo. Las fotografías, degradados y composiciones originales pueden contener otros tonos. El valor de una muestra frecuente en 02 no sustituye al token de intención.

| Alias propuesto | Claro A/I | Oscuro V | Uso |
| --- | --- | --- | --- |
| `text.primary` | `#13151A` | `#F9F9FC` | Título, monto y texto principal |
| `text.secondary` | `#5D6370` | `#BEBFC6` | Fecha, ayuda y contexto |
| `surface.canvas` | `#F6F8FC` | `#0C0C0E` | Fondo del área |
| `surface.raised` | `#FFFFFF` | `#18191D` | Tarjeta o panel |
| `surface.subtle` | `#F2F4F8` | `#232429` | Agrupación y opción secundaria |
| `border.subtle` | `#E2E6ED` | `#35363B` | Separador decorativo |
| `action.primary` | `#066BEE` | `#006BE8` | Fondo del botón principal |
| `action.onPrimary` | `#FFFFFF` | `#FFFFFF` | Etiqueta de botón principal |
| `action.link` | `#0253B8` | `#80BDFF` | Texto interactivo |
| `action.soft` | `#E5F1FF` | `#132D4A` | Fondo de acción suave |
| `success.text` | `#097452` | `#75E5A5` | Disponible, confirmado |
| `success.surface` | `#E3F8EF` | `#143628` | Resultado positivo |
| `warning.text` | `#95510A` | `#F6CD87` | Revisión, vencimiento próximo |
| `warning.surface` | `#FFF4DC` | `#362A1C` | Aviso |
| `danger.text` | `#B72D36` | `#FF9296` | Corrección o error |
| `danger.surface` | `#FFF0F1` | `#401F26` | Fondo de problema |
| `danger.action` | `#B72D36` | `#BA303E` | Acción destructiva con texto blanco |

### Contraste de los pares sólidos

Cálculo a partir de luminancia sRGB linealizada. Se divide la luminancia mayor más 0,05 entre la menor más 0,05. Como objetivo interno, buscar 4,5 a 1 para texto corriente y 3 a 1 para límites funcionales y foco. El cálculo no evalúa fotos, transparencia, foco real ni percepción en un equipo.

| Primer plano | Fondo | Claro | Oscuro |
| --- | --- | --- | --- |
| text.primary | surface.raised | 18,26 a 1 | 16,71 a 1 |
| text.secondary | surface.raised | 6,03 a 1 | 9,58 a 1 |
| action.onPrimary | action.primary | 4,83 a 1 | 4,92 a 1 |
| action.link | action.soft | 6,26 a 1 | 7,08 a 1 |
| success.text | success.surface | 5,22 a 1 | 8,51 a 1 |
| warning.text | warning.surface | 5,56 a 1 | 9,30 a 1 |
| danger.text | danger.surface | 5,52 a 1 | 6,80 a 1 |
| border.subtle | surface.raised | 1,25 a 1 | 1,46 a 1 |
| action.onPrimary | danger.action | 6,10 a 1 | 5,87 a 1 |

El borde tenue por sí solo distingue mal un control. Para campos y foco usar `border.control` con `#788294` en claro y `#878C99` en oscuro. Como opción de mayor contraste para el botón primario claro probar `#005BC9` con blanco. Bajo fotografías, colocar un disco sólido cuando el velo no alcance el contraste. Verificar estado, icono y texto juntos.

## Escalas y comportamiento

| Familia | Evidencia | Normalización propuesta en tokens |
| --- | --- | --- |
| Fuentes | El trazado solicita Inter 400 y 700. El motor reduce texto largo para ajustarlo. | Inter con alternativas de sistema. Rem relativo a preferencias. Permitir salto y altura automática. Evitar encoger el cuerpo para simular el PNG. |
| Texto | Los botones grandes suelen usar 17 y los compactos 15. Pesos y cifras distinguen importes. | caption 13/18, label 15/20, body 17/24, section 20/26, title 25/32, display 32/38, amount 40/48. Tamaño e interlínea en unidades de diseño. Cifras tabulares para comparar dinero. |
| Espaciado | Dentro de paneles hay menos distancia que entre grupos. | space.1–8 con 4, 8, 12, 16, 20, 24, 32 y 40. Separar etiqueta y campo 8, campos 16, secciones 24 o 32. |
| Forma | Botones en cápsula, tarjetas en torno a 23, hojas 30 y diálogos de 24 a 28. | radius.sm 12, md 16, card 24, sheet 30, pill 999. Borde fino 1. Evitar radios anidados iguales si hay relleno. |
| Profundidad | Sombra definida con desplazamiento vertical 4, desenfoque 18 y opacidad 0,09. El visitante dispone de velo #111114AA. | elevation.0 plano, 1 tarjeta contextual, 2 barra flotante, 3 diálogo con velo. En oscuro reforzar con superficie y borde. Sin sombras en cada fila. |
| Degradado | Portadas azules y oscurecimiento sobre fotos. | brand.hero de action.link a action.primary en superficies claras con texto legible. media.scrim de transparente a negro al 76 %. Si falta contraste usar sólido. |
| Tamaño táctil | Hay iconos interiores de 20 y cierres de diámetro visual pequeño. | Objetivo mínimo 44 × 44 y preferencia 48 para acciones frecuentes. Conservar margen entre controles. Etiquetar iconos sin texto. |
| Adaptación | Dos familias de lienzos. No hay medición de tablet. | compact < 600, medium 600–959, wide 960–1279, expanded desde 1280 px como hipótesis inicial. Ajustar por contenido. |
| Capas | Acción fija, navegación, hoja y visor. | base 0, sticky 10, navigation 20, backdrop 30, modal 40, anuncio accesible 50. Un solo propietario del foco. |

### Botones registrados por la fuente gráfica

Estas frecuencias cuentan llamadas de botón, incluidas varias dentro de la misma vista. No equivalen a la presencia de U03 por PNG. Se excluyen los originales sin traza.

| Tratamiento visto | Altos lógicos y repeticiones | Variante de U03 |
| --- | --- | --- |
| blue | 48 × 180, 49 × 10, 51 × 1, 52 × 844, 53 × 2 | Primario |
| soft | 44 × 55, 45 × 3, 46 × 111, 48 × 1, 52 × 213 | Suave |
| neutral | 44 × 2, 46 × 2, 47 × 10, 48 × 1, 51 × 1, 52 × 86 | Neutro |
| link | 46 × 700 | Enlace visual |
| red | 52 × 42 | Destructivo |

## Contrato de cada familia

El catálogo 06 → Componentes documenta las 49 familias de nivel 1, con sus propiedades, composición interna, tamaños, variantes, estados, dependencia, adaptación, referencias y accesibilidad. La hoja Referencias de 07 desglosa todas las presencias. Estos grupos organizan la biblioteca sin crear nuevas capas.

| Familia | Componentes y variantes que deben permanecer juntos |
| --- | --- |
| Base y lectura | U01 Icon, U02 Text, U03 Button, U04 IconButton, U05 Surface, U06 Badge, U07 Avatar, U08 Image, U09 ListRow, U10 KeyValue, U11 Divider |
| Respuesta y superficies temporales | U12 Alert, U13 ResultState, U14 Overlay, U39 Skeleton |
| Captura y selección | U15 FormField, U16 Input, U17 Select, U18 TextArea, U19 SearchField, U20 CodeInput, U21 Switch, U22 ChoiceRow, U23 SegmentedControl, U24 ChipGroup, U25 ActionMenu, U36 DatePicker, U37 TimePicker, U38 RangeField, U47 FilterPanel, U49 SelectableGrid |
| Archivos, datos y seguimiento | U26 FileRow, U27 DocumentPreview, U28 StepIndicator, U29 ProgressBar, U30 DonutChart, U31 BarChart, U32 Metric, U33 FormulaSummary, U34 Timeline, U41 ComparisonTable, U48 StatusTicket |
| Medios y QR | U35 PhotoStrip, U40 QrDisplay, U46 MediaGrid |
| Conversación y navegación | U42 ChatBubble, U43 MessageComposer, U44 NavigationBar, U45 PageHeader |

### Composición equivalente a propiedades de Figma

| Componente principal | Ejes y espacios | Regla de uso en BH-Lisenhold |
| --- | --- | --- |
| U03 Button | Variante, altura y estado. Texto, icono anterior opcional y progreso. | Registrar en A201E y Crear inmueble en A211 disparan intenciones desde contenedores distintos. El botón desconoce el esquema. |
| U05 Surface | Fondo, radio, elevación y relleno. Cabecera, cuerpo y pie opcionales. | B03 compone imagen, precio y acción. Separar el enlace de ficha del botón de guardado. |
| U14 Overlay | Hoja o diálogo, abierto u ocupado. Título, cuerpo dinámico y pie. | A803 y A808 comparten una pila de pasos. El formulario conserva el estado al cambiar el ancho. |
| U15 FormField | Requerido, inválido, solo lectura. Etiqueta y ayuda asociada al control. | Los mensajes hablan del dato concreto. Al enviar con errores, llevar el foco al primero y mantener valores válidos. |
| U12 Alert y U13 ResultState | Tono, mensaje, acción y urgencia. | Aviso en línea si se mantiene la tarea. Resultado cuando cambia la tarea. El error con recuperación no desaparece por tiempo. |
| U23 y U24 | Selección única, paneles o filtros acumulables. | El periodo es valor único. Un filtro permite revisión y eliminación. Las pestañas cambian de panel sin enviar datos. |
| U41 ComparisonTable | Cabecera, nombres de atributo y columnas. | V605–608 mantiene correspondencia entre inmueble e importe. Las listas de cobros se componen con filas cuando no hay comparación tabular real. |

Los estilos se resuelven desde `foundation.ts` hacia `semantic.ts` y finalmente `components.ts`. La capa CSS consume variables generadas o derivadas. Una modificación de marca pasa por el token semántico. El modo del área puede sobrescribirse en el límite de una previsualización.

## Iconos

El material de dibujo utiliza Lucide. Mantener el proveedor actual inicialmente y encapsularlo. Si se elige HugeIcons, cambiar el adaptador en un punto. La hoja Iconos de 06 identifica 181 glifos o equivalencias propuestas con sus alias. Un glifo parecido no basta para inferir la intención.

| Intención | Glifo actual de referencia | Presencia por PNG del glifo |
| --- | --- | --- |
| `inboxTray` | Inbox | 2 |
| `property` | Building2 | 229 |
| `home` | House | 299 |
| `inbox` | MessageSquare | 285 |
| `conversations` | MessagesSquare | 16 |
| `contact` | MessageCircle | 126 |
| `notifications` | Bell | 296 |
| `favorite` | Heart | 145 |
| `lease` | KeyRound | 149 |
| `publications` | Layers | 185 |
| `water` | Droplet | 91 |
| `power` | Zap | 44 |
| `payments` | Wallet | 305 |
| `visit` | CalendarDays | 269 |
| `maintenance` | Wrench | 250 |
| `reports` | ChartColumn | 178 |
| `profile` | UserRound | 33 |
| `residents` | Users | 187 |
| `security` | Lock | 129 |
| `search` | Search | 350 |
| `settings` | Settings | 178 |
| `tour` | Box | 69 |
| `qr` | QrCode | 27 |
| `location` | MapPin | 74 |

Para cambiar el icono de inmuebles, editar la entrada `property` en `src/shared/icons/registry.ts`. La barra lateral, la barra inferior, el menú rápido y los estados vacíos piden `property` mediante U01. Mantener `home` para Inicio. Si dos significados empiezan con el mismo dibujo, darles alias independientes. El adaptador valida el nombre y resuelve tamaño, tono y trazo. La etiqueta accesible se coloca en el control. El dibujo decorativo queda oculto al lector.

## Estados, movimiento y accesibilidad

| Elemento | Propuesta de transición | Salida accesible |
| --- | --- | --- |
| Botón o fila | Cambio de fondo al presionar durante 90 ms. Foco de 2 px con separación 2. | El foco permanece visible. El estado ocupado impide doble envío y conserva la etiqueta. |
| Hoja y diálogo | Entrada de 200 ms y salida de 150 ms. Velo gradual, recorrido corto. | Foco controlado, cierre visible, Escape, retorno al origen y alternativa a arrastrar. |
| Galería | Fundido de 160 ms entre fotos. Reservar dimensiones durante la carga. | Anunciar posición y ambiente, flechas y descripción. |
| Cambio de filtros | Realce de selección de 120 ms y resultado al aplicar. | Anunciar cantidad una vez estabilizada la búsqueda. |
| Cobro o reparto | Actualizar cifra tras respuesta. Marcar una vez el cambio confirmado. | Leer cifra final, unidad, periodo y estado. Evitar contar desde cero. |
| Recorrido 360° | Giro por acción explícita. Sin inicio automático. | Ambientes por botón, pausa, descripción V525 y fotos si falla. |

Duraciones y movimiento son propuestas. Respetar la preferencia del sistema y el ajuste A1309, I807–808 o V1002–1003. Con movimiento reducido suprimir traslación, zoom automático y destellos. Con texto ampliado permitir más líneas, reflujo y desplazamiento del cuerpo. Cobros pendientes, rechazados y confirmados siempre llevan texto, además de tono.

**Prueba de cambios globales.** Modificar en una rama el alias de inmueble y el color de enlace. Comparar A201, A203, A301, I201 y V401 en los dos formatos. La marca de inmuebles debe cambiar solo donde expresa ese concepto. El enlace debe conservar legibilidad en los dos temas. Revisar la ampliación al 200 % y el recorrido con teclado.

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
