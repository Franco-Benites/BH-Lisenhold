# Arquitectura modular por área, dominio y tarea

**BH-Lisenhold** · Arquitectura frontend · 03 / 14 · 28 de diciembre de 2026

## Decisión principal

Construir una **PWA modular única**. La raíz compone tres áreas de navegación y cada área monta operaciones por dominio. El formulario, las validaciones, el envío y el tratamiento de un fallo viajan juntos. Cambiar de pantalla de origen o de ancho conserva la operación.

Esta es una propuesta. El material gráfico demuestra usos y variantes, pero no impone framework. Las rutas de archivo usan TypeScript y TSX como convención concreta de planificación. No se ha elegido una biblioteca de consultas, de formularios o de estado. El mismo reparto de responsabilidades admite otra tecnología.

| Enfoque | Adopción concreta | Límite |
| --- | --- | --- |
| Funcionalidades | F010 registra un inmueble desde varios orígenes. F040 reúne tres métodos de reparto. | Una carpeta por intención con ciclo de vida propio. Evitar una por cada pulsación. |
| Dominios | Separar inmueble, espacio, alquiler, estancia, cobro y publicación. | Una proyección de lectura puede vivir dentro de su función hasta que otra la necesite. |
| Áreas por rol | Un contenedor por perfil, con navegación y contexto propios. | Compartir tareas por contrato sin importar las páginas de otra área. |
| Sistema de diseño | 49 familias observadas o inferidas con anatomía, variantes y tokens. | Crear solo la variante que ya tenga un consumidor. |
| Atomic Design | Usar composición de piezas pequeñas en superficies, formularios y paneles. | Evitar clasificar cada archivo a la vez por tamaño atómico y por dominio. |
| Feature-Sliced Design | Dependencia descendente, interfaces públicas y propiedad explícita del estado. | Prescindir de capas intermedias sin caso de uso, paquetes independientes y microfrontends. |

## Qué pertenece a cada nivel

El nivel mide alcance de reutilización. La dirección de una importación se determina por la carpeta y su responsabilidad. Una operación compartida por dos roles sigue en el nivel 4 si es dueña del proceso. Sus fichas de lectura se ubican en nivel 2.

| Nivel | Unidades | Quién lo mantiene | Criterio y evidencia |
| --- | --- | --- | --- |
| 1 | 49 | shared/ui e icons | U03 Button y U14 Overlay ignoran alquileres, perfiles y API. |
| 2 | 15 | entities | B07 ProofSummary se usa para que uno compruebe el archivo y otro lo evalúe. Recibe una proyección autorizada. |
| 3 | 13 | areas/*/components | R01 y R02 ofrecen navegación de administración en distintos contenedores. Comparten manifiesto de destinos. |
| 4 | 112 | features | F084 SubmitProof y F035 ReviewPayment consumen B07 con comandos diferentes. |
| 5 | 9 | pages/*/local | L02 DepositSettlement en A516 depende del contexto de esa página. La página lo compone con el flujo F024. |

### Límite entre las piezas

- Una página traduce el enlace y el contexto de usuario en entradas para sus funcionalidades. Decide adónde ir tras un resultado. El contenedor de área decide cómo alojarlas.
- Una operación mantiene borrador, esquema, paso, consulta o envío, estado pendiente, error recuperable, confirmación y resultado. Su contrato público toma solo el alcance y los parámetros que necesita. Devuelve un resultado o solicita navegación por un identificador de intención.
- Una entidad aporta vocabulario, datos normalizados y piezas de lectura. Las operaciones que afectan varias entidades coordinan sus IDs. Una ficha de espacio recibe sus datos ya autorizados y emite la selección.
- Los elementos de UI reciben valores y acciones. Una alerta de error explica un problema recibido del modelo. El cliente HTTP traduce la respuesta, y la operación elige el mensaje y la recuperación.
- Una pieza local recibe datos del anfitrión. Si una operación necesita dibujarla internamente, se le pasa por composición o se mueve a la carpeta privada de la operación. Una funcionalidad no conoce la página que la invoca.

## Identidad y fuente de verdad

| Concepto | Identidad propuesta | Invariante | Origen y lectores |
| --- | --- | --- | --- |
| Inmueble y espacio | propertyId + unitId | Número visible único dentro del inmueble. Disponibilidad, ocupación y publicación cambian por separado. | A304, A403, A414, A1002. B01 y B02 para identificación. |
| Persona y cuenta | personId y unitAccountId | La identidad de la cuenta se conserva aunque la persona cambie. El acceso se emite para una estancia. | A603, A607, A608–610, I101–103. |
| Estancia y contrato | stayId y leaseId con versión | No asumir que una renovación equivale a nueva persona. Cerrar invalida sesiones de esa estancia. | A503–525 e I301–304. |
| Cobro y evidencia | chargeId, proofId y revisión | Recibir un archivo no cambia el saldo por sí solo. Una evidencia corregida referencia la anterior. | I404–411 y A707–713. |
| Movimiento y constancia | paymentId y receiptId | Aplicar un abono modifica saldo una sola vez. Descargar la constancia es lectura. | A711, A714–716, A719 e I413. |
| Servicio y reparto | billId, periodo, distributionId y versión | Importe total igual a suma de cuotas. Publicar una corrección deja rastro y actualiza saldos. | A802–809, A821–822 e I502. |
| Conversación y caso | threadId, messageId y ticketId | Un adjunto mantiene su audiencia. El caso puede seguir abierto después de enviar un mensaje. | A902–904, A910–916, I601–603 e I704–709. |
| Anuncio público | listingId y slug público | Datos publicados por separado del registro privado. Resolver QR contra estado vigente. | A1003–1007, V109, V111, V401. |
| Solicitud y visita | requestId, slotId y visitId | Elegir turno no lo confirma. Enlaces de seguimiento limitados al destinatario. | V801–811, V903 y A1101–1104. |

## Propiedad del estado y sincronización

| Estado | Vive en | Se conserva | Se descarta |
| --- | --- | --- | --- |
| Foco, expansión, zoom | Componente visible | Durante su uso y cambio de ancho | Al abandonar o sustituir el recurso |
| Borrador y paso de un alta | Instancia de la operación | Al cambiar de hoja a diálogo, al corregir y ante error recuperable | Al completar, descartar explícitamente o perder autorización |
| Filtro, orden, periodo, ficha | Ruta y parámetros permitidos | Al volver y al compartir un filtro público | Al reiniciar el filtro o cambiar de ámbito |
| Tema, escala y movimiento | Preferencias de aplicación | Según alcance elegido para el navegador | Al restablecer preferencias |
| Guardados e historial | Almacenamientos del visitante con finalidades distintas | En el navegador, con degradación si se bloquea el almacenamiento | Según la opción elegida en V1005 |
| Sesión y capacidades | Contexto de aplicación | Mientras el servidor mantenga el acceso | Al cerrar sesión, cambiar titular, vencer o revocar |
| Rentas, recibos, mensajes y agenda | Servidor y caché de consulta acotada | Hasta vencer, invalidar o revalidar | Al cambiar de propietario, estancia o autorización de seguimiento |

La clave de consulta incorpora alcance de acceso, recurso y parámetros que afectan el resultado. Dos cuentas que usan el mismo número 302 deben tener claves distintas. Mantener en memoria las referencias de archivos privados y evitar que una respuesta tardía repueble la caché de una estancia cerrada.

### Qué actualizar después de una operación

| Resultado confirmado | Lecturas afectadas | Qué evitar |
| --- | --- | --- |
| Inmueble creado | Lista, ficha y resumen del propietario | Volver a cargar toda la aplicación |
| Alquiler iniciado o cerrado | Espacios, ocupación, acceso, estancia, anuncio y agenda asociados | Mantener una oferta obsoleta o datos del ocupante anterior |
| Evidencia enviada | Estado del cobro y bandeja de revisión | Marcar pagado durante la subida |
| Pago aplicado | Saldo, historial, constancia, resumen y avisos de los afectados | Descontar dos veces después de un reintento |
| Reparto publicado | Recibo, cuotas, cobros del periodo y avisos | Recalcular en el móvil con otra regla |
| Anuncio pausado | Catálogo, ficha, QR resuelto y estado del guardado | Borrar la selección del visitante sin explicación |
| Turno confirmado o cancelado | Agenda, disponibilidad y seguimiento del interesado | Tratar una propuesta de hora como aceptación |

La interfaz invalida sus propias lecturas. Los otros usuarios recuperan los cambios al volver a la vista o con una señal del servidor si existe. El transporte en tiempo real queda abierto. Para la primera versión basta con revalidar al recuperar foco y al completar acciones.

## PWA y fallos

Separar recursos estáticos versionados de respuestas privadas. Ofrecer una salida legible sin conexión en A108, I205 y V107. Envíos de dinero, credenciales, documentos y visitas requieren confirmación explícita del servicio. Una respuesta perdida da lugar a una consulta del resultado antes de intentar otra escritura. Evitar la cola automática para estas acciones. Ofrecer instalación cuando esté disponible, con instrucciones alternativas en A1318 o V1006.

Cargar por área y después por coste real. El catálogo no necesita descargar el mapa, el recorrido panorámico ni el generador de reportes para mostrar sus primeras tarjetas. Mantener fotos de portada con dimensiones reservadas y ofrecer texto cuando falle la imagen. Actualizar la PWA sin destruir formularios abiertos. Probar en modo instalado y en navegador.

## Cómo decidir una extracción

1. Comparar propósito, datos permitidos y resultado. Si los tres coinciden, reutilizar operación o lectura.
2. Si solo cambia la presentación, componer sobre la misma API. Si cambia el permiso o la validación, separar el comando y compartir únicamente lo que conserve significado.
3. Mantener local el primer uso incierto. Tras un segundo uso real, revisar si la interfaz puede nombrarse sin referencia a la página de origen.
4. Si una variante requiere datos ajenos a las demás o muchas condiciones de perfil, separar presentaciones y mantener un contrato pequeño.

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
