# BH-Lisenhold · Implementación del frontend completo

Descomprime el paquete y abre la carpeta `bh-lisenhold` como proyecto en Codex. La raíz contiene `package.json`, `AGENTS.md`, este archivo y la [galería de referencias](REFERENCIAS.html). Conserva las carpetas de imágenes junto al proyecto. Esta guía también se entrega por separado para leerla antes de abrir el ZIP.

## Instrucción para Codex

> Lee AGENTS.md e IMPLEMENTACION.md y revisa docs/IMPLEMENTATION_STATUS.md. Implementa en el repositorio todo el frontend pendiente, desde la primera fase incompleta hasta P9. Conserva P0 y P1. Abre los dos PNG de cada vista y el mapa de su módulo. Programa, prueba y documenta cada recorrido en móvil y escritorio. Continúa a la fase siguiente al pasar sus criterios, sin pedir confirmación entre fases. Antes de terminar cada sesión, deja anotados el avance real y el siguiente paso exacto.

Para retomar en una sesión nueva basta con repetir la instrucción. Si el propietario pide expresamente una tarea acotada, respeta ese alcance. El archivo conserva el contexto entre sesiones. El agente necesita una sesión de ejecución activa para seguir programando.

## Punto de partida

La entrega inicial incluye la base P0, Storybook y 54 vistas de P1 con datos simulados. **Quedan 446 vistas de P2 a P9** al preparar esta guía. Sigue desde el [estado actualizado](docs/IMPLEMENTATION_STATUS.md). Si el código ya avanzó, compara los cambios con las pruebas y actualiza el registro antes de continuar.

1. Lee [las reglas del proyecto](AGENTS.md), [la arquitectura](FRONTEND_ARCHITECTURE.md) y [el plan de implementación](docs/frontend/13-Plan-de-Implementacion.md). Revisa los cambios locales sin descartarlos.
2. Abre el documento de la fase activa en la tabla y su JSON contiguo. Por ejemplo, [P2.json](docs/fases/P2.json) reúne los controles, las acciones por vista, las rutas propuestas, las piezas que se incorporan y los recorridos que ya se podrán comprobar.
3. Ejecuta el trabajo en bloques que se puedan probar de principio a fin. Implementa el primer bloque en esa misma sesión. Mantén una lista breve de incidencias reales y continúa con las tareas independientes cuando una dependa de un servicio externo.

## Orden y criterios de aceptación

La columna de recorridos cuenta cada flujo una vez, en la fase en la que ya están previstas todas sus vistas. Un mismo flujo puede cruzar módulos y perfiles. El inventario indica alcance previsto. El resultado de las pruebas se registra aparte.

| Fase y control | Módulos | Vistas | Recorridos | Prueba decisiva |
| --- | --- | ---: | ---: | --- |
| [P0 · Base](docs/fases/PHASE-00.md) | Comunes | 0 | 0 | Temas, iconos, teclado, foco y componentes en Storybook. Las cuatro muestras son ejemplos. |
| [P1 · Acceso](docs/fases/PHASE-01.md) | A01, A13, I01, I08, I09 | 54 | 24 | Clave inválida, activación, sesión vencida, salida en dos pestañas y cambio de estancia. |
| [P2 · Inmuebles](docs/fases/PHASE-02.md) | A02–A04 | 48 | 33 | Alta desde tres accesos, número repetido, reintento sin duplicar, bloqueo y vuelta al filtro. |
| [P3 · Contratos](docs/fases/PHASE-03.md) | A05, A06, I03 | 48 | 32 | Impedir fechas superpuestas. Tras A518 verificar I905, rotación del acceso y aislamiento de documentos. |
| [P4 · Cobros](docs/fases/PHASE-04.md) | A07, I02, I04 | 51 | 38 | Enviar, observar, corregir y confirmar una vez. Probar adjunto inválido, fallo incierto y pago parcial. |
| [P5 · Servicios](docs/fases/PHASE-05.md) | A08, I05 | 38 | 22 | Dividir por partes iguales, personas y consumo. Verificar lecturas faltantes, redondeo exacto y privacidad. |
| [P6 · Comunicación](docs/fases/PHASE-06.md) | A09, I06, I07 | 42 | 36 | Reintentar sin duplicar, restringir conversaciones y resolver una incidencia desde ambos perfiles. |
| [P7 · Catálogo](docs/fases/PHASE-07.md) | A10, V01–V06, V10 | 126 | 80 | Comparar A1007 y V401 sin mutaciones desde la vista previa. Probar QR, pausa, GPS denegado, recorrido fallido y borrado selectivo. |
| [P8 · Visitas](docs/fases/PHASE-08.md) | A11, V07–V09 | 81 | 61 | Solicitar el mismo turno dos veces, comprobar una sola confirmación. Probar cambio, vencimiento, visita virtual y retiro pendiente. |
| [P9 · Reportes](docs/fases/PHASE-09.md) | A12 | 12 | 13 | Conciliar gastos, importes y periodos, restringir exportaciones y auditar los 339 recorridos. |
| **Total** | **32 módulos** | **500** | **339** | **500 diseños de móvil y 500 de escritorio.** |

## Cómo trabajar con las imágenes

Abre `REFERENCIAS.html` en el navegador tras descomprimir el ZIP. Funciona sin conexión. Filtra por perfil, módulo o fase. Escribe un ID, una operación o parte del título. Pulsa cada imagen para ampliarla y usa los enlaces de los recorridos para saltar entre estados.

- **Para cada tarea**, consulta la guía del perfil, el mapa del módulo y los dos PNG del estado exacto. Los originales están en [docs/referencias](docs/referencias/README.md). Usa [el índice](docs/referencias/indice.json) o el comando de consulta para localizar solo el bloque en curso. Leer una ficha de texto por sí sola deja pendiente la revisión de las imágenes.
- **Ejemplo de alta** · [A305 móvil](docs/referencias/A03/A305M.png), [A305 escritorio](docs/referencias/A03/A305E.png), [mapa A03](docs/referencias/A03/A-03-00.png) y [guía del administrador](docs/referencias/guias/A-00-00.png). El sufijo M indica móvil y E escritorio. Un ID puede ser un paso, un diálogo o un estado de una ruta existente.
- **Jerarquía** · Respeta el diseño vigente del par y adapta su presentación al ancho. Consulta [los flujos](docs/frontend/08-Funcionalidades-y-Flujos.md) para el comportamiento y [rutas y permisos](docs/frontend/11-Rutas-y-Permisos.md) para el acceso. Ante un conflicto, preserva privacidad y accesibilidad y documenta la decisión con el ID afectado.
- **Imágenes del producto** · Los mockups, mapas y guías son especificaciones internas. Mantén `docs/archivo-visual` como contexto histórico. Evita servir estas carpetas, usar imágenes de pantalla como fondos o incorporar referencias al paquete público. Usa las fotos de muestra de `public/casa-grau` para la demo e identifica las fotos o panorámicas originales que falten.

## Primer bloque de P2

Comienza con [A211](REFERENCIAS.html#A211) → [A305](REFERENCIAS.html#A305) → [A306](REFERENCIAS.html#A306) → [A307](REFERENCIAS.html#A307) → [A405](REFERENCIAS.html#A405). Abre el registro de inmueble F010 también desde A201 → A203 y desde A301. Comparte validación, borrador, confirmación y manejo de errores. Al regresar, conserva la búsqueda y los filtros del origen. Verifica el resultado en la lista y evita un segundo registro ante doble pulsación o reintento.

Revisa `src/areas/Portal.tsx` y `src/areas/Private.tsx` para conectar la navegación. Sustituye cada aviso provisional de fase por su destino al integrarlo. Continúa por el resto de [P2](docs/fases/PHASE-02.md). Cuando un destino dependa de una fase posterior, registra el enlace pendiente y vuelve a probarlo al incorporar esa fase.

## Reglas de construcción

- Preserva Next.js, React, TypeScript, npm y el archivo de bloqueo. Delega rutas desde `src/app` a las áreas de administración, inquilino y visitante. Reutiliza `src/shared/ui`, `src/entities` y `src/features`. Antes de crear variantes, consulta [la matriz](docs/frontend/07-Matriz-de-Reutilizacion.xlsx) y el código ya existente.
- Mantén el tema claro en los portales privados y el oscuro en catálogo y vista previa. Respeta jerarquía, medidas, iconos, tipografía y estados. En móvil coloca acciones frecuentes al alcance del pulgar y comprueba teclado virtual y área segura. En escritorio usa el espacio adicional para navegación, tablas y paneles según el PNG. Conserva los datos al cambiar de tamaño.
- Añade historias para componentes y variantes, incluidas carga, vacío, error y recuperación cuando correspondan. Prueba foco visible, navegación sin ratón, tamaño de texto ampliado y movimiento reducido. Mantén la información disponible sin depender del color o la animación.
- Usa español peruano, importes en céntimos de sol y zona `America/Lima`. Separa cuenta de espacio, titular y estancia. La cuenta sobrevive al cambio de inquilino. Los comprobantes, documentos y conversaciones pertenecen solo a la estancia autorizada.
- El alcance es el frontend. Encapsula los servicios ausentes en adaptadores de prueba con datos sintéticos consistentes entre roles. Describe los contratos necesarios para el servidor. No publiques el sitio, envíes mensajes externos ni proceses pagos reales. Registra validación remota de permisos y concurrencia como pendientes hasta disponer del servicio.

## Comandos desde la raíz

Con Node.js 24 y npm, prepara el entorno la primera vez. Las consultas de referencias funcionan con Node sin instalar dependencias adicionales.

```sh
npm ci
npx playwright install chromium
npm run refs:check
npm run refs -- P2
npm run refs -- F010
npm run refs -- A02.08
npm run refs -- A305
npm run studio
```

Abre [la aplicación](http://127.0.0.1:3000), [el laboratorio](http://127.0.0.1:3000/studio) o [Storybook](http://127.0.0.1:6006). Para validar, detén los servidores que ocupan los puertos de prueba y sigue [la guía de pruebas](docs/TESTING.md).

```sh
npm run check
npm run format:check
npm run verify
npm run review
```

`refs:check` comprueba integridad de archivos y relaciones del inventario. `verify` ejecuta tipos, pruebas de contrato, compilaciones de aplicación, Storybook y demos, y pruebas de navegador. El comparador `review` cubre inicialmente P1. Amplía las pruebas y el comparador a cada fase nueva. Una compilación correcta por sí sola deja pendiente la comparación visual.

## Cierre y continuidad

1. **Por vista** · Captura la interfaz ejecutada a 426 × 923 y 1400 × 880 píxeles CSS. Compárala con ambos PNG a igual escala. Corrige recortes, navegación, acciones, capas, textos y estados. Comprueba también 320, 600, 960 y 1280 px de ancho. Registra por separado evidencia móvil y escritorio.
2. **Por recorrido** · Sigue [la secuencia de IDs](docs/fases/recorridos.json) desde su entrada real. Comprueba éxito y recuperación, retroceso, recarga, permisos y duplicación según corresponda. Añade pruebas reproducibles en `tests`. Distingue comportamiento simulado de integración remota.
3. **Por fase** · Actualiza la tabla de vistas y la de recorridos en el documento de fase. En las columnas de móvil y escritorio indica el resultado y en evidencia anota prueba, captura o incidencia. Ejecuta las validaciones. Corrige regresiones. Cuando la fase cumpla sus criterios, actualiza el estado y empieza la siguiente en la misma sesión si queda capacidad.
4. **Al interrumpir** · Escribe en [el estado](docs/IMPLEMENTATION_STATUS.md) la fase activa, el último bloque verificado, las pruebas con resultado, incidencias, archivos modificados y la próxima acción concreta. Conserva lo que siga sin validar como pendiente. Al retomar, lee ese registro y comprueba el código actual.
5. **Al cerrar P9** · Cruza 500 pares, 339 recorridos y los tres perfiles con las evidencias. Revisa los enlaces provisionales, destinos sin conectar y contratos simulados. Informa qué funciona, qué se probó y qué sigue dependiendo del backend o de dispositivos reales. Si quedan recorridos sin comprobar, identifica sus IDs y continúa con ellos antes de declarar completo el frontend.
