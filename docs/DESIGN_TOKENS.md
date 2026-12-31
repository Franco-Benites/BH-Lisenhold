# Fuentes de verdad del diseño

| Archivo | Propósito |
| --- | --- |
| [foundation.ts](../src/shared/tokens/foundation.ts) | Escalas de espacio, tamaños, radios, capas, fuente, tiempos y puntos de quiebre de referencia |
| [semantic.ts](../src/shared/tokens/semantic.ts) | Mismas claves en claro y oscuro. El tipo de ambos objetos se comprueba en compilación |
| [components.ts](../src/shared/tokens/components.ts) | Alturas táctiles, formulario, ancho del diálogo, sombras y degradado |
| [TokenStyles.tsx](../src/shared/tokens/TokenStyles.tsx) | Convierte los valores a variables CSS, compartidas entre Next.js, el HTML portátil y Storybook |
| [ThemeScope.tsx](../src/shared/ui/ThemeScope.tsx) | Contexto y atributos de tema, también disponibles en portales |
| [motion.css](../src/shared/styles/motion.css) | Movimiento común y preferencia del sistema |
| [registry.ts](../src/shared/icons/registry.ts) | Alias de la matriz y herramientas del laboratorio |

Para cambiar el icono de inmuebles, editar solo la propiedad `property` del registro. No cambiar `home` ni `building` si representan otro concepto. Comprobar el elemento de navegación y el campo de A305. Los nombres de proveedor de la auditoría corresponden al material original. Esta implementación usa equivalentes de HugeIcons.

Aplicar `var(--primary)` a la acción principal y `var(--link)` a enlaces sobre fondos compatibles. El texto de botón usa `var(--onPrimary)`. Los estados combinan mensajes con color. El tema inicial del área de administración e inquilino es claro y el del catálogo público oscuro.

La hoja inferior cambia a diálogo al alcanzar 600 px. Los umbrales de área de 960 y 1280 px son referencias para futuras áreas. El laboratorio también usa umbrales propios para plegar sus dos columnas de herramientas. Los contenedores de ejemplo ajustan su distribución por ancho disponible. Los valores usados dentro de las consultas de medios se mantienen como literales CSS. Si se cambia el umbral de Overlay, se debe ajustar tanto el CSS como la referencia y las pruebas de borde.

