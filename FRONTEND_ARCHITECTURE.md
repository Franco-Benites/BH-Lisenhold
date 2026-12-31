# Guía de arquitectura frontend para el repositorio

**BH-Lisenhold** · Arquitectura frontend · Guía de repositorio · 28 de diciembre de 2026

## Estado de este repositorio

La base incluye P0 y P1 con adaptador simulado. Lee [AGENTS.md](AGENTS.md), el [plan de ejecución](IMPLEMENTACION.md), el [estado actual](docs/IMPLEMENTATION_STATUS.md) y [la entrega de P1](docs/P1.md). La base usa Next.js con App Router, React y TypeScript. El laboratorio de componentes se abre en `/studio`. La raíz permite escoger el rol privado. Los ejemplos son demostraciones en memoria. El adaptador de iconos usa HugeIcons con el vocabulario de la matriz.

Las rutas funcionales que siguen son previsiones para las fases futuras. El documento original sirve de criterio de organización. En caso de discrepancia sobre lo que existe, consultar el repositorio y [el estado de ejecución](docs/IMPLEMENTATION_STATUS.md).

## Decisión de proyecto

Una PWA modular con tres áreas, operaciones por dominio y un único sistema de diseño. Mantener por separado contexto de navegación, identidad del recurso y comportamiento de la acción. La misma operación se puede iniciar desde varias páginas y presentarse en varios formatos.

Esta guía está pensada para la raíz del repositorio. Los documentos numerados pueden permanecer junto a esta guía o guardarse en `docs/frontend/` al incorporarlos al proyecto. Los identificadores son referencias de diseño. Las rutas de negocio son propuestas. El proyecto ya utiliza TSX.

## Dónde hacer un cambio

| Necesidad | Primer archivo o directorio a revisar | Regla |
| --- | --- | --- |
| Cambiar el icono de inmuebles | `src/shared/icons/registry.ts` | Modificar `property`. No buscar y reemplazar dibujos por pantalla. |
| Ajustar el azul o un radio | `src/shared/tokens/semantic.ts` o `components.ts` | Revisar ambos temas y sus estados. |
| Cambiar un botón o una hoja | `src/shared/ui/Button.tsx` o `Overlay.tsx` | Mantener una API visual sin reglas de alquiler. |
| Cambiar la barra de administración | `src/areas/admin/components/AdminChrome.tsx` | Compartir destinos con AdminBottomNavigation. |
| Incorporar una página de inquilino | `src/areas/tenant/pages/` y `src/areas/tenant/routes.ts` | Exigir estancia vigente para datos privados. |
| Cambiar el formulario de inmueble | `src/features/property/register-property/RegisterProperty.tsx` | F010 es dueña de A305–307 independientemente del disparador. |
| Cambiar la ficha pública | `src/features/listing/listing-detail/ListingDetail.tsx` | F057 usa proyección pública en A1007 y V401. La vista previa no realiza cambios. |
| Mostrar evidencia de pago | `src/entities/billing/ui/ProofSummary.tsx` | B07 sirve a envío y revisión. Los comandos siguen separados. |
| Cambiar el reparto de agua | `src/features/utility/distribute-water/` | F040 controla revisión. I502 explica la cuota confirmada. |
| Cambiar una visita | `src/features/visit/schedule-visit/` o `src/features/visit/review-visit/` | Solicitud del visitante y respuesta del propietario son operaciones distintas. |

## Reglas de trabajo para personas y agentes

1. **Buscar antes de crear.** Identificar el par móvil y escritorio en 02, la intención F en 06, usos y acciones en 07 y el recorrido en 08. Si los archivos no están en el repositorio, respetar estos límites hasta recuperar las referencias.
2. **Dependencia descendente.** La raíz compone áreas. Cada área importa interfaces públicas de operaciones, entidades y piezas globales. Las operaciones usan entidades y globales. Las entidades usan globales. Prohibir importaciones entre áreas y entre operaciones hermanas. Coordinar pasos desde la página por ID o resultado.
3. **Un dueño por tarea.** Juntar formulario, esquema, estado de carga, servicio, error, confirmación y éxito. Inyectar origen y contexto. Los botones pueden variar. Sin duplicación por móvil, escritorio o punto de entrada.
4. **Alcance mínimo.** Mantener local lo único, en el área lo propio del rol, en el dominio lo reutilizado y en shared lo que ignore el negocio. No crear archivos vacíos por anticipación.
5. **Una sola fuente para iconos y tokens.** Sin importar proveedores de iconos desde páginas. Aplicar el tema claro privado y oscuro público mediante alias de color. Una previsualización pública debe reflejar la experiencia del visitante.
6. **Estado por naturaleza.** Datos del servidor en consultas acotadas. Borradores en la operación. Selección reproducible en la ruta. Sesión y preferencias en proveedores. No replicar saldos o cuotas en almacenes paralelos.
7. **Protección por estancia.** Cuenta de espacio, persona, contrato y estancia son identidades distintas. Al finalizar o cambiar titular, purgar estado privado y revalidar el acceso. Verificar permisos también en el servicio.
8. **Dinero y eventos.** Dinero en céntimos, soles en interfaz y horarios de Lima. Una evidencia enviada sigue pendiente. Verificar resultado antes de repetir un abono, reparto o solicitud.
9. **Accesibilidad desde el primer cambio.** Acción principal alcanzable, foco restaurado, navegación por teclado, errores asociados al campo, estado textual y alternativas a cámara, ubicación y 360°. Mantener el borrador al cambiar el ancho.
10. **Cierre.** Cubrir éxito, fallo y cancelación. Revisar los consumidores afectados, ambos formatos y un contexto sin acceso. Registrar nuevas rutas y variantes. Las prioridades P0–P9 expresan orden de incorporación.

## Primer recorrido de implementación

Mantener los fundamentos de P0 y el acceso de P1. Continuar con A211 → A305 → A306 → A307 → A405. Conectar A201 → A203 al mismo flujo. Añadir la entrada desde Inmuebles y probar que una interrupción de red no crea dos registros. Este recorrido comprueba las reglas de composición antes de ampliar la aplicación.

## Directorio de entregables

| Archivo en el paquete | Para qué sirve |
| --- | --- |
| [01-Auditoria-de-Mockups.md](docs/frontend/01-Auditoria-de-Mockups.md) | Versiones, hallazgos y justificación visual. |
| [02-Inventario-de-Pantallas.xlsx](docs/frontend/02-Inventario-de-Pantallas.xlsx) | 500 pares, 1 000 registros de controles entre ambos formatos, datos de archivos, paneles y copias. |
| [03-Arquitectura-Frontend.md](docs/frontend/03-Arquitectura-Frontend.md) | Decisiones, modelo de dominio y fuentes de verdad. |
| [04-Estructura-de-Carpetas.md](docs/frontend/04-Estructura-de-Carpetas.md) | Ubicaciones para áreas, piezas y tareas. |
| [05-Design-System.md](docs/frontend/05-Design-System.md) | Tokens, contraste, componentes, iconos y movimiento. |
| [06-Catalogo-de-Componentes.xlsx](docs/frontend/06-Catalogo-de-Componentes.xlsx) | 198 unidades, 112 operaciones y 181 alias de iconos. |
| [07-Matriz-de-Reutilizacion.xlsx](docs/frontend/07-Matriz-de-Reutilizacion.xlsx) | Presencias verificables, referencias y acciones por origen. |
| [08-Funcionalidades-y-Flujos.md](docs/frontend/08-Funcionalidades-y-Flujos.md) | 339 secuencias y contratos de coordinación. |
| [09-Arquitectura-Responsive.md](docs/frontend/09-Arquitectura-Responsive.md) | Estrategia por par y pruebas de continuidad. |
| [10-Mapa-de-Dependencias.md](docs/frontend/10-Mapa-de-Dependencias.md) | Diez diagramas Mermaid y límites de importación. |
| [11-Rutas-y-Permisos.md](docs/frontend/11-Rutas-y-Permisos.md) | Rutas anfitrionas y alcance por recurso. |
| [12-Convenciones-de-Desarrollo.md](docs/frontend/12-Convenciones-de-Desarrollo.md) | Convenciones, errores y lista de revisión. |
| [13-Plan-de-Implementacion.md](docs/frontend/13-Plan-de-Implementacion.md) | Fases, dependencias y criterios de salida. |
| [14-Estado-del-Analisis.md](docs/frontend/14-Estado-del-Analisis.md) | Cobertura, registro de lotes y cuestiones pendientes. |

Los documentos numerados se conservan en la carpeta docs/frontend. Las observaciones describen los PNG disponibles. La agrupación técnica y las decisiones de comportamiento siguen sujetas a validación de producto.
