# Arquitectura responsive y continuidad de estado

**BH-Lisenhold** · Arquitectura frontend · 09 / 14 · 28 de diciembre de 2026

## Punto de partida

Hay 500 pares y ninguna vista de los tres paquetes quedó sin contraparte. El lienzo habitual de móvil es de 426 × 923 unidades lógicas exportadas al doble. En escritorio se usan 1 400 × 880 a escala 1,2. Son dimensiones de referencia. El navegador debe responder al espacio disponible.

| PNG en píxeles | Usos | Formato y excepciones |
| --- | --- | --- |
| 852 × 1846 | 498 | Móvil habitual |
| 1680 × 1056 | 494 | Escritorio habitual |
| 1585 × 992 | 1 | V501E |
| 934 × 1684 | 1 | V512M |
| 1586 × 992 | 5 | I601E, A201E, A1007E, V401E, A707E |
| 852 × 1847 | 1 | V101M |

## Cómo se adapta cada pareja

02 → Adaptación compara botones y campos por par. Que una etiqueta aparezca en un solo formato puede significar que el otro usa un icono, un menú o un contexto diferente. La tabla siguiente clasifica el patrón predominante por par. Una hoja, por ejemplo, puede alojar un formulario o una galería.

| Móvil | Escritorio | Pares | Técnica | Comportamiento propuesto |
| --- | --- | --- | --- | --- |
| Portada y panel | Foto y columna de acceso | 19 | CSS y orden de lectura | Mismos campos, reubicar ilustración. Mantener desafío por sesión. |
| Lista o resumen | Rejilla y subpaneles | 7 | Vistas de presentación | Separar presentaciones y compartir consulta, identidad y selección. |
| Hoja inferior | Diálogo centrado | 131 | Variante de Overlay | Conservar formulario, foco y borrador al cambiar el contenedor. |
| Una columna | Contexto y detalle | 282 | Composición con CSS | Mantener el contenido central y añadir contexto mediante composición. |
| Inicio con navegación | Navegación y paneles | 13 | Contenedor de área | Resumir en móvil, mantener selección y navegación contextual. |
| Conversación | Hilo y panel de contexto | 6 | Composición del hilo | Un hilo, un borrador. Mover archivos y búsqueda a panel. |
| Foto y acción inferior | Galería y resumen lateral | 4 | Composición de ficha | Proyección pública común. Mover precio y franja de horarios. |
| Lista con miniaturas | Rejilla de anuncios | 9 | Rejilla y variante de tarjeta | Cambiar tarjeta, conservar filtros, resultado y favoritos. |
| Cámara y guía | Escáner y panel | 2 | Adaptador de cámara y panel | Alternativa por código o enlace. Permiso bajo demanda. |
| Mapa y tarjeta inferior | Lista junto al mapa | 6 | Dos presentaciones sincronizadas | Compartir zona y selección. Dar acceso por lista. |
| Mosaico móvil | Mosaico amplio | 5 | CSS de rejilla | Refluir sin perder filtro ni posición. |
| Foto vertical | Visor panorámico | 11 | Visor adaptable | Conservar índice y zoom en el mismo visor. |
| Escena vertical | Escena panorámica | 5 | Visor y controles alternativos | Recolocar puntos y controles sin reiniciar la escena. |

### Reparto entre perfiles

| Patrón móvil | Administrador | Inquilino | Visitante | Ejemplos de pares |
| --- | --- | --- | --- | --- |
| Portada y panel | 8 | 11 | 0 | A101, I101 |
| Lista o resumen | 5 | 2 | 0 | A201, I201 |
| Hoja inferior | 66 | 14 | 51 | A202, I404, V102 |
| Una columna | 157 | 48 | 77 | A204, I202, V104 |
| Inicio con navegación | 9 | 4 | 0 | A209, I401 |
| Conversación | 3 | 3 | 0 | A902, I601 |
| Foto y acción inferior | 1 | 0 | 3 | A1007, V401 |
| Lista con miniaturas | 1 | 0 | 8 | A1019, V101 |
| Cámara y guía | 0 | 0 | 2 | V109 |
| Mapa y tarjeta inferior | 0 | 0 | 6 | V301 |
| Mosaico móvil | 0 | 0 | 5 | V501 |
| Foto vertical | 0 | 0 | 11 | V503 |
| Escena vertical | 0 | 0 | 5 | V512 |

### Decisiones por contexto

| Referencias | Reutilización | Presentación móvil | Presentación amplia |
| --- | --- | --- | --- |
| A201, A301 | Periodo, selección, importes, búsqueda y ocupación | Barra inferior con registro rápido, segmentos y tarjetas | Barra lateral, acciones superiores y simultaneidad de métricas |
| A304, A401–404 | Estado por unidad y filtro | Rejilla flexible y ficha sucesiva | Rejilla y panel de contexto. Misma clave de selección |
| A305–307, A503–509 | Un esquema, un borrador, una operación | Formulario apilado, avance al pie | Campos agrupados con contexto de la cartera |
| A707, I408–411 | Visor y estado del archivo | Previsualización antes del envío o revisión | Documento junto al importe e historial según permiso |
| A803, A808 | Método y cálculo en una instancia | Hoja inferior, detalle como paso | Diálogo con el mismo paso e importe |
| I201, I301 | Saldo y datos de la estancia | Importe y acción de comprobante, contacto secundario | Importes y avisos o ficha y contrato simultáneos |
| A902, I601 | Conversación, adjuntos, borrador | Hilo y compositor sobre el teclado | Hilo con panel auxiliar, sin otra suscripción |
| V101, V301 | Resultado, selección y filtros de zona | Lista o mapa con tarjeta inferior | Lista y mapa coordinados |
| V401, V402, V403 | Ficha y disponibilidad | Imagen destacada, precio y botón inferior | Galería, resumen y turnos en lateral |
| V501, V512–519, V525 | Ambiente, índice, descripción y permisos | Controles al alcance inferior y salida visual | Miniaturas y navegación lateral o por teclado |
| V605–608 | Misma matriz de comparación | Cabeceras asociadas y desplazamiento si hace falta | Columnas alineadas con etiquetas visibles |
| V801–821 | Mismo turno y borrador | Selección en pasos, revisión antes de enviar | Espacio para resumen persistente y formulario |

### Cuándo cambiar solo CSS

1. Si el orden de lectura y el conjunto de datos se conservan, usar reflujo o rejilla del contenedor.
2. Si la función es la misma y varía la forma de una pieza, elegir una variante pequeña. Es el caso de B03 ListingCard.
3. Si hay dos estructuras de interacción, compartir modelo y consultas y cambiar el presentador. Ejemplos claros son el mapa y el panel de cartera. Mantener un solo formulario activo y un único árbol enfocable.
4. Si cambia la navegación persistente, usar el contenedor del área. El ancho no añade permisos ni selecciona un dispositivo de sesión.

## Contrato de superposición

De los 131 pares con hoja y diálogo, 66 corresponden a administración, 14 al inquilino y 51 al visitante. U14 recibe título, cierre, cuerpo y pie. La operación superior conserva los datos. Un cambio de tamaño solo mueve la superficie. Si cambia el árbol visual, recuperar el campo activo y la posición del cursor. Mientras esté abierto, excluir el fondo de la interacción.

En móvil anclar al borde inferior con margen de zona segura, título y cierre visibles, cuerpo desplazable y pie que se adapte al teclado. En escritorio limitar ancho a 550–572 px para las tareas breves y permitir una página para los procesos largos. Atrás cierra el paso abierto antes de abandonar la ruta. En enlace directo, ofrecer un destino de retorno propio del área. Confirmar el descarte únicamente si hay cambios que se perderían.

## Pruebas antes de fijar los puntos de quiebre

| Ancho de prueba | Qué revisar |
| --- | --- |
| 320, 360, 390 y 426 px | Etiquetas peruanas completas, teclado, botones inferiores, foco y textos largos. |
| 599, 600 y 768 px | Cambio de columnas sin mover el foco ni duplicar consultas. |
| 959, 960 y 1 024 px | Transición hoja y diálogo. La navegación deja espacio para el contenido. |
| 1 279, 1 280, 1 400 y 1 600 px | Ancho máximo, paneles laterales, filtros, tablas y avisos. |

Probar en vertical y horizontal, con teclado físico, pantalla táctil, texto al 200 % y movimiento reducido. Ensayar cambios durante un adjunto, el reparto de agua, el envío de un comprobante y la selección de un turno. No se dispone de prototipos de tablet ni de una aplicación ejecutable. Estos son objetivos de verificación.

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
