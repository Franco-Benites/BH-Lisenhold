# Estado del análisis, cobertura y decisiones pendientes

**BH-Lisenhold** · Arquitectura frontend · 14 / 14 · 28 de diciembre de 2026

## Cierre del inventario

**Se abrieron los siete ZIP y las 45 imágenes individuales identificadas del proyecto y sus referencias.** Se cruzaron con las representaciones de trabajo conservadas. No quedaron archivos identificados inaccesibles ni parejas sin revisar. No hace falta volver a proporcionar un archivo de este conjunto.

Los porcentajes describen el conjunto disponible. No prueban la existencia de archivos borrados o fuera del contexto, la exactitud de toda interpretación visual, las acciones de un prototipo ni la corrección de una implementación.

## Cobertura verificable

| Control | Resultado | Cobertura | Fuente de comprobación |
| --- | --- | --- | --- |
| Paquetes abiertos | 7 de 7 | 100 % | 02 · Paquetes. Lectura y comprobación de los miembros al extraer. |
| Referencias de entrega | 1 122 de 1 122 | 100 % | 02 · Archivos. Contiene 1 077 miembros de ZIP, 35 PNG y 10 WebP individuales. |
| Contenidos únicos de entrega | 1 052 de 1 052 | 100 % | 70 copias por SHA-256. El primer ID se mantiene como referencia. |
| Registros del espacio de trabajo | 1 162 de 1 162 | 100 % | 02 · Trabajo. Incluye 1 117 copias y 45 contenidos adicionales. |
| Todos los registros | 2 284 de 2 284 | 100 % | 1 097 únicos y 1 187 repeticiones. Las copias se reúnen por contenido. |
| Contenidos únicos abiertos y revisados por lotes | 1 097 de 1 097 | 100 % | 38 lotes. Cada contenido se decodificó y se revisó en láminas a escala. |
| Parejas de pantalla | 500 de 500 | 100 % | 02 · Vistas y Adaptación. 1 000 referencias funcionales, 998 contenidos distintos. |
| Vista con traza de dibujo | 978 de 1 000 | 97,80 % | 02 · Controles y Detalle visual. No hay traza para 22 usos de imagen original. |
| Coincidencia de píxeles entre trazado y PNG | 977 de 978 | 99,90 % | Comparación sobre la imagen completa. I903E se revisó por separado. |
| Original gráfico coincidente sin trazado | 22 de 22 | 100 % | Verificación de igualdad de archivo y captura de elementos por lectura visual. |
| Coincidencia técnica por cualquiera de los dos métodos | 999 de 1 000 | 99,90 % | La excepción es I903E. La cobertura visual y la igualdad técnica son mediciones distintas. |
| Mapas y guías vigentes | 35 de 35 | 100 % | 32 mapas y tres guías. 139 miniaturas identificadas. |
| Secuencias registradas | 339 de 339 | 100 % | 08 y 02 · Vistas. Cada ID de vista interviene al menos una vez. |
| Pares con propietario funcional | 500 de 500 | 100 % | Asignación analítica, una F principal por par. |
| Pruebas de producto en ejecución | Fuera de alcance | No aplica | Se documentaron casos de aceptación. No hay implementación en esta entrega. |

### Cómo se distribuyen las repeticiones

- Dos pares de archivos A1007 y V401 representan dos repeticiones binarias, una por formato. Ambos roles conservan su contexto.
- Las versiones V2 repiten nueve archivos de las entregas por rol. V2-02-03 se conserva como antecedente único. Las siete láminas V1 son diferentes.
- Los ZIP de mapas aportan 25 repeticiones. Los PNG sueltos aportan otras 34. El PNG X46 es una versión previa adicional. Las diez referencias externas se cuentan como material de estilo.
- Los 45 contenidos de trabajo adicionales son pruebas y representaciones de revisión. Una reducción con diferente hash no implica otra pantalla funcional.

## Registro acumulativo por lote

La unidad en esta tabla es el **contenido binario distinto**. En los primeros 32 lotes, Usos incluye las dos representaciones de cada vista. Dos usos V401 se acreditan como contenidos únicos al lote A10 por el orden del inventario. En los lotes Z se examinan guías, antecedentes, referencias y pruebas adicionales sin crear componentes funcionales nuevos. Las copias de los paquetes y del espacio de trabajo están conciliadas arriba.

Las columnas Piezas y F son el acumulado de familias identificadas en las pantallas procesadas, con la clasificación final aplicada a cada lote. Piezas excluye nivel 4. Las dos columnas suman 198 al cierre. La columna Pendientes señala contenidos únicos pendientes en ese punto.

| Lote | Alcance | Usos | Únicos del lote | Revisados | Pendientes | Piezas | F | Cobertura |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| A01 | Acceso y recuperación | 16 | 16 | 16 | 1081 | 12 | 4 | 1,46 % |
| A02 | Inicio y acciones rápidas | 24 | 24 | 40 | 1057 | 36 | 9 | 3,65 % |
| A03 | Gestión de inmuebles | 28 | 28 | 68 | 1029 | 40 | 13 | 6,20 % |
| A04 | Espacios y disponibilidad | 44 | 44 | 112 | 985 | 46 | 18 | 10,21 % |
| A05 | Alquileres y contratos | 50 | 50 | 162 | 935 | 51 | 26 | 14,77 % |
| A06 | Inquilinos y credenciales | 36 | 36 | 198 | 899 | 52 | 32 | 18,05 % |
| A07 | Cobros y comprobantes | 56 | 56 | 254 | 843 | 56 | 38 | 23,15 % |
| A08 | Agua, luz y gastos comunes | 60 | 60 | 314 | 783 | 58 | 47 | 28,62 % |
| A09 | Chat y mantenimiento | 42 | 42 | 356 | 741 | 62 | 55 | 32,45 % |
| A10 | Publicaciones y catálogo | 46 | 46 | 402 | 695 | 67 | 61 | 36,65 % |
| A11 | Agenda de visitas | 32 | 32 | 434 | 663 | 69 | 68 | 39,56 % |
| A12 | Gastos y reportes | 24 | 24 | 458 | 639 | 69 | 71 | 41,75 % |
| A13 | Ajustes y seguridad | 42 | 42 | 500 | 597 | 69 | 81 | 45,58 % |
| I01 | Primer ingreso y recuperación | 16 | 16 | 516 | 581 | 69 | 81 | 47,04 % |
| I02 | Inicio y avisos | 10 | 10 | 526 | 571 | 72 | 82 | 47,95 % |
| I03 | Alquiler y contrato | 10 | 10 | 536 | 561 | 73 | 83 | 48,86 % |
| I04 | Pagos y comprobantes | 36 | 36 | 572 | 525 | 73 | 86 | 52,14 % |
| I05 | Agua, luz y consumos | 16 | 16 | 588 | 509 | 74 | 87 | 53,60 % |
| I06 | Mensajes y adjuntos | 18 | 18 | 606 | 491 | 74 | 87 | 55,24 % |
| I07 | Ayuda y mantenimiento | 24 | 24 | 630 | 467 | 74 | 87 | 57,43 % |
| I08 | Perfil y preferencias | 20 | 20 | 650 | 447 | 74 | 87 | 59,25 % |
| I09 | Sesiones y fin de estancia | 14 | 14 | 664 | 433 | 75 | 88 | 60,53 % |
| V01 | Acceso por QR y catálogo | 22 | 22 | 686 | 411 | 77 | 90 | 62,53 % |
| V02 | Búsqueda y filtros | 32 | 32 | 718 | 379 | 78 | 91 | 65,45 % |
| V03 | Mapa y ubicación | 24 | 24 | 742 | 355 | 81 | 94 | 67,64 % |
| V04 | Detalles del alquiler | 24 | 22 | 764 | 333 | 81 | 95 | 69,64 % |
| V05 | Fotos y recorrido 360° | 50 | 50 | 814 | 283 | 84 | 97 | 74,20 % |
| V06 | Guardados y comparación | 32 | 32 | 846 | 251 | 85 | 100 | 77,12 % |
| V07 | Consultas y alertas | 36 | 36 | 882 | 215 | 85 | 103 | 80,40 % |
| V08 | Solicitud de visita | 42 | 42 | 924 | 173 | 85 | 104 | 84,23 % |
| V09 | Seguimiento de visitas | 52 | 52 | 976 | 121 | 85 | 110 | 88,97 % |
| V10 | Ayuda y accesibilidad | 22 | 22 | 998 | 99 | 86 | 112 | 90,98 % |
| ZA | Mapas y guía de A | — | 14 | 1012 | 85 | 86 | 112 | 92,25 % |
| ZI | Mapas y guía de I | — | 10 | 1022 | 75 | 86 | 112 | 93,16 % |
| ZR | Referencias de estilo | — | 10 | 1032 | 65 | 86 | 112 | 94,07 % |
| ZV | Mapas y guía de V, V1 y una V2 distinta | — | 19 | 1051 | 46 | 86 | 112 | 95,81 % |
| ZW | Representaciones internas | — | 45 | 1096 | 1 | 86 | 112 | 99,91 % |
| ZX | PNG anterior de Lucía | — | 1 | 1097 | 0 | 86 | 112 | 100,00 % |

## Evidencia retenida y límites de lectura

El inventario incluye ruta original de archivo y huella SHA-256, dimensiones y cuatro colores frecuentes de una muestra RGB. Las copias exactas se vinculan a una referencia. Los archivos internos llevan código W. Los paneles de láminas se localizan por posición y los mosaicos auxiliares se asocian por similitud. 02 → Paneles recoge 248 referencias de lectura, incluidas guías y correspondencias de revisión. No son 248 pantallas adicionales.

La revisión visual por lotes se hizo con representaciones reducidas, cotejo de la fuente cuando existe y análisis de elementos originales. No se efectuó una transcripción manual a tamaño real de cada píxel o palabra. Una fila puede ser informativa, una pestaña puede actuar como filtro y una etiqueta dibujada no prueba un destino. Los estados deducidos de contexto y las decisiones técnicas deben verificarse con el equipo.

**Excepción I903E.** La reconstrucción difiere en el 2,24 % de los píxeles con una diferencia superior a cuatro niveles en algún canal RGB. En particular, el equipo actual se ilustra con un monitor en la entrega y con un teléfono en la fuente disponible. Se tomó el monitor del PNG como referencia. No se atribuyen todas las variaciones del dibujo a ese glifo.

La comparación de pares conserva las diferencias literales y las familias visuales. La cifra de presencia por componente se calcula una vez por PNG de uso funcional. La clasificación de un bloque como reutilizable es una inferencia. Las dependencias son una propuesta mínima que debe revisarse al materializar la pieza. Ninguna fórmula mide precisión de UX o exhaustividad de interacciones invisibles.

## Decisiones todavía abiertas

| Antes de | Decisión | Recomendación inicial | Por qué importa |
| --- | --- | --- | --- |
| P0 | Tecnología y bibliotecas | Validar TSX, opciones de caché y formularios con el equipo. Mantener contratos independientes de proveedor. | El material no contiene una decisión de framework. |
| P0 | Iconos y texto ampliado | Mantener Lucide mediante registro semántico. Verificar con usuarios el tamaño y contraste. | El nombre de un icono externo es un detalle de adaptación. |
| P1 | Sesión, recuperación e instalación | Acordar duración, reautenticación, revocación y datos permitidos sin conexión. | Las pantallas muestran los efectos y omiten el protocolo. |
| P2 | Nuevo inmueble y botón contextual | Conectar A301 y A304E a F010. Reanudar si ya está activo. | El mapa explicita otros accesos. |
| P3 | Cierre y renovación de estancia | Confirmar relación entre renovación, liquidación y vigencia de acceso. | Evitar exponer datos de otra persona. |
| P4 | Cobro frente a pago | Distinguir generar deuda y registrar abono en A203. Acordar límites, formatos y política para efectivo. | A714 presupone dinero recibido. Una opción de medio no define el documento exigido. |
| P5 | Céntimos, diferencias y ocupación parcial | Acordar redondeo, lectura incompleta, fechas de corte y revisión de A808. | Los ejemplos de reparto son exactos y no resuelven todos los periodos. |
| P6 | Canal de actualización | Empezar con revalidación. Confirmar luego si se justifica entrega en tiempo real. | Las imágenes no especifican transporte. |
| P7 | Vista previa y precisión pública | Usar tema público en la vista previa real. Confirmar dirección visible y política de guardados. | A1019 y V101 difieren. |
| P8 | Turnos y seguimiento | Acordar caducidad, validación del correo, concurrencia y datos de encuentro. | Enviar solicitud es anterior a la confirmación. |
| P9 | Conciliación y exportaciones | Acordar periodo contable, correcciones, columnas y formatos. | El total del tablero debe poder explicarse con el informe. |

## Cómo continuar con una versión posterior

1. Añadir cada fuente con paquete, ruta, dimensiones y hash. Buscar primero coincidencia de contenido. Mantener la procedencia incluso cuando sea copia.
2. Si cambia el diseño y se conserva la intención, versionar el par original. Separar paneles compuestos y comprobar que existe contraparte de formato.
3. Revisar campos, controles, estados, entradas y salidas. Decidir si merece un nuevo ID de funcionalidad o una variante del existente.
4. Recalcular presencias, fórmulas y orígenes por operación. Cada total por perfiles debe coincidir con el total por formatos. Actualizar los enlaces de flujos y las pruebas de fase.
5. Conservar un registro de excepción si la fuente reconstruida difiere del PNG entregado. Identificar por nombre cualquier archivo no disponible y dejar el porcentaje con su denominador explícito.

**Resultado de esta entrega.** Cero archivos identificados pendientes, cero inaccesibles y una discrepancia técnica registrada. Se entregan documentación y matrices. No se incluyen los ZIP originales, código de producto ni nuevos diseños.

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md)
