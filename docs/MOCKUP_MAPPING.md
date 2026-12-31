# Mapa de referencias

La [galería](../REFERENCIAS.html) y el [índice visual](referencias/README.md) enlazan los 500 pares de P1 a P9. Las cuatro muestras del laboratorio P0 se detallan a continuación. La carpeta de referencias es privada al repositorio. Las imágenes se copiaron directamente de los paquetes por rol y se contrastaron con sus huellas del inventario.

| Referencia | Qué prueba hoy | Qué queda pendiente |
| --- | --- | --- |
| A305 | Campos, validación de ejemplo y ayuda en línea | Registro real, tipo, portada y recuperación de F010 en P2 |
| I404 | Importe, teclado, foco, revisión y persistencia del borrador al rotar | Elección real del método, adjunto, envío y corrección de F084 en P4 |
| A803 | Importe y vista previa para cinco cuotas iguales | Decisiones de redondeo y cálculo por personas o consumo de F040 en P5 |
| V401 | Galería, disponibilidad, favorito efímero, tema oscuro y selección de horario | Catálogo publicado en P7 y envío de visitas en P8 |

Los casos se inspiran en las referencias. P0 compone piezas públicas para probarlas de manera aislada. Los datos de ejemplo, textos abreviados y controles de laboratorio no establecen reglas funcionales definitivas.

## Cómo resolver un identificador

1. Localiza `A101` en [P1.json](fases/P1.json). `A` indica administrador, `I` inquilino y `V` visitante.
2. Compara `A101M.png` y `A101E.png` en la carpeta A01. La guía de ese bloque usa `A-01-00.png`.
3. Consulta el ID de función y sus flujos en [08](frontend/08-Funcionalidades-y-Flujos.md). Aplica el alcance propuesto en [11](frontend/11-Rutas-y-Permisos.md).
4. La [matriz de reutilización](frontend/07-Matriz-de-Reutilizacion.xlsx) indica las piezas propuestas. Revisa qué existe realmente consultando la biblioteca.

Los tres perfiles están disponibles localmente. [El manifiesto](referencias/archivos.json) registra la procedencia y las huellas de cada original. Las imágenes de `archivo-visual` se conservan como contexto y no sustituyen los pares vigentes. En I903E se toma como referencia el monitor de la entrega. La condición de dispositivo actual se resolverá con datos de sesión.
