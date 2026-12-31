# Rutas, permisos y alcance de datos

**BH-Lisenhold** · Arquitectura frontend · 11 / 14 · 28 de diciembre de 2026

## Principio de acceso

Los mapas muestran secuencias. Las direcciones URL y la autorización se definen aquí como propuestas. Las rutas siguientes son propuestas para agrupar los 500 estados en **56 patrones de ruta**. Una página puede alojar varios estados de carga, edición, confirmación o error. Los nombres de capacidades son orientativos.

El acceso debe resolverse para el sujeto, el recurso y la acción. La navegación puede ocultar acciones no disponibles. El servicio debe verificar el alcance de cada lectura, archivo y escritura. La ausencia de un enlace no constituye protección.

| Ámbito | Pares | Requisito base | Precaución |
| --- | --- | --- | --- |
| Sin sesión o desafío acotado | 19 | Acceso, recuperación, sesión vencida o desconexión. | Un formulario anterior solo se recupera después de comprobar el contexto. Evitar que se muestre al siguiente usuario. |
| Administrador propietario | 242 | Identidad válida y recurso en la cartera del propietario. | Rechazar otra cartera aunque se conozca el ID. Separar previsualización de publicación real. |
| Estancia vigente | 71 | Identidad del espacio con persona y estancia autorizadas. | Bloquear historial de otros ocupantes, incluso si se reutiliza el usuario del departamento. |
| Público | 124 | Contenido publicado y acceso inicial a consultas y solicitudes. | Cada borrador o confirmación pertenece a su propia interacción. Una URL pública no debe mostrar el contacto de terceros. |
| Local del navegador | 14 | Guardados, comparación o datos prescindibles de ese navegador. | Revalidar disponibilidad y precio antes de mostrar o compartir. |
| Vínculo de consulta o alerta | 7 | Referencia válida del interesado. | Enlace limitado a esa conversación o alerta. Una lista vacía no autoriza otras búsquedas. |
| Seguimiento verificado | 23 | Acceso acotado a la solicitud o conjunto permitido de visitas. | Mostrar la ubicación exacta solo cuando se haya autorizado para una visita confirmada. |

## Manifiesto de rutas anfitrionas

Cada fila combina un patrón y una política de entrada. Repetir patrón con otra política requiere resolver el contexto antes de cargar el contenido. La ruta no toma decisiones a partir del nombre de un archivo PNG. Los IDs de vista sirven para trazabilidad. En 04 se indica la ubicación de cada página.

### Administrador

| Patrón | Página | Política base | Vistas | Operaciones |
| --- | --- | --- | --- | --- |
| `/admin/acceso` | AdminAccessPage | Sin sesión o desafío acotado | A101–108 | F001, F002, F003, F004 |
| `/admin/inicio` | DashboardPage | Administrador propietario | A201–205, A208–212 | F005, F006, F007, F009 |
| `/admin/avisos` | DashboardPage | Administrador propietario | A206–207 | F008 |
| `/admin/inmuebles` | PropertiesPage | Administrador propietario | A301–303, A313–314 | F011, F013 |
| `/admin/inmuebles/:id` | PropertiesPage | Administrador propietario | A304, A308–312 | F011, F012, F013 |
| `/admin/inmuebles/nuevo` | PropertiesPage | Administrador propietario | A305–307 | F010 |
| `/admin/espacios` | UnitsPage | Administrador propietario | A401–402, A416, A419 | F014 |
| `/admin/espacios/:id` | UnitsPage | Administrador propietario | A403–404, A411–415, A417–418, A420–422 | F014, F016, F017, F018 |
| `/admin/espacios/nuevo` | UnitsPage | Administrador propietario | A405–410 | F015 |
| `/admin/alquileres` | LeasesPage | Administrador propietario | A501, A512, A520 | F019 |
| `/admin/alquileres/:id` | LeasesPage | Administrador propietario | A502, A510–511, A513–519, A521–525 | F019, F021, F022, F023, F024, F025, F026 |
| `/admin/alquileres/nuevo` | LeasesPage | Administrador propietario | A503–509 | F020 |
| `/admin/inquilinos` | ResidentsPage | Administrador propietario | A601, A603–604, A606, A613, A616–617 | F027, F028, F029 |
| `/admin/inquilinos/:id` | ResidentsPage | Administrador propietario | A602, A605, A607–612, A614–615, A618 | F027, F028, F029, F030, F031, F032 |
| `/admin/cobros` | CollectionsPage | Administrador propietario | A701–702, A704–706, A714–719, A722, A726 | F033, F034, F037 |
| `/admin/cobros/:id` | CollectionsPage | Administrador propietario | A703, A707–713, A720–721, A723–725, A727–728 | F033, F034, F035, F036, F038 |
| `/admin/servicios` | UtilitiesPage | Administrador propietario | A801–830 | F039, F040, F041, F042, F043, F044, F045, F046, F047 |
| `/admin/mensajes` | InboxPage | Administrador propietario | A901–909, A917–919, A921 | F048, F049, F050, F051, F054 |
| `/admin/solicitudes` | InboxPage | Administrador propietario | A910–916, A920 | F052, F053, F087 |
| `/admin/publicaciones` | ListingsPage | Administrador propietario | A1001, A1003–1006, A1008–1011, A1015, A1021–1023 | F055, F056, F058 |
| `/admin/publicaciones/:id` | ListingsPage | Administrador propietario | A1002, A1012–1014, A1016–1018, A1020 | F055, F056, F059 |
| `/admin/publicaciones/:id/vista-previa` | ListingsPage | Administrador propietario | A1007 | F057 |
| `/admin/publicaciones/catalogo` | ListingsPage | Administrador propietario | A1019 | F060 |
| `/admin/visitas` | VisitAgendaPage | Administrador propietario | A1101, A1105–1106, A1109, A1112, A1114, A1116 | F061, F062, F063, F064 |
| `/admin/visitas/:id` | VisitAgendaPage | Administrador propietario | A1102–1104, A1107–1108, A1110–1111, A1113, A1115 | F061, F062, F065, F066, F067 |
| `/admin/reportes` | ReportsPage | Administrador propietario | A1201–1212 | F068, F069, F070 |
| `/admin/ajustes` | AdminSettingsPage | Administrador propietario | A1301–1321 | F071, F072, F073, F074, F075, F076, F077, F078, F079, F080 |

### Inquilino

| Patrón | Página | Política base | Vistas | Operaciones |
| --- | --- | --- | --- | --- |
| `/mi/acceso` | TenantAccessPage | Sin sesión o desafío acotado | I101–108, I205, I905–906 | F001, F002, F003, F004, F088 |
| `/mi/inicio` | TenantHomePage | Estancia vigente | I201, I204 | F081 |
| `/mi/avisos` | TenantHomePage | Estancia vigente | I202–203 | F008 |
| `/mi/alquiler` | MyLeasePage | Estancia vigente | I301–305 | F021, F081, F082 |
| `/mi/pagos` | PaymentsPage | Estancia vigente | I401–403, I412–415, I417 | F036, F081, F083, F085 |
| `/mi/pagos/:id/comprobante` | PaymentsPage | Estancia vigente | I404–408, I411, I418 | F084 |
| `/mi/pagos/:id` | PaymentsPage | Estancia vigente | I409–410, I416 | F084 |
| `/mi/servicios` | MyServicesPage | Estancia vigente | I501–508 | F039, F044, F046, F086 |
| `/mi/mensajes` | MessagesPage | Estancia vigente | I601–609 | F048, F049, F050, F054 |
| `/mi/ayuda` | TenantHelpPage | Estancia vigente | I701–703, I710–712 | F077 |
| `/mi/solicitudes` | TenantHelpPage | Estancia vigente | I704–709 | F052, F087 |
| `/mi/perfil` | ProfilePage | Estancia vigente | I801–810 | F071, F073, F074, F076 |
| `/mi/sesiones` | SessionsPage | Estancia vigente | I901–904, I907 | F075, F079, F082 |

### Visitante

| Patrón | Página | Política base | Vistas | Operaciones |
| --- | --- | --- | --- | --- |
| `/catalogo` | CatalogPage | Público | V101–108, V110 | F004, F060, F089 |
| `/q/:codigo` | CatalogPage | Público | V109, V111 | F090 |
| `/buscar` | SearchPage | Público | V201–216 | F060, F091 |
| `/mapa` | MapPage | Público | V301–312 | F092, F093, F094 |
| `/espacios/:slug` | ListingPage | Público | V401–412 | F057, F095 |
| `/espacios/:slug/recorrido` | GalleryPage | Público | V501–525 | F096, F097 |
| `/guardados` | SavedPage | Local del navegador | V601–608, V612–614, V616 | F098, F099, F100 |
| `/guardados` | SavedPage | Público | V609–611, V615 | F058 |
| `/contacto` | ContactPage | Público | V701–706, V708, V716–718 | F101, F102 |
| `/contacto` | ContactPage | Vínculo de consulta o alerta | V707, V715 | F102 |
| `/alertas` | ContactPage | Público | V709 | F103 |
| `/alertas` | ContactPage | Vínculo de consulta o alerta | V710–714 | F103 |
| `/espacios/:slug/visita` | RequestVisitPage | Público | V801–821 | F104 |
| `/mis-visitas` | MyVisitsPage | Seguimiento verificado | V901, V916, V925 | F105 |
| `/mis-visitas/:id` | MyVisitsPage | Seguimiento verificado | V902–915, V917, V921–924, V926 | F065, F105, F106, F107, F108, F109 |
| `/mis-visitas/recuperar` | MyVisitsPage | Público | V918–920 | F110 |
| `/ayuda` | PublicHelpPage | Público | V1001, V1010–1011 | F077 |
| `/preferencias` | PublicHelpPage | Público | V1002–1003, V1006 | F076, F080 |
| `/preferencias` | PublicHelpPage | Local del navegador | V1004–1005 | F111 |
| `/espacios/:slug/reportar` | PublicHelpPage | Público | V1007–1009 | F112 |

### Resolución especial

- La raíz puede dirigir al catálogo público. Un enlace de acceso de administración o de inquilino conserva el área solicitada. Recuperar un destino interno solo si sigue autorizado. Usar rutas literales como `nuevo`, `catalogo` y `recuperar` antes que un segmento dinámico.
- `:id` se resuelve contra el dominio de la ruta. `:slug` identifica un anuncio público. `:codigo` representa el QR de catálogo o anuncio. Ninguno demuestra titularidad.
- El detalle de pagos del inquilino usa la consulta de la estancia. Un enlace a un comprobante permite ver solo el correspondiente al cobro autorizado. Si un paso interno requiere un recurso y falta su identificador, volver a la lista sin crear registros.
- Para páginas con varios estados, modelar `periodo`, `orden`, `distrito`, `tipo`, `vista` o `pestana` como parámetros permitidos cuando tenga sentido. Mantener credenciales, comprobantes, datos de contacto, borradores y direcciones privadas fuera de la URL.
- V805–821 puede empezar sin cuenta. Un borrador recuperable, una consulta enviada o un aviso de duplicado requieren su contexto válido. La comprobación de duplicado no debe revelar datos de una persona distinta. V918–920 inicia la recuperación del seguimiento sin mostrar visitas hasta verificar el enlace.
- V601–608 usa almacenamiento local. Compartir V609–615 resuelve exclusivamente enlaces públicos. Una selección privada debe transformarse en referencias publicables antes de compartir.
- A1007 y A1019 pasan por un adaptador que expone únicamente información publicable. Inhabilitar escritura, contacto y creación de visita real mientras sea una previsualización.

## Operaciones sensibles

| Capacidad propuesta | Administrador | Inquilino | Visitante | Prueba negativa |
| --- | --- | --- | --- | --- |
| property.write | Cartera propia | — | — | Intentar crear espacio bajo un inmueble ajeno. |
| lease.manage | Crear, renovar y cerrar | Leer el contrato vigente | — | Usar un ID anterior con una nueva estancia. |
| access.rotate | Cuenta de un espacio propio | Solo cambio de clave permitido | — | Reutilizar una invitación revocada. |
| billing.proof | Consultar y resolver | Enviar o corregir lo propio | — | Confirmar desde una cuenta de inquilino. |
| billing.apply | Aplicar o ajustar con motivo | Consultar su saldo | — | Repetir el mismo abono. |
| utility.allocate | Preparar, corregir y confirmar | Leer cuota y explicación propia | — | Pedir el desglose individual de un vecino. |
| messages.read | Hilos de su ámbito | Hilos de su estancia | Respuesta pública verificada por separado | Abrir adjunto con un vínculo de otra estancia. |
| listing.publish | Definir visibilidad | — | Leer la proyección publicada | Abrir QR de publicación pausada. |
| visit.manage | Gestionar agenda propia | — | Solicitar y gestionar las autorizadas | Probar otra referencia de visita o turno ocupado. |
| report.export | Datos de su cartera | Solo documentos propios por su flujo | — | Descargar un informe de otro propietario. |

## Ciclo de una sesión privada

1. Comprobar si la ruta admite público, requiere desafío o exige alcance activo. Evitar mostrar brevemente datos de una consulta anterior.
2. Si la estancia termina, limpiar consultas privadas, archivos, borradores y suscripciones en las pestañas afectadas. Mostrar I905. Una sesión vencida con estancia aún vigente pasa por I906.
3. Al cambiar de inquilino mantener la identidad del departamento y emitir autorización nueva. Probar sesión antigua, botón Atrás, archivo descargable, enlace directo y otro equipo. La reutilización del usuario no debe recuperar datos del ocupante anterior.
4. Si una referencia ya no existe o perdió publicación, ofrecer retorno seguro. Ante un conflicto de turno o versión conservar el borrador permitido y pedir revisión. Ante pérdida de red, distinguir fallo conocido de resultado incierto.
5. Probar rechazo también desde la capa de servicio cuando exista. La auditoría no verificó endpoints, protección desplegada ni controles de una aplicación en ejecución.

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
