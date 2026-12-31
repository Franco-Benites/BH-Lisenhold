# Instrucciones para desarrollar BH-Lisenhold

## Estado de partida

Lee [IMPLEMENTACION.md](IMPLEMENTACION.md), [el estado actual](docs/IMPLEMENTATION_STATUS.md), [la guía de arquitectura](FRONTEND_ARCHITECTURE.md) y el archivo de la fase activa. Al recibir el encargo de implementación completa, continúa desde la primera fase incompleta hasta P9. Al pasar los criterios de una fase, inicia la siguiente en la misma sesión. Respeta el alcance y las instrucciones explícitas del propietario.

## Secuencia recomendada

1. Inspecciona el árbol del repositorio y los cambios locales. Conserva el trabajo ajeno. Utiliza npm y el lockfile. Sigue los contratos en el código si una propuesta antigua difiere del proyecto.
2. Revisa el JSON de la fase activa en `docs/fases`. Usa `npm run refs -- A305` con el ID correspondiente para localizar la operación y las imágenes. Abre cada par y el mapa. Consulta `docs/frontend/08-Funcionalidades-y-Flujos.md` para el recorrido. Distingue entre etiqueta, intención y efecto real.
3. Prueba primero un recorrido de principio a fin y su recuperación. Implementa por operación y añade piezas compartidas cuando exista un consumidor. Evita crear las 198 carpetas o un archivo por PNG.
4. Las demostraciones de `src/app/studio` se dejan aisladas. Al incorporar producto, conserva el laboratorio en una ruta de desarrollo o en Storybook y revisa los destinos de las pruebas. No reutilices como lógica definitiva el cálculo de ejemplo, la selección de horarios o los datos simulados.
5. Al terminar cada bloque, registra vistas, pruebas ejecutadas, fallos, adaptadores pendientes y decisiones en la fase correspondiente y en el estado. Deja el siguiente paso exacto antes de terminar la sesión. No marques un recorrido completo si sale hacia una fase sin integrar.

## Límites

- `src/app` compone las rutas de Next.js. Los archivos `page.tsx` y `layout.tsx` delegan en `src/areas/{admin,tenant,visitor}`. Conserva `/admin/acceso`, `/mi/acceso` y `/studio`. Usa `src/features/<dominio>/<intención>` para la tarea, `src/entities` para lecturas comunes y `src/shared` para piezas independientes del negocio.
- Una página puede coordinar funciones por ID y resultado. Evita importaciones entre áreas o entre funciones hermanas. Las entidades consumen la capa compartida. La interfaz compartida no consulta la sesión ni conoce al propietario.
- Centraliza esquema, borrador, pasos, validación, llamadas, errores, reintentos y confirmaciones por operación. Cambiar el disparador o el ancho no crea otra operación. Evita dos formularios activos ocultos por CSS.
- Usa `src/shared/icons/registry.ts` para alias. Renderiza con U01. Los valores visuales parten de `src/shared/tokens`. Crea una historia por variante útil y prueba ambos temas. Reutiliza el menú accesible y Overlay cuando correspondan.
- Mantén los importes en céntimos, la interfaz en español peruano y los horarios de visita en America/Lima. Usa etiquetas completas y alcance inferior en móvil. Prueba teclado, movimiento reducido y texto ampliado.
- Separa cuenta de espacio, titular y estancia. Los permisos efectivos y el alcance de cada documento deben verificarse en el servicio. Cuando falte backend, usa un adaptador de demostración explícito y datos sintéticos. Evita guardar contraseñas, tokens, adjuntos o borradores privados en almacenamiento persistente.
- Los PNG de referencia son material interno. No servirlos desde la carpeta pública ni colocarlos como captura de una pantalla funcional. Las cuatro fotografías de ejemplo ya están preparadas en `public/casa-grau`.

## Validación de cambios

Al abrir el proyecto comprueba `npm run refs:check`. Ejecuta `npm run check` durante el trabajo y `npm run format:check` y `npm run verify` para el cierre de fase. Si cambian formularios, incluye un caso erróneo y recuperación. Si cambian sesiones, prueba dos pestañas y dos estancias sucesivas. Sigue [la estrategia de pruebas](docs/TESTING.md). Reporta distinciones entre verificación automatizada, revisión visual y pruebas todavía pendientes.
