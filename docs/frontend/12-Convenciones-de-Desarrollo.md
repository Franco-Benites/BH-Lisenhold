# Convenciones de desarrollo y revisión

**BH-Lisenhold** · Arquitectura frontend · 12 / 14 · 28 de diciembre de 2026

## Antes de crear una pieza

1. Localizar los dos PNG en 02 por vista, buscar su F en 06 y revisar 07 → Acciones. Las etiquetas por sí solas no determinan el dueño del proceso.
2. Revisar 07 → Referencias para encontrar variaciones de esa pieza por rol y dispositivo. Consultar el flujo de 08 y el alcance de 11.
3. Si cambia el resultado, los permisos o la fuente de datos, definir el límite de la operación. Si cambia únicamente el formato, añadir composición o una variante. Conservar la implementación local mientras solo sirva a una pantalla.
4. Añadir la prueba de aceptación antes de ampliar la API pública de un componente. Actualizar referencias al cambiar la ubicación.

## Nombres y composición

| Concepto | Convención propuesta | Ejemplo |
| --- | --- | --- |
| Carpetas de dominio y operación | Inglés, minúsculas y guiones para varias palabras | `features/property/register-property` |
| Página | Nombre del contexto y sufijo Page | `PropertiesPage.tsx` |
| Contenedor persistente | Área y sufijo Layout | `TenantLayout.tsx` |
| Componente | PascalCase, propósito antes que ubicación | `ProofSummary.tsx` |
| Operación | Verbo y objeto, independiente del botón que la abre | `RegisterProperty` |
| Estado de operación | Nombre con prefijo use si se usan hooks | `useRegisterProperty` |
| Evento | Acción que expresa intención o resultado | `onSelect`, `onSubmit`, `onCreated`, `onDismiss` |
| Estado de tarea | Conjunto cerrado de fases compatibles | edición, revisión, envío, corrección, completado |
| Identificador | Recurso específico, nunca posición de lista | `stayId`, `unitId`, `chargeId` |
| Propiedad visual | Ejes independientes y acotados | `variant`, `size`, `tone` |
| Prueba | Nombre de la unidad más sufijo de prueba | `RegisterProperty.test.tsx` |
| Mensaje | Castellano de uso peruano. Acción concreta y resultado esperado | Enviar a revisión, Corregir comprobante, Ver constancia |

- Distinguir `property` para inmueble, `unit` para espacio, `lease` para alquiler o contrato y `stay` para estancia. Distinguir `charge`, `payment`, `proof` y `receipt`. Evitar un único tipo general para todos los documentos.
- Mantener `admin`, `tenant` y `visitor` en nombres de área. Un componente global no recibe indicadores por rol o por pantalla. Los permisos se resuelven antes de proporcionarle acciones.
- En el diseño, los ejes variante, tamaño y estado corresponden a propiedades. Los espacios de cabecera, cuerpo y pie admiten composición. Si una combinación no puede existir, excluirla del contrato.
- Exportar solo lo necesario. El código de producción no depende de IDs de maqueta como A305. Conservar esas referencias en pruebas, documentación y trazabilidad.
- Formatear dinero en soles, con presentación es-PE y precisión según el importe. Transportar importes sin pérdida de céntimos. Fechas de visita con hora de Lima, distinguir instante, fecha civil y periodo de cobro. Un cero se distingue de un dato ausente.

## Límites de formularios y servicios

**Inicio.** Un disparador suministra el recurso, los valores iniciales autorizados y un retorno. La funcionalidad decide si reanuda un borrador. Un formulario activo tiene un solo propietario, incluso cuando se abre ayuda contextual.

**Validación.** Asociar los errores con campos identificables. Normalizar sin destruir la entrada original. Evitar enviar antes de revisar los datos con impacto económico o de acceso. El servidor confirma unicidad, vigencia, disponibilidad y resultado definitivo.

**Consultas.** Declarar propósito, parámetros, alcance y política de actualización. Separar modelos de transporte de modelos de pantalla cuando difieran. Cancelar consultas sin consumidores y evitar que una respuesta obsoleta sustituya otra más reciente. Guardar constantes específicas junto al dominio.

**Escritura.** Identificar la acción lógica. Una pulsación repetida no crea un segundo efecto. Si la respuesta es incierta, reconciliar antes de repetir. El éxito requiere confirmación. El resultado puede ser pendiente de revisión.

**Retorno.** Al completar, actualizar solo las lecturas afectadas. Al cancelar, respetar el borrador y restaurar origen, filtros y foco. Un fallo de validación no debe enviar al usuario al inicio.

## Tratamiento de fallos

| Caso | Respuesta de la interfaz | Comprobación |
| --- | --- | --- |
| Validación de entrada | Mostrar error junto al dato, mantener valores y enfocar el primero. | A509, I407, V807. |
| Desconexión | Informar qué se conservó y si se conoce el resultado. Reintento explícito. | A108, I205, V107. |
| Acceso finalizado | Eliminar datos privados y dirigir al estado correcto. | I905 frente a I906. |
| Conflicto o duplicado | Volver a consultar recurso y ofrecer la alternativa autorizada. | A719, V810, V811. |
| Lectura ausente | Separar dato faltante de valor cero. No confirmar distribución incompleta. | A807, I508. |
| Archivo o medio no disponible | Mantener salida por texto, fotos o carga alternativa. | V518, V525, I406. |
| Mensaje fallido | Conservar borrador y adjunto permitido, permitir reintento sin duplicar. | I601–609. |
| Sin resultados | Explicar criterios y permitir quitarlos manteniendo la búsqueda. | A205, V203–216 según filtro. |

## Lista para revisar un cambio

- [ ] La solicitud identifica tarea, vistas, formatos y quién debe poder ejecutarla.
- [ ] Se buscaron contratos existentes en los niveles 1 a 5. Una pieza nueva tiene nombre, responsable y evidencia de uso.
- [ ] Solo se importa desde capas permitidas. No se accede a una carpeta privada de otra funcionalidad.
- [ ] Iconos, tonos, radios y tiempos usan los registros centrales. El texto visible explica estado y consecuencia. El tema oscuro del visitante conserva legibilidad.
- [ ] El mismo borrador sobrevive a rotación y cambio de ancho. Hay una sola consulta activa por recurso equivalente.
- [ ] Se probaron entrada directa y secundaria, navegación Atrás y retorno de foco, teclado, lectura ampliada, contraste y reducción de movimiento.
- [ ] Se cubrieron carga, vacío, error recuperable, respuesta tardía, falta de acceso y resultado final cuando corresponden.
- [ ] Se probó una identidad sin permiso, una estancia anterior y la apertura de un vínculo vencido si la acción afecta datos privados.
- [ ] Las pruebas y registros de diagnóstico usan datos sintéticos y evitan claves, adjuntos, ubicaciones privadas y datos de contacto.
- [ ] La documentación refleja nuevas variantes, rutas, operaciones y decisiones.

### Qué probar en cada capa

| Capa | Prueba útil |
| --- | --- |
| Primitiva | Estados válidos, nombre accesible, foco y activación por teclado. |
| Entidad | Proyección mínima, formato de dinero, dato ausente y discriminación entre estados. |
| Operación | Esquema, transiciones, reintento, cancelación y respuesta tardía. |
| Área | Accesos, navegación persistente, retorno y selección. |
| Entre perfiles | Enviar comprobante y revisarlo. Publicar anuncio y abrirlo como visitante. Cerrar estancia y denegar el documento anterior. |
| PWA | Instalar cuando se permita, actualizar sin perder un borrador y recuperar conexión sin repetir envíos. |

## Evolución de la documentación

Conservar el ID de vista mientras se mantenga su intención. Añadir la nueva referencia y la versión sustituida, con huella de archivo. Si cambia el resultado de una tarea, revisar la división por F. Documentar motivo, evidencia, consecuencia y prueba de cada cambio arquitectónico. Revisar la matriz de dependencias al promover una pieza local.

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
