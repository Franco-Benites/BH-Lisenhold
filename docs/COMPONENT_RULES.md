# Cómo ampliar la biblioteca

El punto de entrada es [src/shared/ui/index.ts](../src/shared/ui/index.ts). La fuente de cada historia está en `stories/<nombre>.stories.tsx`. Los controles HTML conservan sus eventos estándar, incluido `onClick`. En 06 algunos nombres eran orientativos. La interfaz exacta se encuentra en los tipos exportados por el componente.

| ID | Componente | Contrato práctico |
| --- | --- | --- |
| U01 | Icon | `name` tipado, tamaños 16, 20, 24 y 32. El dibujo decorativo queda fuera del lector. Si transmite contenido propio, incluir `label`. |
| U02 | Text | Separar nivel semántico `as` del estilo `variant`. Cifras tabulares para importes. |
| U03 | Button | `children`, `variant`, `size`, `icon`, `busy` y `full`. Botón simple por omisión. Para enviar un formulario, indicar `type="submit"`. Bloquear también la operación durante el envío. |
| U04 | IconButton | `label` obligatorio, `pressed` cuando tenga dos estados. Seleccionar disco o fondo de fotografía según contraste. |
| U05 | Surface | Fondo, relleno, radio y elevación. Mantener las acciones fuera de enlaces contenedores. |
| U06 | Badge | Estado con etiqueta legible, tono e icono opcional. |
| U08 | Image | `alt` obligatorio, proporción reservada, ajuste y recuperación visual ante fallo. |
| U09 | ListRow | Sin `onOpen` es lectura. Con `onOpen` se convierte en un botón. Usar `selected` si es una opción. No colocar un botón dentro de otro. |
| U12 | Alert | Aviso cortés por omisión. Activar `urgent` solo si el error interrumpe la tarea. |
| U13 | ResultState | Vacío, error, éxito y espera. Acepta la siguiente acción y foco opcional al cambiar de estado. |
| U14 | Overlay | `open` controlado, `onDismiss`, `title`, `description`, `footer`, referencias de foco y `busy`. Un solo contenido refluye entre hoja y diálogo. |
| U15 | FormField | El hijo recibe ID, obligatoriedad y asociaciones ARIA. Pasar el objeto completo al control. |
| U16 | Input | Entrada nativa de 48 o 56 px, icono opcional y referencia reenviada. Usar `inputMode` coherente con el dato. |
| U44 | NavigationBar | Lista de destinos, ID actual y `onOpen`. Variantes inferior, superior y lateral. La navegación efectiva pertenece al área. |
| U45 | PageHeader | Título, `level`, `onBack` opcional y acciones. Una sola cabecera de nivel 1 por página. |

### Cómo introducir otra variante

1. Buscar el ID y los consumidores actuales en la matriz.
2. Verificar si cambia el propósito. Si cambia solo la representación, añadir la propiedad y documentar combinaciones válidas.
3. Implementar el caso y la historia mínima. Evitar parámetros del tipo `isAdmin` o `fromDashboard` en `shared`.
4. Ensayar ambos temas, navegación con teclado y etiquetas largas. Probar los componentes que ya consumían la pieza.

### Datos, errores y accesibilidad

La aplicación almacena únicamente el tema del laboratorio en el navegador. Las demás acciones usan estado efímero. El nivel de lectura del servidor, los borradores de la operación, el estado de navegación y las preferencias deben seguir propietarios separados. El [contrato de fallos](../src/shared/api/problem.ts) diferencia errores de entrada, sesión vencida, permiso, conflicto y respuesta incierta.

En el diálogo se puede pasar una referencia para recibir foco inicial y otra para devolverlo. Mantener el disparador disponible hasta el cierre. Si un envío requiere bloqueo, asegurar que termina en un error recuperable o un resultado y que nunca deja la superficie bloqueada indefinidamente. En operaciones sensibles comprobar primero el resultado del envío anterior.


## Ampliación de P1

Consulta [Controls](../src/shared/ui/Controls.tsx) para U07, U10, U11, U17–U23, U25, U26, U32 y U34, y [Summaries](../src/entities/session/Summaries.tsx) para B01, B02, B05, B10 y B14. Cada pieza tiene ejemplos y documentación de Storybook. Las acciones tienen nombre accesible y las entradas controladas delegan el estado al formulario. U20 usa un único campo de texto para conservar los ceros iniciales. U14 admite suspensión temporal desde el contexto para evitar dos superficies activas al perder la conexión.
