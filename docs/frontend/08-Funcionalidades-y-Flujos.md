# Funcionalidades, puntos de entrada y flujos

**BH-Lisenhold** · Arquitectura frontend · 08 / 14 · 28 de diciembre de 2026

## Cómo leer el mapa

**Observado.** Las guías contienen 339 secuencias que cubren las 500 vistas. Hay 846 transiciones escritas y 722 pares dirigidos distintos. Se respeta el orden de las guías, incluso cuando un paso representa un evento, una alternativa o un regreso. Cada rótulo resume el paso del mapa. La flecha no garantiza un enlace directo ni una acción habilitada.

**Inferido.** Se agruparon los estados en 112 intenciones principales. 80 reciben pasos desde dos o más vistas de otras operaciones. Si se agrupan los orígenes por operación, 72 reciben pasos de al menos dos operaciones distintas. Esto incluye referencias desde ayuda, reintentos y retornos. F003 puede aparecer por caducidad de sesión sin una entrada previa en los mapas.

**Propuesto.** Para implementar una opción, partir de 07 → Acciones. Hay 1 437 pares distintos de vista y etiqueta, con 518 etiquetas. La columna Anfitrión identifica la función que la contiene. Destino sugerido identifica una operación cuando se puede proponer con suficiente contexto. Un guion deja la decisión al contexto, por ejemplo al volver o elegir un archivo. Los pasos de la vista corresponden al conjunto de acciones de ese origen. Las filas, discos de icono y pestañas se contrastan en 02 → Controles. Las reglas, campos recuperados y respuestas de fallo se consultan por F en 06 → Operaciones.

## Quién es dueño de lo que pasa al pulsar

| Momento | Responsabilidad común | Qué personaliza cada entrada |
| --- | --- | --- |
| Abrir | La página solicita una intención, verifica el alcance y monta o recupera una instancia. | Texto, icono, contexto inicial y destino de regreso. |
| Editar | La operación coordina un formulario y conserva el borrador entre pasos y tamaños. | Solo datos permitidos del recurso seleccionado. |
| Validar | Un esquema por intención, reglas comunes de dominio y comprobación definitiva en el servicio. | Presentación del error en línea, resumen o aviso. |
| Consultar | Una clave de consulta por alcance y recurso. Ignorar resultados que llegan tarde. | Presentación de carga, ausencia y contenido. |
| Confirmar | Resumen de impacto cuando cambia dinero, acceso, visibilidad o turno. Una sola solicitud en curso por intención. | Hoja, diálogo o página. |
| Fallar | La operación traduce el error y decide si se corrige, revalida, recupera el acceso o consulta un resultado incierto. | El contenedor devuelve foco al punto de corrección. |
| Completar | Una confirmación del servidor cierra el envío. La función actualiza lecturas asociadas y emite el resultado. | Volver al origen o abrir la siguiente operación con el nuevo ID. |

Una consulta de solo lectura omite borrador y envío. Las acciones locales, como ocultar el monto, no necesitan un servicio. Una navegación pura utiliza la ruta del área. Compartir o copiar un documento necesita comprobar disponibilidad y autorización en el momento de uso.

## Registro rápido de administración

Las diez opciones figuran en A203. La última columna distingue las secuencias con paso explícito desde A203 de las asociaciones que se proponen por intención.

| Opción | Inicio | Operación | Evidencia de enlace |
| --- | --- | --- | --- |
| Inmueble | A305 | F010 RegisterProperty | Secuencia en mapa |
| Espacio | A405 | F015 RegisterUnit | Secuencia en mapa |
| Inquilino | A603 | F028 RegisterTenant | Secuencia en mapa |
| Alquiler | A503 | F020 RegisterLease | Asociación propuesta |
| Cobro | A714 | F037 RegisterPayment | Asociación propuesta |
| Gasto | A1204 | F069 ManageExpense | Secuencia en mapa |
| Servicio | A802 | F040 DistributeWater | Asociación propuesta |
| Anuncio | A1003 | F056 PublishListing | Secuencia en mapa |
| Visita | A1106 | F064 RegisterVisit | Secuencia en mapa |
| Incidencia | A916 | F087 ReportIssue | Secuencia en mapa |

En A203, **Cobro** también podría significar crear una deuda. A714 registra dinero recibido. Confirmar el significado antes de implementar y usar la etiqueta Registrar pago si corresponde. Para Servicio, A802 abre un recibo. Permitir elegir agua, luz o gasto antes de entrar en F040, F041 o F042 según el tipo.

### F010 · El mismo formulario desde cualquier punto

1. A201M muestra el signo más y A201E ofrece Registrar. A203 permite elegir Inmueble. A211 permite crear el primero. A304E muestra Nuevo inmueble en el panel contextual. En A301 se propone exponer esa acción también como acceso directo.
2. Abrir F010 en `/admin/inmuebles/nuevo`. Usar `origin` para volver y una identidad del borrador independiente del disparador. Si ya se está en A305, mantener el formulario actual.
3. A305 solicita nombre, tipo, distrito y dirección privada. Normalizar espacios, exigir los campos que confirme el contrato y distinguir ubicación pública de dirección privada. A306 permite elegir portada u omitirla.
4. Un fallo de red conduce a la recuperación A108 conservando los datos permitidos. Si se desconoce el resultado, consultar antes de reenviar. En A307 recuperar el ID confirmado, invalidar la cartera y ofrecer A405 con el inmueble ya elegido.
5. Probar inicio, bienvenida y área de inmuebles en ambos formatos. Cambiar de ancho entre datos y portada, cancelar y reintentar. El resultado esperado es un inmueble y una sola actualización efectiva.

### F020, F024, F026 y F030 · Ocupación y credenciales

El alta de alquiler puede empezar en A404, A501, A604, A616 o A1109. Precargar solo los datos correspondientes. A503–509 reúne elección, datos, revisión, conflicto o resultado. Si falta la persona se entra en F028 y se vuelve con un ID. Separar la invitación del contrato. Cerrar en A515–518 requiere revisar la entrega, la garantía y el alcance revocado. A523–525 abre otra estancia. F030 reemite una credencial dentro del alcance elegido. I905 comunica el fin de acceso y no permite rescatar información anterior.

### F084, F035, F037 y F036 · De comprobante a constancia

I201, I401 e I402 son accesos al envío. I404 contiene monto, método y adjunto. I405 ofrece transferencia, Yape, Plin y efectivo. I406 da opciones de origen. I407 sirve para verificar rechazo de un archivo incompatible. I408 revisa antes de enviar. I418 conserva una salida al fallo. I409 queda en revisión. A707 permite ver evidencia, A709 confirmar y A712 pedir corrección. Desde I410 se vuelve a I411 para corregir sin pedir otro pago. A710 e I412 representan la confirmación en sus ámbitos. La constancia aparece en A711 o I413.

El registro manual F037 arranca desde A701 o A703. Comparte conceptos monetarios con la revisión y contempla la coincidencia A719. Probar dos envíos rápidos y la llegada de una confirmación externa durante la corrección. Mantener un solo efecto contable.

### F040 y F086 · Explicar el reparto sin filtrar datos ajenos

| Método de ejemplo | Cálculo de la base | Resultado para 302 | Evidencia |
| --- | --- | --- | --- |
| Igual | S/ 240 entre 5 departamentos | S/ 48 | A803–804, A808–809, I502 |
| Personas | S/ 240 entre 8 personas | S/ 60 por 2 personas | A805 |
| Consumo | S/ 240 entre 60 m³ | S/ 48 por 12 m³ | A806 |

A807 deja 12 m³ sin justificar. Suspender esa distribución hasta resolver la diferencia. A811 pertenece a la validación de una lectura eléctrica. Para importes indivisibles, proponer cálculo en céntimos y asignación determinista del residuo por mayor fracción con desempate estable. Es una política pendiente de aprobación. El servidor debe devolver la versión aplicada y su explicación. El inquilino consume su resultado y los totales permitidos. A808 debe mostrar el impacto antes del único envío que conduce a A809.

### F049, F050, F052 y F087 · Mensajes y solicitudes

Desde el detalle de un servicio se propone pasar referencia y periodo al compositor, sin transcribir datos privados en el enlace. A902 e I601 comparten hilo y composición. F050 adjunta el archivo al mensaje y distingue seleccionar de enviar. A916 e I704–706 registran incidencias con contextos distintos. El seguimiento usa F052. Solo administración programa o resuelve con F053. La conversación conserva un vínculo a la solicitud.

### F056 a F060 · Publicar y reutilizar el catálogo

Preparar los datos visibles del anuncio. A1007 y V401 comparten una ficha, con comandos reales reservados al visitante. El QR de catálogo resuelve V109 y el individual V111. El resultado se vuelve a consultar al abrirlo. Una selección guardada no garantiza disponibilidad. Compartir V609–611 y comparar V605–608 trabaja sobre información publicada, nunca sobre la ficha interna de propietario.

### F104, F061 y F105 · Solicitar y gestionar una visita

Desde la ficha, el minidepa o la habitación, llevar a la misma operación con el anuncio correspondiente. V801–804 selecciona día, modalidad y hora. V805 pide el contacto. V806 recoge una pregunta opcional. V807 recupera datos inválidos. V808 confirma el envío. V809 es solicitud pendiente. V810 ofrece otro turno y V820–821 lo revisa y envía. V811 evita duplicar la solicitud. V812–813 recoge la variante de videollamada. V814–819 adapta los otros espacios.

La agenda de administración usa F061 para responder y F062 para proponer hora. V903 muestra una confirmación y la ubicación de encuentro. La recuperación V918–920 valida acceso antes de mostrar el seguimiento. V923 permite retirar una solicitud pendiente. Diferenciar cancelar una visita, rechazar un cambio y retirar la solicitud.

## Registro de las 112 operaciones

En 07 → Acciones se sugiere un destino funcional para 478 de las 1 437 combinaciones. Las otras 959 se clasifican por contexto, sin atribuirles un destino único. Se conservan los orígenes y destinos externos en 06. Aquí se indica qué hacer dentro de cada frontera. La regla es una propuesta de responsabilidad. Los grupos se ordenan por dominio.

### identity

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F001 `SignIn` | A101–103, I101–103 | A106–107, A1313, A1317, I107, I205, I904–906 | Correo de administrador o usuario de espacio. Distinguir verificación de equipo y primera clave | Fallo de acceso conserva identificador y borra secreto |
| F002 `RecoverAccess` | A104–106, I104–108 | I806 | Vincular el desafío al rol y al canal de recuperación. Comparar ambas claves | Ofrecer reenvío o ayuda con un desafío nuevo |
| F003 `SessionExpiry` | A107, I906 | — | Conservar solo el destino permitido | Revalidar la estancia al volver |
| F074 `SecuritySettings` | A1306–1307, A1317, I805–806, I810 | A1301, I801 | Validar identidad, coincidencia y método de confirmación | Vaciar claves y comunicar resultado |
| F075 `ManageSessions` | A1308, A1320, I901–903 | A1306, I805 | Distinguir el dispositivo actual | Recargar listado al confirmar |
| F079 `SignOut` | A1313, I904 | A202, I801 | Confirmar abandono si hay borrador privado | Eliminar estado y regresar al acceso del perfil |
| F088 `StayEnded` | I905 | I907 | Distinguir cierre de sesión y término de estancia | Vaciar datos antiguos y regresar al acceso |

### connectivity

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F004 `RecoverConnection` | A108, I205, V107 | A305 | Comprobar respuesta de origen antes de marcar conexión activa | Reconsultar lecturas y reconciliar envíos inciertos |

### portfolio

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F005 `DashboardSummary` | A201, A209–212 | A101–102, A208, A1306 | Aplicar el mismo mes y cartera a numerador y denominador | Separar importe oculto, cero y dato ausente |
| F006 `QuickActions` | A202–203 | A201 | Filtrar destinos por capacidades disponibles | Cerrar y restaurar el foco en el disparador |
| F007 `SearchPortfolio` | A204–205 | A201 | Limitar coincidencias al propietario y desambiguar número por inmueble | Conservar búsqueda sin coincidencias |
| F009 `SelectPeriod` | A208 | A201 | Aceptar solo periodos consultables | Mantener mes anterior al cancelar |

### notification

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F008 `NotificationInbox` | A206–207, I202–203 | A201, I201 | Acotar por destinatario y estancia si aplica | Reponer indicador si falla el cambio |
| F073 `NotificationSettings` | A1305, I804 | A206, I202, I801 | Separar evento y canal por destinatario | Restituir opción rechazada |

### property

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F010 `RegisterProperty` | A305–307 | A108, A203, A211 | Nombre, tipo, distrito y dirección privada. Revisar portada en el segundo paso | Conservar borrador al fallar la foto. Tras el alta ofrecer crear espacio |
| F011 `BrowseProperties` | A301–304 | A201, A309–310, A314 | Distinguir vacantes de espacios bloqueados | Quitar filtros sin perder inmueble seleccionado |
| F012 `EditProperty` | A308–310 | A304 | Aplicar cambios sobre la versión de la ficha | Restaurar portada anterior si falla |
| F013 `ArchiveProperty` | A311–314 | A303, A308 | Revalidar contratos vigentes y pedir confirmación de archivo | Si hay alquiler vigente, enlazar a su lista |

### unit

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F014 `BrowseUnits` | A401–404, A416–419 | A204, A210, A301–302, A304, A411, A415, A421–422, A1206 | Identificar por inmueble y espacio. Mantener tipo, ocupación y oferta separados | Refrescar disponibilidad antes de iniciar alquiler |
| F015 `RegisterUnit` | A405–410 | A203, A307 | Validar código único dentro del inmueble, tipo, características, precio y galería | En duplicado volver al número y conservar el resto |
| F016 `EditUnit` | A411, A420–422 | A403–404, A417–418 | Campos por tipo de espacio. Conservar identidad y contrato | Recargar precio si cambió la versión |
| F017 `OccupancyHistory` | A412–413 | A308, A403, A520, A617 | Exigir propiedad del espacio para cada historial | Volver al espacio si se pierde el alcance |
| F018 `BlockUnit` | A414–415 | A404 | Confirmar motivo y disponibilidad real | Evitar oferta pública desactualizada |

### lease

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F019 `BrowseLeases` | A501–502, A512, A520 | A202, A311, A403, A519, A602 | Separar vigentes, próximos a vencer y cerrados | Mantener pestaña al volver del detalle |
| F020 `RegisterLease` | A503–509 | A404, A501, A604, A616, A1109 | Elegir espacio libre, persona, intervalo válido, renta y contrato. Verificar solape al confirmar | Retener datos si hay cruce. Mostrar invitación solo al crear la estancia |
| F021 `ViewContract` | A510, I302–303 | A502, I201, I301, I305, I711, I907 | Exigir alcance del alquiler y versión del documento | Renovar vínculo del documento si venció |
| F022 `AttachAddendum` | A511 | A510 | Asociar archivo al contrato correcto | Permitir cambiar archivo antes de guardar |
| F023 `RenewLease` | A513–514, A521–522 | A502, A512, A921 | Controlar continuidad y nueva fecha final | Solicitar revisión si cambió el término vigente |
| F024 `CloseLease` | A515–518 | A502 | Revisar entrega, saldo y garantía antes del cierre | Reconciliar estado antes de repetir. Invalidar acceso previo |
| F025 `EditLease` | A519 | A502 | Distinguir corrección de renovación | Solicitar versión actual si hubo otro cambio |
| F026 `ReassignUnit` | A523–525 | A518 | Mantener identidad del espacio, separar personas y cerrar alcance anterior | Comprobar la nueva estancia antes de compartir acceso |
| F082 `MyLease` | I301, I304, I907 | I801 | Acotar fechas y contrato actual | Al finalizar estancia pasar a estado restringido |

### resident

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F027 `BrowseResidents` | A601–602, A604, A617 | A501, A603, A605 | Diferenciar persona, usuario y estancia | Conservar filtro al volver desde perfil |
| F028 `RegisterTenant` | A603, A605 | A203, A504, A602 | Verificar documento y contacto. Diferenciar alta de actualización | Resolver coincidencia con persona existente |

### access

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F029 `InspectAccess` | A606–607, A613, A616, A618 | A502, A508, A525, A601, A609, A1311 | Vincular cada usuario con un solo espacio | Refrescar si ya se aceptó la invitación |
| F030 `RenewAccess` | A608–610 | A607, A612 | Corroborar persona y estancia de destino | Revocar credencial anterior antes de compartir la nueva |
| F031 `SuspendAccess` | A611–612 | A607 | Confirmar afectado y acción | Conservar estado previo si no se aplica |
| F032 `RevokeTenantSessions` | A614–615 | A607 | Limitar a dispositivos del usuario elegido | Volver a leer la lista de sesiones |

### billing

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F033 `BrowseCollections` | A701–703, A706, A717–718, A722, A727 | A209, A301, A713, A724–726, A813, A1201–1202 | Filtrar por periodo, estado y titular | Diferenciar deuda de comprobante en revisión |
| F034 `SendReminder` | A704–705, A720–721 | A702–703 | Recalcular destinatarios con saldo antes del envío | Informar resultados parciales y reintentar solo pendientes |
| F035 `ReviewPayment` | A707–710, A712–713, A723–725 | A206, A706, A719, A722 | Revisar archivo y abono real. Exigir motivo para observar | Si ya fue revisado, abrir estado actual y evitar aplicar dos veces |
| F036 `ViewReceipt` | A711, I413 | A710, A717, A728, I412 | Exigir pago confirmado y destinatario autorizado | Regenerar enlace sin registrar otro pago |
| F037 `RegisterPayment` | A714–716, A719, A726 | A701, A703 | Monto positivo, saldo, método y referencia. Comprobar duplicados | Mostrar saldo resultante. Resolver coincidencia antes de reintentar |
| F038 `AdjustPayment` | A728 | A711, A1310 | Exigir motivo y referencia del movimiento original | Recalcular saldo y mostrar revisión al cambiar la deuda |
| F081 `TenantBalance` | I201, I204, I305, I401, I414–415, I417 | I101–102, I205, I301, I501, I508, I703, I907 | Solo periodo de la estancia vigente. Separar vencido de pagado | Ofrecer desglose sin confundir historial con estancias anteriores |
| F083 `PaymentInstructions` | I402–403 | I401, I417 | Leer medios publicados para el alquiler | Consultar al administrador si faltan datos |
| F084 `SubmitProof` | I404–411, I416, I418 | I201, I401–402, I412, I712 | Monto, método y adjunto válido. Vincular corrección al envío original | Retener datos al fallar la carga. Distinguir revisión de pago aceptado |
| F085 `PaymentConfirmation` | I412 | I409, I414 | Comprobar que se aplicó al periodo correcto | Actualizar saldo y habilitar constancia |

### utility

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F039 `BrowseUtilities` | A801, A816, A823, I501 | A202, A304, A809, A815, A820, I204, I801 | Restringir por inmueble o estancia y periodo | Separar recibo faltante de consumo cero |
| F040 `DistributeWater` | A802–809, A821–822, A827–829 | A801, A811, A1310 | Periodo, participantes y base por igual, personas o consumo. Comprobar suma en céntimos | Bloquear con datos incompletos. Mostrar detalle antes de confirmar |
| F041 `RecordElectricity` | A810–813 | A801, A822 | Comparar lectura nueva y previa del mismo medidor | Corregir lectura decreciente y revisar cargo |
| F042 `DistributeExpense` | A814–815 | A801 | Confirmar tipo y destinatarios. Conciliar total | Mostrar desglose por espacio antes de aplicar |
| F043 `AdjustDistribution` | A817–818 | A824 | Conservar referencia y motivo del cálculo previo | Revisar diferencias y actualizar cargos afectados |
| F044 `ConsumptionHistory` | A819, A826, I506–507 | A801, A825, I501 | Separar unidades m³ y kWh. Aplicar alcance de consulta | Ofrecer datos en texto ante fallo de gráfico |
| F045 `ConfigureUtilities` | A820 | A801 | Aplicar al inmueble seleccionado | Revertir interruptor si se rechaza |
| F046 `ViewUtilityBill` | A824–825, I503, I505, I508 | A816, A823, A918, I502, I504, I606 | Mostrar documento autorizado del periodo | Si falta recibo, ofrecer consulta |
| F047 `ExportConsumption` | A830 | A826 | Congelar periodo, unidad y alcance | Reconsultar exportación si vence la descarga |
| F086 `ChargeBreakdown` | I502, I504 | I201, I501, I710 | Mostrar solo cuota propia y agregados autorizados | Enlazar recibo o consulta contextual |

### messaging

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F048 `SearchConversations` | A901, A906, A919, I605 | A701, A705, A902, I601 | Respetar identidad y pertenencia al hilo | Cancelar resultados obsoletos al cambiar texto |
| F049 `SendMessage` | A902, A905, A917, A921, I601, I604, I607–608 | A602, A901, A904, A906, A919, I202, I302, I304, I410, I502, I603, I605, I701, I708, I907 | Validar hilo vigente, texto o adjunto y referencia de origen | Reintentar con la misma identidad de mensaje |
| F050 `SendAttachment` | A903–904, I602–603, I609 | A902, I601, I606 | Comprobar tipo, tamaño y permiso de archivo compartido | Ofrecer archivos si se deniega el uso de fotos |
| F051 `BroadcastNotice` | A907–909 | A901 | Revisar grupo y texto antes de enviar | Separar entregados y pendientes |
| F054 `SharedFiles` | A918, I606 | A905, I601 | Limitar listado al hilo autorizado | Pedir nuevo acceso al descargar |

### maintenance

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F052 `TrackMaintenance` | A910–911, A913, A920, I707–709 | A202, A901, A912, A916, I701, I706 | Filtrar por espacio y autor de la estancia | Actualizar línea de tiempo tras cambio |
| F053 `ResolveMaintenance` | A912, A914–915 | A911, A913 | Exigir solicitud abierta y registrar fecha o resolución | Si ya se cerró, volver al seguimiento |
| F087 `ReportIssue` | A916, I704–706 | A203, I304, I701 | Identificar estancia, categoría y descripción. Revisar evidencia | Mantener reporte hasta recibir identificador |

### publication

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F055 `ManageListings` | A1001–1002, A1015–1017 | A202, A410, A1009, A1020 | Separar borrador, publicado y pausado | Refrescar actividad al cambiar anuncio |
| F056 `PublishListing` | A1003–1006, A1008–1009, A1012, A1018, A1022–1023 | A203, A1002, A1007, A1014–1015 | Validar espacio, precio, fotos y precisión pública de ubicación | Guardar borrador. Revalidar disponibilidad y revisar antes de publicar |
| F059 `ChangePublication` | A1013–1014, A1020 | A415, A1002, A1017 | Diferenciar pausa reversible de borrado | Reconsultar publicación al volver |

### listing

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F057 `ListingDetail` | A1007, V401–403 | A1008, A1019, V101, V110–111, V210–212, V302–304, V309, V607–608, V611, V616, V714 | Usar únicamente campos públicos, estado y tipo del anuncio | En vista previa impedir solicitudes reales |
| F060 `BrowseCatalog` | A1019, V101, V103–106, V108, V110, V203–204, V209–213 | A1011, V102, V107, V109, V202, V205, V208, V214, V216, V311, V601, V604, V711, V913, V1006, V1010 | Resolver código, filtros y orden sin exponer datos privados | Diferenciar enlace roto, pausa, reserva y lista vacía |
| F089 `CatalogMenu` | V102 | V103 | Ofrecer guardados, visitas y ayuda según contexto | Cerrar y devolver foco |
| F090 `OpenQr` | V109, V111 | V102, V610 | Resolver recurso y vigencia antes de mostrar | Ante código inválido ofrecer catálogo |
| F091 `SearchListings` | V201–202, V205–208, V214–216 | V101, V213, V306, V1005 | Validar precio mínimo y máximo. Combinar distrito, tipo, servicios y ambientes | Mantener borrador al corregir. Restablecer filtros en vacío |
| F095 `RentalTerms` | V404–412 | V401–403, V917, V1001 | Diferenciar pago inicial, mensual y servicios | Enlazar a consulta cuando falte información |
| F112 `ReportListing` | V1007–1009 | V410 | Comprobar anuncio, motivo y comentario opcional | Revisar antes de enviar y mostrar seguimiento |

### sharing

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F058 `ShareListing` | A1010–1011, A1021, V609–611, V615 | A1001–1002, A1310, V401, V410 | Distinguir alcance del catálogo y anuncio individual | Ofrecer copiar si falla compartir. Confirmar copia solo al completarse |

### visit

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F061 `ReviewVisit` | A1101–1103, A1109, A1112–1113 | A1001, A1016, A1106, A1108, A1111 | Confirmar solicitud pendiente, turno y anuncio | Invalidar agenda si el turno ya no está libre |
| F062 `ProposeTime` | A1104, A1110, A1116 | A1103, A1106 | Comprobar horario vigente del inmueble | Ante cruce volver al selector |
| F063 `ManageSlots` | A1105, A1114 | A1002, A1101 | Validar fecha, intervalos y modalidad | Señalar superposiciones antes de guardar |
| F064 `RegisterVisit` | A1106 | A203, A1116 | Exigir anuncio, visitante y horario | Revisar si existe solicitud previa |
| F065 `CancelVisit` | A1107, A1111, V911–912, V923 | A1103, V902–903 | Separar retiro pendiente de cancelación confirmada. Verificar actor | Confirmar estado y liberar turno solo cuando corresponda |
| F066 `RecordVisitResult` | A1108 | A1103 | Exigir visita realizada y resultado | Volver a la visita para corregir |
| F067 `ContactVisitor` | A1115 | A1103 | Usar canal elegido por la persona | Ofrecer alternativa al fallar el enlace |
| F104 `ScheduleVisit` | V801–821 | V401–403, V409, V411–412, V912, V926 | Anuncio, modalidad, fecha de Lima, turno, contacto y revisión. Comprobar duplicados | Si se ocupa el turno conservar datos. Solicitud enviada sigue pendiente |
| F105 `TrackVisit` | V901–903, V913, V916, V921, V925–926 | V102, V106, V809, V811, V905, V919, V922–923 | Limitar a solicitudes verificadas del visitante | Distinguir pendiente, confirmada, rechazada y sin visitas |
| F106 `VisitLogistics` | V904–906, V924 | V903, V910, V921 | Comprobar confirmación, hora y acceso a ubicación | Actualizar calendario tras cambio |
| F107 `RescheduleVisit` | V907–910, V922 | V903 | Conservar cita confirmada hasta resolución de la propuesta | Actualizar horario solo al confirmar el cambio |
| F108 `JoinVideoVisit` | V914–915 | V813 | Verificar modalidad y permisos de audio y video | Mostrar prueba y canal alternativo |
| F109 `ExpressInterest` | V917 | V916 | Asociar mensaje al anuncio visitado | Conservar interés ante fallo |
| F110 `RecoverVisits` | V918–920 | V925, V1001 | Verificar vínculo vigente y alcance del correo | Solicitar nuevo enlace al caducar |

### report

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F068 `PortfolioReport` | A1201–1203, A1206, A1209, A1211 | A202, A304, A1205, A1210 | Distinguir cobrado, esperado y gasto por periodo | Mantener filtros y mostrar periodos sin datos |
| F069 `ManageExpense` | A1204–1205, A1210 | A203, A913, A1203, A1211 | Monto, inmueble, concepto y fecha. Separar de gastos repartidos | Pedir confirmación al eliminar y recalcular balance |
| F070 `ExportReport` | A1207–1208, A1212 | A717, A1201 | Fijar filtros y formato al crear informe | Permitir repetir descarga sin crear otro reporte |

### account

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F071 `EditProfile` | A1301–1302, A1321, I801–803, I809 | A202, A1305, A1309 | Mantener usuario asignado y editar solo contacto permitido | Conservar valores válidos si falla la foto |
| F072 `ManagePaymentMethods` | A1303–1304, A1314–1316 | A1301 | Diferenciar cuenta y billetera. Confirmar retiro de medio | Restaurar medio vigente si falla |

### preferences

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F076 `AccessibilitySettings` | A1309, I807–808, V1002–1003 | A1301, I801, I804, V1001 | Aplicar escala, contraste y reducción de movimiento | Mostrar vista previa y permitir restablecer |
| F111 `ClearLocalData` | V1004–1005 | V102 | Explicar qué información se elimina en este equipo | Confirmar y conservar solicitudes remotas |

### help

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F077 `HelpCenter` | A1310–1311, I701–703, I710–712, V1001, V1010–1011 | A1301, V102, V104 | Filtrar contenido y enlaces por perfil | Sugerir contacto cuando no haya respuesta |
| F078 `SupportRequest` | A1312, A1319 | A1310 | Revisar contenido y contacto | Conservar borrador hasta recibir confirmación |

### installation

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F080 `InstallApp` | A1318, V1006 | A1301, V1001 | Verificar opción disponible en el navegador | Ofrecer instrucciones manuales |

### location

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F092 `ExploreMap` | V301–304, V307, V309, V312 | V101, V305, V308 | Compartir selección y filtros con lista | Mostrar lista equivalente al fallar el mapa |
| F093 `RequestLocation` | V305–306 | V201, V301 | Solicitar solo al elegir cercanía | Permitir selección manual de distrito |
| F094 `ListingArea` | V308, V310–311 | V401–403, V408, V411 | Usar precisión pública configurada | Mostrar referencias textuales del distrito |

### media

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F096 `PhotoGallery` | V501–511, V520–524 | V401–403, V518, V525 | Mantener anuncio, ambiente e índice válidos | Volver a cuadrícula con el foco en la miniatura |
| F097 `VirtualTour` | V512–519, V525 | V401, V1001, V1003 | Permitir cambio de ambiente por controles equivalentes | Ofrecer texto o fotos si falla la carga |

### favorites

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F098 `SaveListing` | V601–604, V614 | V107, V401, V1011 | Usar identidad pública estable por navegador | Confirmar eliminación y explicar persistencia local |
| F099 `CompareListings` | V605–608, V616 | V410, V602, V613 | Comparar atributos y periodicidades equivalentes | Marcar dato ausente sin convertirlo a cero |
| F100 `ShareSelection` | V612–613 | V602 | Incluir únicamente identificadores públicos | Mantener selección si falla el envío |

### contact

| ID y propietario | Estados | Entradas externas | Regla de coordinación | Recuperación o resultado |
| --- | --- | --- | --- | --- |
| F101 `ContactOwner` | V701–703, V708 | V310, V404, V406 | Confirmar destinatario y canal | Ofrecer canal alternativo sin la aplicación |
| F102 `SendInquiry` | V704–707, V715–718 | V204, V701, V708 | Comprobar canal y datos del interesado | Retener mensaje inválido y mostrar referencia de la respuesta |
| F103 `AvailabilityAlert` | V709–714 | V105, V213, V1004 | Verificar correo y alcance de aviso | Permitir reenvío y baja explícita |

## Recorridos de las guías

Cada recorrido tiene un ID estable que aparece en 02 y 07. Leer las operaciones en el mismo orden que los pasos. La repetición de F indica cambios dentro de la misma operación. El PNG del mapa se identifica en Archivos por área y módulo, por ejemplo `A-03-00`. El nombre del paso es el de la guía y puede diferir del texto literal del botón.

## Administrador · 155 recorridos

### A01 · Acceso y recuperación

El administrador accede con su correo. Cada departamento tiene credenciales propias para sus inquilinos.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A01.01 | Ingreso habitual | A101 Ingresar → A201 Resumen | F001 → F005 |
| A01.02 | Nuevo dispositivo | A101 Ingresar → A102 Verificar código → A201 Resumen | F001 → F001 → F005 |
| A01.03 | Primer inmueble | A101 Ingresar → A102 Verificar código → A211 Bienvenida → A305 Crear inmueble | F001 → F001 → F005 → F010 |
| A01.04 | Datos incorrectos | A101 Ingresar → A103 Revisar datos → A101 Reintentar | F001 → F001 → F001 |
| A01.05 | Recuperar acceso | A104 Dar correo → A105 Abrir enlace → A106 Crear clave → A101 Ingresar | F002 → F002 → F002 → F001 |
| A01.06 | Sesión vencida | A107 Volver a entrar → A101 Ingresar → A201 Resumen | F003 → F001 → F005 |
| A01.07 | Sin conexión | A305 Crear inmueble → A108 Reintentar → A305 Retomar datos → A306 Continuar | F010 → F004 → F010 → F010 |

### A02 · Inicio y acciones rápidas

En el celular, toca tu foto para abrir Mi gestión o usa el botón + para registrar algo nuevo. En escritorio, usa el menú lateral.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A02.01 | Barra inferior | A201 Inicio → A301 Inmuebles → A701 Cobros → A901 Mensajes | F005 → F011 → F033 → F048 |
| A02.02 | Gestión de alquileres | A201 Foto de perfil → A202 Mi gestión → A501 Alquileres → A601 Inquilinos | F005 → F006 → F019 → F027 |
| A02.03 | Gestión de servicios | A201 Foto de perfil → A202 Mi gestión → A801 Servicios | F005 → F006 → F039 |
| A02.04 | Atender solicitudes | A201 Foto de perfil → A202 Mi gestión → A910 Solicitudes | F005 → F006 → F052 |
| A02.05 | Oferta y visitas | A202 Mi gestión → A1001 Anuncios → A1101 Visitas | F006 → F055 → F061 |
| A02.06 | Reportes del negocio | A202 Mi gestión → A1201 Reportes | F006 → F068 |
| A02.07 | Cuenta y seguridad | A202 Mi gestión → A1301 Ajustes → A1306 Seguridad | F006 → F071 → F074 |
| A02.08 | Registro rápido | A201 Botón + → A203 Elegir registro → A305 Crear inmueble | F005 → F006 → F010 |
| A02.09 | Buscar por número | A201 Lupa → A204 Buscar 302 → A403 Espacio → A502 Alquiler | F005 → F007 → F014 → F019 |
| A02.10 | Sin coincidencias | A204 Búsqueda → A205 Sin resultados → A204 Probar de nuevo | F007 → F007 → F007 |
| A02.11 | Revisar avisos | A201 Campana → A206 Avisos → A207 Marcar leídos | F005 → F008 → F008 |
| A02.12 | Abrir una alerta | A206 Avisos → A707 Comprobante → A709 Confirmar → A710 Pagado | F008 → F035 → F035 → F035 |
| A02.13 | Cambiar periodo | A201 Mes → A208 Elegir periodo → A209 Cobros → A701 Detalle | F005 → F009 → F005 → F033 |
| A02.14 | Ocupación | A201 Resumen → A210 Ocupación → A401 Mapa | F005 → F005 → F014 |
| A02.15 | Ocultar importes | A201 Ícono del ojo → A212 Montos ocultos → A201 Mostrar | F005 → F005 → F005 |
| A02.16 | Primer uso | A211 Bienvenida → A305 Datos → A306 Portada → A307 Inmueble listo | F005 → F010 → F010 → F010 |

### A03 · Gestión de inmuebles

Los inmuebles agrupan espacios. Desde su ficha puedes revisar la ocupación, administrar datos y crear departamentos o habitaciones.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A03.01 | Con vacantes | A301 Inmuebles → A302 Con vacantes → A402 Espacios libres | F011 → F011 → F014 |
| A03.02 | Filtrar por distrito | A301 Inmuebles → A303 Filtrar → A302 Resultados | F011 → F011 → F011 |
| A03.03 | Abrir un inmueble | A301 Inmuebles → A304 Los Olivos → A403 Dpto. 302 → A502 Alquiler | F011 → F011 → F014 → F019 |
| A03.04 | Registrar inmueble | A203 Registrar → A305 Datos → A306 Portada → A307 Guardar → A405 Crear espacio | F006 → F010 → F010 → F010 → F015 |
| A03.05 | Editar inmueble | A304 Ficha → A308 Administrar → A309 Editar → A304 Guardar | F011 → F012 → F012 → F011 |
| A03.06 | Cambiar la foto | A304 Ficha → A308 Administrar → A310 Portada → A304 Guardar | F011 → F012 → F012 → F011 |
| A03.07 | Historial y ocupación | A304 Ficha → A308 Administrar → A412 Historial → A413 Estancia previa | F011 → F012 → F017 → F017 |
| A03.08 | Alquileres vigentes | A308 Administrar → A311 Archivo bloqueado → A501 Ver alquileres | F012 → F013 → F019 |
| A03.09 | Archivar sin contratos | A308 Administrar → A312 Archivar → A313 Archivados | F012 → F013 → F013 |
| A03.10 | Recuperar inmueble | A303 Ver archivados → A313 Restaurar → A314 Confirmación → A301 Inmuebles | F011 → F013 → F013 → F011 |
| A03.11 | Servicios y gastos | A304 Ficha → A801 Servicios → A814 Gasto común | F011 → F039 → F042 |
| A03.12 | Gastos del propietario | A304 Ficha → A1203 Gastos → A1204 Registrar | F011 → F068 → F069 |

### A04 · Espacios y disponibilidad

Toca el número de un espacio para verlo. Las acciones dependen de si está ocupado, disponible o en mantenimiento.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A04.01 | Explorar vacantes | A301 Inmuebles → A401 Mapa → A402 Libres → A416 Filtrar | F011 → F014 → F014 → F014 |
| A04.02 | Departamento ocupado | A401 Mapa → A419 Ocupados → A403 Dpto. 302 → A420 Editar | F014 → F014 → F014 → F016 |
| A04.03 | Gestión del 302 | A403 Dpto. 302 → A502 Alquiler → A607 Accesos | F014 → F019 → F029 |
| A04.04 | Departamento libre | A402 Libres → A404 Dpto. 301 → A411 Editar → A404 Guardar | F014 → F014 → F016 → F014 |
| A04.05 | Habitación | A402 Libres → A417 Habitación 303 → A421 Editar → A417 Guardar | F014 → F014 → F016 → F014 |
| A04.06 | Minidepartamento | A402 Libres → A418 Minidepa 102 → A422 Editar → A418 Guardar | F014 → F014 → F016 → F014 |
| A04.07 | Crear espacio | A203 Registrar → A405 Ubicación → A406 Tipo → A408 Características → A409 Precio y fotos | F006 → F015 → F015 → F015 → F015 |
| A04.08 | Número repetido | A405 Número → A407 Corregir → A405 Reintentar | F015 → F015 → F015 |
| A04.09 | Preparar anuncio | A409 Precio y fotos → A410 Espacio listo → A1017 Borrador → A1015 Guardados | F015 → F015 → F055 → F055 |
| A04.10 | Consultar historial | A403 Ocupado → A412 Historial → A413 Estancia anterior | F014 → F017 → F017 |
| A04.11 | Mantenimiento | A404 Disponible → A414 Bloquear → A415 Liberar → A404 Disponible | F014 → F018 → F018 → F014 |
| A04.12 | Retomar publicación | A415 Liberar → A1014 En pausa → A1008 Revisar → A1009 Publicar | F018 → F059 → F056 → F056 |
| A04.13 | Nuevo alquiler | A404 Dpto. 301 → A503 Elegir espacio → A504 Inquilino | F014 → F020 → F020 |

### A05 · Alquileres y contratos

Separa la reserva de la fecha de inicio. Al cerrar la estancia, liquida la garantía y revoca los accesos antes de reasignar.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A05.01 | Consultar contrato | A501 Alquileres → A502 Vigente → A510 Contrato → A511 Adenda | F019 → F019 → F021 → F022 |
| A05.02 | Editar condiciones | A502 Vigente → A519 Condiciones → A502 Guardar | F019 → F025 → F019 |
| A05.03 | Nuevo alquiler | A501 Alquileres → A503 Espacio → A504 Inquilino → A505 Condiciones → A506 Contrato | F019 → F020 → F020 → F020 → F020 |
| A05.04 | Registrar a la persona | A504 Inquilino → A603 Crear ficha → A604 Sin asignar → A503 Espacio → A504 Asignar | F020 → F028 → F027 → F020 → F020 |
| A05.05 | Confirmar reserva | A506 Contrato → A507 Revisar → A508 Reservado → A613 Invitación | F020 → F020 → F020 → F029 |
| A05.06 | Fechas superpuestas | A505 Condiciones → A509 Corregir fecha → A505 Reintentar | F020 → F020 → F020 |
| A05.07 | Renovar el 302 | A502 Vigente → A513 Nuevas fechas → A514 Renovado | F019 → F023 → F023 |
| A05.08 | Vence este mes | A501 Alquileres → A512 Por vencer → A521 Renovar 101 → A522 Renovado | F019 → F019 → F023 → F023 |
| A05.09 | Cerrar estancia | A502 Vigente → A515 Entrega → A516 Garantía → A517 Revisar cierre → A518 Acceso revocado | F019 → F024 → F024 → F024 → F024 |
| A05.10 | Cambiar de inquilino | A518 Cierre → A523 Nuevo inquilino → A524 Revisar acceso → A525 Invitación → A618 Nueva cuenta | F024 → F026 → F026 → F026 → F029 |
| A05.11 | Consultar archivo | A501 Alquileres → A520 Cerrados → A412 Historial → A413 Ver estancia | F019 → F019 → F017 → F017 |

### A06 · Inquilinos y credenciales

El usuario pertenece al espacio. Cada nueva estancia recibe un acceso propio y conserva separados los datos de las estancias anteriores.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A06.01 | Datos personales | A601 Inquilinos → A602 Ficha → A605 Editar → A602 Guardar | F027 → F027 → F028 → F027 |
| A06.02 | Registrar persona | A203 Registrar → A603 Datos → A604 Sin asignar → A503 Elegir espacio | F006 → F028 → F027 → F020 |
| A06.03 | Ver contrato | A602 Ficha → A502 Alquiler → A510 Contrato | F027 → F019 → F021 |
| A06.04 | Conversar | A602 Ficha → A902 Chat → A903 Adjuntar | F027 → F049 → F050 |
| A06.05 | Revisar la cuenta | A601 Inquilinos → A606 Accesos → A607 Dpto. 302 | F027 → F029 → F029 |
| A06.06 | Renovar por correo | A607 Cuenta → A608 Renovar → A609 Enlace enviado → A613 Pendientes | F029 → F030 → F030 → F029 |
| A06.07 | Entrega presencial | A607 Cuenta → A608 Renovar → A610 Clave temporal | F029 → F030 → F030 |
| A06.08 | Suspender y reactivar | A607 Cuenta → A611 Suspender → A612 Reactivar → A609 Invitación | F029 → F031 → F031 → F030 |
| A06.09 | Cerrar sesiones | A607 Cuenta → A614 Actividad → A615 Cierre remoto | F029 → F032 → F032 |
| A06.10 | Cuentas sin ocupante | A606 Accesos → A616 Inactivas → A503 Nuevo alquiler | F029 → F029 → F020 |
| A06.11 | Estancias anteriores | A601 Inquilinos → A617 Anteriores → A412 Historial → A413 Contrato previo | F027 → F027 → F017 → F017 |
| A06.12 | Reasignación del 302 | A518 Revocar acceso → A523 Nueva estancia → A524 Revisar → A525 Renovar → A618 Acceso vigente | F024 → F026 → F026 → F026 → F029 |

### A07 · Cobros y comprobantes

Antes de confirmar un comprobante, verifica el abono en la cuenta de destino. Si falta información, pide una corrección.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A07.01 | Revisar un archivo | A701 Cobros → A706 Por revisar → A707 Lucía → A708 Ver PDF | F033 → F033 → F035 → F035 |
| A07.02 | Confirmar pago | A707 Comprobante → A709 Verificar → A710 Confirmado → A711 Constancia | F035 → F035 → F035 → F036 |
| A07.03 | Corregir un cobro | A717 Pagados → A711 Constancia → A728 Corregir → A711 Actualizada | F033 → F036 → F038 → F036 |
| A07.04 | Archivo ilegible | A707 Comprobante → A712 Pedir corrección → A713 En espera → A706 Volver a revisar | F035 → F035 → F035 → F033 |
| A07.05 | Validar Yape | A706 Por revisar → A723 Andrés → A724 Verificar → A717 Pagados | F033 → F035 → F035 → F033 |
| A07.06 | Observar Yape | A723 Andrés → A725 Pedir corrección → A706 Por revisar | F035 → F035 → F033 |
| A07.07 | Deuda individual | A701 Cobros → A702 Vencidos → A703 Elena → A720 Recordar → A721 Aviso enviado | F033 → F033 → F033 → F034 → F034 |
| A07.08 | Avisar a varios | A702 Vencidos → A704 Seleccionar → A705 Avisos enviados → A901 Mensajes | F033 → F034 → F034 → F048 |
| A07.09 | Abono parcial | A703 Deuda → A714 Recibido → A715 Revisar saldo → A716 S/ 500 pendientes | F033 → F037 → F037 → F037 |
| A07.10 | Pago completo | A701 Cobros → A714 Registrar → A726 Pago íntegro → A727 Saldo al día | F033 → F037 → F037 → F033 |
| A07.11 | Posible duplicado | A714 Registrar → A719 Detener → A710 Pago existente | F037 → F037 → F035 |
| A07.12 | Buscar por persona | A701 Cobros → A722 Buscar → A707 Comprobante | F033 → F033 → F035 |
| A07.13 | Filtrar y exportar | A701 Cobros → A717 Pagados → A718 Filtrar → A717 Resultados → A1207 Exportar | F033 → F033 → F033 → F033 → F070 |

### A08 · Agua, luz y gastos comunes

Ejemplo en Los Olivos. Un recibo de S/ 240 entre cinco departamentos da S/ 48 por espacio. Los otros métodos son alternativas.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A08.01 | Registrar agua | A801 Servicios → A802 Recibo → A803 Repartir → A804 Participantes → A803 Volver | F039 → F040 → F040 → F040 → F040 |
| A08.02 | Partes iguales | A803 Por igual → A808 Ver detalle → A809 Confirmar → A816 Historial | F040 → F040 → F040 → F039 |
| A08.03 | Por residentes | A803 Personas → A805 Cálculo → A821 Residentes → A827 Revisar → A829 Confirmar | F040 → F040 → F040 → F040 → F040 |
| A08.04 | Por consumo | A803 Consumo → A806 Lecturas → A828 Revisar → A829 Confirmar | F040 → F040 → F040 → F040 |
| A08.05 | Lectura incompleta | A806 Lecturas → A807 Diferencia → A806 Recalcular → A828 Revisar | F040 → F040 → F040 → F040 |
| A08.06 | Registrar luz | A801 Servicios → A810 Lectura → A812 Cálculo → A813 Agregar → A701 Cobros | F039 → F041 → F041 → F041 → F033 |
| A08.07 | Lectura menor | A810 Lectura → A811 Advertencia → A822 Medidor nuevo → A810 Actualizar | F041 → F041 → F040 → F041 |
| A08.08 | Gasto común | A801 Servicios → A814 Importe → A815 Distribuir → A816 Historial | F039 → F042 → F042 → F039 |
| A08.09 | Ajuste tras el pago | A816 Historial → A824 Recibo de agua → A817 Corregir → A818 Ajuste | F039 → F046 → F043 → F043 |
| A08.10 | Archivos de luz | A801 Servicios → A823 Recibos → A825 Ver archivo → A826 Consumos | F039 → F039 → F046 → F044 |
| A08.11 | Comparar y exportar | A801 Servicios → A819 Agua → A826 Luz → A830 Exportar | F039 → F044 → F044 → F047 |
| A08.12 | Configurar servicios | A801 Servicios → A820 Preferencias → A801 Guardar | F039 → F045 → F039 |

### A09 · Chat y mantenimiento

Un aviso grupal llega a cada persona por separado. En mantenimiento, el reporte reúne la respuesta, la visita técnica y los gastos.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A09.01 | Iniciar un chat | A901 Mensajes → A906 Buscar → A902 Conversación | F048 → F048 → F049 |
| A09.02 | Resolver una duda | A902 Chat → A903 Adjuntar → A904 Revisar envío → A905 Enviado | F049 → F050 → F050 → F049 |
| A09.03 | Error al enviar | A904 Enviar → A917 Reintentar → A905 Enviado | F050 → F049 → F049 |
| A09.04 | Buscar un mensaje | A902 Chat → A919 Buscar → A905 Ir al mensaje | F049 → F048 → F049 |
| A09.05 | Ver compartidos | A905 Chat → A918 Archivos → A824 Recibo de agua | F049 → F054 → F046 |
| A09.06 | Acordar renovación | A901 Mensajes → A921 Andrés → A521 Renovar → A522 Confirmación | F048 → F049 → F023 → F023 |
| A09.07 | Aviso al edificio | A901 Mensajes → A907 Redactar → A908 Confirmar → A909 Aviso enviado | F048 → F051 → F051 → F051 |
| A09.08 | Atender un reporte | A901 Mensajes → A910 Solicitudes → A911 Reporte → A912 Programar → A913 Seguimiento | F048 → F052 → F052 → F053 → F052 |
| A09.09 | Gasto de reparación | A913 Seguimiento → A1204 Registrar → A1205 Detalle | F052 → F069 → F069 |
| A09.10 | Cerrar el reporte | A913 Seguimiento → A914 Resolver → A915 Resuelta | F052 → F053 → F053 |
| A09.11 | Registrar incidencia | A203 Registrar → A916 Incidencia → A920 Todas → A910 Abiertas | F006 → F087 → F052 → F052 |

### A10 · Publicaciones y catálogo

El QR de un anuncio abre un espacio concreto. El QR general conduce al catálogo y refleja las publicaciones activas.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A10.01 | Crear anuncio | A203 Registrar → A1003 Espacio → A1004 Descripción → A1005 Galería → A1008 Revisar | F006 → F056 → F056 → F056 → F056 |
| A10.02 | Subir y ordenar | A1005 Galería → A1022 Subir fotos → A1005 Fotos → A1018 Portada → A1005 Guardar | F056 → F056 → F056 → F056 → F056 |
| A10.03 | Recorrido virtual | A1005 Galería → A1006 Enlazar 360° → A1005 Guardar | F056 → F056 → F056 |
| A10.04 | Revisar y publicar | A1008 Revisión → A1007 Vista pública → A1008 Volver → A1009 Publicar → A1002 Gestionar | F056 → F057 → F056 → F056 → F055 |
| A10.05 | Editar datos | A1001 Publicados → A1002 Anuncio → A1012 Editar → A1023 Ubicación → A1012 Guardar | F055 → F055 → F056 → F056 → F056 |
| A10.06 | Compartir un anuncio | A1002 Anuncio → A1010 QR individual → A1021 Compartir | F055 → F058 → F058 |
| A10.07 | Compartir catálogo | A1001 Publicados → A1011 QR general → A1019 Catálogo → A1007 Casa Grau | F055 → F058 → F060 → F057 |
| A10.08 | Pausar y reactivar | A1002 Anuncio → A1013 Pausar → A1014 En pausa → A1008 Revisar → A1009 Reactivar | F055 → F059 → F059 → F056 → F056 |
| A10.09 | Guardar borrador | A410 Espacio nuevo → A1017 Borrador → A1015 Guardados | F015 → F055 → F055 |
| A10.10 | Eliminar borrador | A1015 Borradores → A1017 Casa Prado → A1020 Eliminar → A1015 Volver | F055 → F055 → F059 → F055 |
| A10.11 | Retomar Casa Grau | A1015 Borradores → A1004 Descripción → A1005 Fotos → A1008 Revisar | F055 → F056 → F056 → F056 |
| A10.12 | Visitas y actividad | A1002 Anuncio → A1016 Actividad → A1101 Visitas → A1105 Horarios | F055 → F055 → F061 → F063 |

### A11 · Agenda de visitas

La visita de Valeria en Casa Grau conecta el catálogo con la agenda. Puedes registrar el resultado e iniciar el alquiler desde el historial.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A11.01 | Atender una solicitud | A1101 Agenda → A1112 Solicitudes → A1102 Valeria → A1103 Confirmar | F061 → F061 → F061 → F061 |
| A11.02 | Rechazar y avisar | A1102 Solicitud → A1113 Rechazar → A1112 Pendientes | F061 → F061 → F061 |
| A11.03 | Cambiar de hora | A1103 Confirmada → A1104 Proponer hora → A1110 En espera | F061 → F062 → F062 |
| A11.04 | Contactar al visitante | A1103 Visita → A1115 Contactar | F061 → F067 |
| A11.05 | Cancelar reserva | A1103 Visita → A1107 Cancelar → A1111 Aviso enviado → A1101 Agenda | F061 → F065 → F065 → F061 |
| A11.06 | Definir horarios | A1002 Anuncio → A1105 Horarios → A1114 Añadir turno → A1105 Guardar | F055 → F063 → F063 → F063 |
| A11.07 | Agendar manualmente | A203 Registrar → A1106 Persona y hora → A1103 Confirmación | F006 → F064 → F061 |
| A11.08 | Resolver cruce | A1106 Nueva visita → A1116 Turno ocupado → A1106 Corregir | F064 → F062 → F064 |
| A11.09 | Registrar resultado | A1101 Agenda → A1103 Visita → A1108 Resultado → A1109 Historial | F061 → F061 → F066 → F061 |
| A11.10 | Pasar a contrato | A1109 Historial → A503 Espacio → A504 Persona → A505 Condiciones → A506 Contrato | F061 → F020 → F020 → F020 → F020 |

### A12 · Gastos y reportes

El balance descuenta del dinero cobrado los gastos del propietario. Las deudas pendientes se muestran por separado.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A12.01 | Consultar balance | A202 Mi gestión → A1201 Balance → A1209 Filtros → A1201 Resultado | F006 → F068 → F068 → F068 |
| A12.02 | Comparar ingresos | A1201 Balance → A1202 Ingresos → A701 Cobros | F068 → F068 → F033 |
| A12.03 | Revisar vencidos | A1201 Balance → A702 Vencidos → A703 Deuda | F068 → F033 → F033 |
| A12.04 | Gasto propio | A203 Registrar → A1204 Gasto → A1205 Detalle → A1203 Gastos | F006 → F069 → F069 → F068 |
| A12.05 | Editar movimiento | A1203 Gastos → A1211 Movimientos → A1205 Detalle → A1204 Editar | F068 → F068 → F069 → F069 |
| A12.06 | Eliminar un gasto | A1205 Detalle → A1210 Confirmar → A1203 Volver | F069 → F069 → F068 |
| A12.07 | Consultar ocupación | A1201 Balance → A1206 Ocupación → A401 Mapa → A402 Vacantes | F068 → F068 → F014 → F014 |
| A12.08 | Exportar a PDF | A1201 Balance → A1207 Contenido → A1208 Archivo listo → A1212 Vista previa | F068 → F070 → F070 → F070 |
| A12.09 | Cambiar formato | A1212 Vista previa → A1207 Hoja de cálculo | F070 → F070 |

### A13 · Ajustes y seguridad

En el celular, entra desde tu foto de perfil. Los ajustes de seguridad de Diego son independientes de las cuentas de los inquilinos.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| A13.01 | Editar perfil | A202 Mi gestión → A1301 Ajustes → A1302 Perfil → A1321 Foto → A1302 Guardar | F006 → F071 → F071 → F071 → F071 |
| A13.02 | Agregar cuenta | A1301 Ajustes → A1303 Medios → A1315 Agregar → A1314 Banco → A1303 Guardar | F071 → F072 → F072 → F072 → F072 |
| A13.03 | Configurar Yape | A1303 Medios → A1304 Yape → A1303 Guardar | F072 → F072 → F072 |
| A13.04 | Quitar Yape | A1303 Medios → A1304 Yape → A1316 Confirmar → A1303 Medios | F072 → F072 → F072 → F072 |
| A13.05 | Configurar avisos | A206 Notificaciones → A1305 Preferencias → A1301 Ajustes | F008 → F073 → F071 |
| A13.06 | Cambiar contraseña | A1301 Ajustes → A1306 Seguridad → A1307 Nueva clave → A1306 Guardar | F071 → F074 → F074 → F074 |
| A13.07 | Verificación en dos pasos | A1306 Seguridad → A1317 Revisar correo → A102 Verificar código | F074 → F074 → F001 |
| A13.08 | Cerrar otra sesión | A1306 Seguridad → A1308 Dispositivos → A1320 Confirmar | F074 → F075 → F075 |
| A13.09 | Ocultar saldos | A1306 Seguridad → A212 Montos ocultos → A201 Mostrar | F074 → F005 → F005 |
| A13.10 | Mejorar legibilidad | A1301 Ajustes → A1309 Accesibilidad → A1301 Aplicar | F071 → F076 → F071 |
| A13.11 | Consultar ayuda | A1310 Ayuda → A1311 Renovar clave → A606 Accesos | F077 → F077 → F029 |
| A13.12 | Ayuda sobre cobros | A1310 Ayuda → A728 Corregir cobro | F077 → F038 |
| A13.13 | Ayuda sobre servicios | A1310 Ayuda → A803 Repartir agua | F077 → F040 |
| A13.14 | Ayuda sobre catálogo | A1310 Ayuda → A1011 Compartir QR | F077 → F058 |
| A13.15 | Pedir ayuda | A1301 Ajustes → A1310 Ayuda → A1312 Consulta → A1319 Enviada | F071 → F077 → F078 → F078 |
| A13.16 | Instalar acceso directo | A1301 Ajustes → A1318 Instalar | F071 → F080 |
| A13.17 | Salir de la cuenta | A202 Mi gestión → A1313 Cerrar sesión → A101 Ingresar | F006 → F079 → F001 |

## Inquilino · 69 recorridos

### I01 · Primer ingreso y recuperación

Entra con el usuario del departamento y la clave que te entregó Diego.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| I01.01 | Primera vez | I101 Ingresar → I102 Crear clave → I201 Inicio | F001 → F001 → F081 |
| I01.02 | Acceso habitual | I101 Ingresar → I201 Inicio | F001 → F081 |
| I01.03 | Datos incorrectos | I101 Ingresar → I103 Revisar datos → I101 Reintentar | F001 → F001 → F001 |
| I01.04 | Olvidé mi contraseña | I104 Recuperar → I105 Verificar código → I106 Nueva clave → I107 Guardar → I101 Ingresar | F002 → F002 → F002 → F002 → F001 |
| I01.05 | Sin acceso al correo | I104 Recuperar → I108 Pedir ayuda | F002 → F002 |
| I01.06 | Sin conexión | I205 Reintentar → I101 Ingresar → I201 Inicio | F004 → F001 → F081 |

### I02 · Inicio y avisos

Desde la foto se abre el contrato. La campana reúne las novedades de tu estancia.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| I02.01 | Activar los avisos | I201 Inicio → I202 Campana → I804 Configurar → I808 Guardar | F081 → F008 → F073 → F076 |
| I02.02 | Leer todo | I202 Avisos → I203 Sin leer → I202 Ver todas | F008 → F008 → F008 |
| I02.03 | Abrir un mensaje | I202 Mensaje → I601 Chat con Diego | F008 → F049 |
| I02.04 | Desglose del mes | I201 Alquiler → I305 Renta de julio → I401 Total de julio | F081 → F081 → F081 |
| I02.05 | Revisar los servicios | I201 Agua → I502 Reparto → I503 Ver recibo | F081 → F086 → F046 |
| I02.06 | Consultar la luz | I201 Luz → I504 Lecturas → I505 Ver recibo | F081 → F086 → F046 |
| I02.07 | Ver movimientos | I201 Historial → I204 Mi estancia → I414 Pagos anteriores | F081 → F081 → F081 |
| I02.08 | Enviar un pago | I201 Inicio → I404 Comprobante → I406 Adjuntar → I408 Revisar → I409 En revisión | F081 → F084 → F084 → F084 → F084 |
| I02.09 | Conexión perdida | I205 Reintentar → I201 Inicio | F004 → F081 |

### I03 · Alquiler y contrato

En móvil entra desde Perfil. En escritorio elige Mi alquiler en el menú lateral.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| I03.01 | Consultar la estancia | I801 Perfil → I301 Mi alquiler → I401 Ver pagos | F071 → F082 → F081 |
| I03.02 | Abrir el contrato | I201 Contrato → I302 Vista previa → I303 Descargar | F081 → F021 → F021 |
| I03.03 | Entrar desde alquiler | I301 Mi alquiler → I302 Ver contrato → I601 Preguntar | F082 → F021 → F049 |
| I03.04 | Hablar con Diego | I301 Administrador → I304 Contacto → I601 Chat | F082 → F082 → F049 |
| I03.05 | Revisar la renta | I201 Alquiler → I305 Renta mensual → I302 Contrato | F081 → F081 → F021 |
| I03.06 | Pedir mantenimiento | I304 Contacto → I704 Reportar → I705 Revisar → I706 Enviar | F082 → F087 → F087 → F087 |
| I03.07 | Preparar la entrega | I907 Fin de alquiler → I302 Contrato → I303 Descargar | F082 → F021 → F021 |

### I04 · Pagos y comprobantes

La transferencia se hace fuera de la app. Enviar el comprobante inicia la revisión del pago.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| I04.01 | Elegir cómo pagar | I401 Por pagar → I402 Transferencia → I403 Yape o Plin | F081 → F083 → F083 |
| I04.02 | Registrar el pago | I401 Por pagar → I404 Monto → I405 Método → I406 Adjuntar → I408 Revisar | F081 → F084 → F084 → F084 → F084 |
| I04.03 | Corregir el formato | I406 Elegir archivo → I407 No admitido → I406 Reemplazar → I408 Revisar | F084 → F084 → F084 → F084 |
| I04.04 | Esperar la respuesta | I408 Enviar → I409 En revisión → I412 Confirmado → I413 Constancia | F084 → F084 → F085 → F036 |
| I04.05 | Si Diego lo observa | I409 En revisión → I410 Ver motivo → I411 Corregir → I409 En revisión | F084 → F084 → F084 → F084 |
| I04.06 | Si falla el envío | I408 Enviar → I418 Reintentar → I409 En revisión | F084 → F084 → F084 |
| I04.07 | Pago vencido | I417 Vencido → I402 Cómo pagar → I404 Comprobante | F081 → F083 → F084 |
| I04.08 | Ver lo pagado | I415 Sin deuda → I414 Historial → I412 Detalle → I416 Ver archivo | F081 → F081 → F085 → F084 |
| I04.09 | Descargar constancia | I414 Historial → I412 Confirmado → I413 Descargar | F081 → F085 → F036 |
| I04.10 | Preguntar por el pago | I410 Ver motivo → I601 Chat con Diego | F084 → F049 |

### I05 · Agua, luz y consumos

El agua se divide entre cinco departamentos. La luz se calcula con el medidor del 302.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| I05.01 | Abrir Servicios | I801 Perfil → I501 Servicios → I401 Total del mes | F071 → F039 → F081 |
| I05.02 | Revisar agua | I501 Agua → I502 Cálculo → I503 Recibo de agua | F039 → F086 → F046 |
| I05.03 | Preguntar por el agua | I502 Consultar → I607 Escribir → I601 Ver respuesta | F086 → F049 → F049 |
| I05.04 | Revisar luz | I501 Luz → I504 Lecturas → I505 Recibo de luz | F039 → F086 → F046 |
| I05.05 | Comparar seis meses | I501 Consumos → I506 Agua del edificio → I507 Luz del 302 | F039 → F044 → F044 |
| I05.06 | Sin recibo publicado | I508 Pendientes → I204 Historial → I501 Servicios | F046 → F081 → F039 |
| I05.07 | Ver un documento | I601 Chat → I606 Compartidos → I503 Descargar | F049 → F054 → F046 |

### I06 · Mensajes y adjuntos

Escribe al administrador y revisa los archivos compartidos durante tu estancia.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| I06.01 | Consultar un cargo | I502 Agua → I607 Consulta → I601 Ver respuesta | F086 → F049 → F049 |
| I06.02 | Compartir un archivo | I601 Chat → I602 Añadir → I603 Revisar → I604 Enviar | F049 → F050 → F050 → F049 |
| I06.03 | Si no se envía | I603 Enviar → I608 Reintentar → I604 Enviado | F050 → F049 → F049 |
| I06.04 | Encontrar un mensaje | I601 Lupa → I605 Buscar → I601 Ir al mensaje | F049 → F048 → F049 |
| I06.05 | Abrir un recibo | I601 Chat → I606 Archivos → I503 Recibo de agua | F049 → F054 → F046 |
| I06.06 | Ver las fotos | I601 Chat → I606 Compartidos → I609 Sin fotos | F049 → F054 → F050 |
| I06.07 | Adjuntar un pago | I401 Pagos → I404 Comprobante → I406 Adjuntar → I408 Revisar | F081 → F084 → F084 → F084 |

### I07 · Ayuda y mantenimiento

Busca una respuesta o informa un problema y sigue el avance de la solicitud.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| I07.01 | Registrar un pago | I701 Ayuda → I702 Buscar pago → I703 Ver guía → I401 Pagos | F077 → F077 → F077 → F081 |
| I07.02 | Corregir un pago | I702 Buscar pago → I712 Ver guía → I410 Ver motivo → I411 Corregir | F077 → F077 → F084 → F084 |
| I07.03 | Entender el agua | I701 Ayuda → I710 Ver guía → I502 Reparto | F077 → F077 → F086 |
| I07.04 | Encontrar el contrato | I701 Ayuda → I711 Ver guía → I302 Ver contrato | F077 → F077 → F021 |
| I07.05 | Pedir mantenimiento | I701 Ayuda → I704 Nuevo reporte → I705 Revisar → I706 Enviado | F077 → F087 → F087 → F087 |
| I07.06 | Seguir la solicitud | I706 Ver solicitud → I708 Seguimiento → I601 Coordinar | F087 → F052 → F049 |
| I07.07 | Consultar el cierre | I701 Mis solicitudes → I707 Abiertas → I708 Ver avance → I709 Resueltas | F077 → F052 → F052 → F052 |
| I07.08 | Hablar con Diego | I701 Ayuda → I601 Mensajes | F077 → F049 |

### I08 · Perfil y preferencias

La pestaña Perfil reúne los accesos de la estancia y los ajustes personales.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| I08.01 | Editar datos | I801 Lápiz → I802 Editar datos → I803 Guardar | F071 → F071 → F071 |
| I08.02 | Cambiar la foto | I802 Cámara → I809 Elegir foto → I803 Guardar | F071 → F071 → F071 |
| I08.03 | Elegir avisos | I801 Notificaciones → I804 Preferencias → I808 Guardar | F071 → F073 → F076 |
| I08.04 | Cambiar contraseña | I801 Seguridad → I805 Cuenta → I806 Nueva clave → I810 Confirmación | F071 → F074 → F074 → F074 |
| I08.05 | Recuperar una clave | I806 Olvidé mi clave → I104 Recuperar → I105 Código → I106 Nueva clave → I107 Guardar | F074 → F002 → F002 → F002 → F002 |
| I08.06 | Ajustar la lectura | I801 Accesibilidad → I807 Personalizar → I808 Aplicar | F071 → F076 → F076 |
| I08.07 | Revisar dispositivos | I805 Seguridad → I901 Sesiones → I902 Confirmar → I903 Sesión cerrada | F074 → F075 → F075 → F075 |
| I08.08 | Volver al alquiler | I801 Perfil → I301 Mi alquiler → I302 Ver contrato | F071 → F082 → F021 |

### I09 · Sesiones y fin de estancia

El usuario del departamento se conserva. Al finalizar la estancia se corta el acceso a sus datos.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| I09.01 | Cerrar otra sesión | I805 Seguridad → I901 Dispositivos → I902 Confirmar → I903 Listo | F074 → F075 → F075 → F075 |
| I09.02 | Salir del dispositivo | I801 Perfil → I904 Cerrar sesión → I101 Ingresar | F071 → F079 → F001 |
| I09.03 | Inactividad | I906 Sesión vencida → I101 Ingresar → I201 Inicio | F003 → F001 → F081 |
| I09.04 | Guardar documentos | I907 Fin de alquiler → I302 Contrato → I303 Descargar | F082 → F021 → F021 |
| I09.05 | Guardar constancias | I907 Fin de alquiler → I414 Historial → I412 Pago → I413 Constancia | F082 → F081 → F085 → F036 |
| I09.06 | Coordinar la entrega | I907 Fin de alquiler → I601 Escribir a Diego | F082 → F049 |
| I09.07 | Fin de la estancia | I907 Preparación → I905 Acceso cerrado → I101 Otra cuenta | F082 → F088 → F001 |

## Visitante · 115 recorridos

### V01 · Acceso por QR y catálogo

El QR del catálogo abre la lista. El de un espacio lleva directamente a su ficha. Para explorar no necesitas una cuenta.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V01.01 | QR del catálogo | V109 Escanear → V101 Ver espacios → V401 Casa Grau → V801 Agendar | F090 → F060 → F057 → F104 |
| V01.02 | QR de Casa Grau | V111 Escanear → V401 Ficha directa → V404 Más detalles → V405 Costos | F090 → F057 → F095 → F095 |
| V01.03 | Escanear desde la app | V102 Menú → V109 Escanear → V101 Catálogo → V301 Mapa | F089 → F090 → F060 → F092 |
| V01.04 | Seguir explorando | V401 Corazón → V601 Guardar → V103 Explorar → V102 Menú | F057 → F098 → F060 → F089 |
| V01.05 | Vistos recientemente | V102 Menú → V110 Historial → V401 Casa Grau | F089 → F060 → F057 |
| V01.06 | Enlace incorrecto | V104 Enlace inválido → V101 Catálogo → V201 Buscar | F060 → F060 → F091 |
| V01.07 | Espacio reservado | V105 Sin visitas → V709 Crear alerta → V710 Verificar correo | F060 → F103 → F103 |
| V01.08 | Publicación pausada | V106 En pausa → V901 Mis visitas → V903 Confirmación | F060 → F105 → F105 |
| V01.09 | Conexión interrumpida | V107 Sin conexión → V108 Reintentar → V101 Catálogo | F004 → F060 → F060 |
| V01.10 | Explorar sin conexión | V107 Sin conexión → V602 Guardados | F004 → F098 |
| V01.11 | Ayuda con el código | V104 Enlace inválido → V1001 Ayuda → V1010 Cómo abrirlo | F060 → F077 → F077 |

### V02 · Búsqueda y filtros

Busca por distrito o por nombre. Combina el presupuesto y el tipo de espacio con los servicios que necesitas.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V02.01 | Buscar un distrito | V101 Catálogo → V201 Buscar → V202 Sugerencias → V203 Barranco | F060 → F091 → F091 → F060 |
| V02.02 | Elegir San Miguel | V201 Buscar → V214 Distrito → V204 San Miguel | F091 → F091 → F060 |
| V02.03 | Ver cerca de mí | V201 Buscar → V305 Permiso → V307 Ubicación | F091 → F093 → F092 |
| V02.04 | Fijar presupuesto | V101 Filtros → V205 Precio → V204 Resultados | F060 → F091 → F060 |
| V02.05 | Corregir importes | V205 Precio → V215 Revisar rango → V205 Corregir | F091 → F091 → F091 |
| V02.06 | Ambientes y baños | V205 Filtros → V206 Ambientes → V205 Aplicar → V204 Resultados | F091 → F091 → F091 → F060 |
| V02.07 | Servicios y acceso | V205 Filtros → V207 Comodidades → V205 Aplicar | F091 → F091 → F091 |
| V02.08 | Ver departamentos | V101 Depa → V210 Resultado → V401 Casa Grau | F060 → F060 → F057 |
| V02.09 | Ver minidepas | V101 Minidepa → V211 Resultado → V402 Minidepa | F060 → F060 → F057 |
| V02.10 | Ver habitaciones | V101 Habitación → V212 Resultado → V403 Habitación | F060 → F060 → F057 |
| V02.11 | Ordenar por precio | V101 Ordenar → V208 Menor precio → V209 Lista ordenada | F060 → F091 → F060 |
| V02.12 | Sin coincidencias | V205 Aplicar filtros → V213 Sin resultados → V205 Editar precio | F091 → F060 → F091 |
| V02.13 | Recibir avisos | V213 Sin resultados → V709 Crear alerta → V710 Revisar correo | F060 → F103 → F103 |
| V02.14 | Borrar búsquedas | V201 Buscar → V216 Limpiar → V101 Catálogo | F091 → F091 → F060 |

### V03 · Mapa y ubicación

El mapa público indica zonas aproximadas. La dirección del encuentro se consulta desde una visita confirmada.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V03.01 | Explorar el mapa | V101 Ver mapa → V301 Mapa → V302 S/ 1,800 → V401 Casa Grau | F060 → F092 → F092 → F057 |
| V03.02 | Ver el minidepa | V301 Mapa → V303 S/ 1,250 → V402 Minidepa → V311 Ubicación | F092 → F092 → F057 → F094 |
| V03.03 | Ver la habitación | V301 Mapa → V304 S/ 750 → V403 Habitación → V311 Ubicación | F092 → F092 → F057 → F094 |
| V03.04 | Cerca de mí | V301 Ubicarme → V305 Permitir → V307 Centrar mapa | F092 → F093 → F092 |
| V03.05 | Sin permiso | V305 Ubicación → V306 Elegir zona → V214 Distrito → V204 San Miguel | F093 → F093 → F091 → F060 |
| V03.06 | Explorar la zona | V401 Ubicación → V308 Zona → V309 Ampliar → V401 Volver a ficha | F057 → F094 → F092 → F057 |
| V03.07 | Antes de ir | V308 Ubicación → V310 Alrededores → V701 Consultar | F094 → F094 → F101 |
| V03.08 | Área sin resultados | V301 Buscar aquí → V312 Sin espacios → V301 Ampliar | F092 → F092 → F092 |
| V03.09 | Llegar a la cita | V903 Confirmada → V904 Cómo llegar | F105 → F106 |

### V04 · Detalles del alquiler

La ficha permite comparar el costo mensual con el monto de ingreso y consultar las condiciones antes de agendar.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V04.01 | Explorar la ficha | V401 Resumen → V404 Deslizar → V409 Disponibilidad → V801 Agendar | F057 → F095 → F095 → F104 |
| V04.02 | Calcular el ingreso | V404 Más detalles → V405 Costos → V406 Condiciones → V407 Requisitos | F095 → F095 → F095 → F095 |
| V04.03 | Consultar condiciones | V406 Condiciones → V701 Contacto → V702 WhatsApp | F095 → F101 → F101 |
| V04.04 | Acceso al edificio | V404 Más detalles → V408 Ingreso → V308 Zona | F095 → F095 → F094 |
| V04.05 | Ver fotografías | V401 Fotos → V501 Galería → V503 Ampliar | F057 → F096 → F096 |
| V04.06 | Visita virtual | V401 Recorrido 360° → V512 Sala → V515 Balcón | F057 → F097 → F097 |
| V04.07 | Guardar o compartir | V404 Más opciones → V410 Menú → V609 Compartir | F095 → F095 → F058 |
| V04.08 | Comparar opciones | V410 Menú → V605 Selección → V606 Comparar | F095 → F099 → F099 |
| V04.09 | Denunciar un problema | V410 Menú → V1007 Reportar → V1008 Revisar → V1009 Enviar | F095 → F112 → F112 → F112 |
| V04.10 | Minidepa | V402 Resumen → V411 Costos → V814 Horarios | F057 → F095 → F104 |
| V04.11 | Habitación | V403 Resumen → V412 Costos → V815 Horarios | F057 → F095 → F104 |
| V04.12 | Ver Las Palmeras | V411 Costos → V311 Ubicación → V204 San Miguel | F095 → F094 → F060 |

### V05 · Fotos y recorrido 360°

Toca una foto para ampliarla. En el recorrido, las flechas y las miniaturas permiten cambiar de ambiente.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V05.01 | Abrir fotos | V401 Ficha → V501 Fotos → V524 Galería completa | F057 → F096 → F096 |
| V05.02 | Recorrer las fotos | V503 Sala → V504 Cocina → V505 Dormitorio → V506 Balcón → V507 Dos camas | F096 → F096 → F096 → F096 → F096 |
| V05.03 | Ver las últimas fotos | V507 Dos camas → V508 Baño → V509 Vista al mar → V510 Fachada | F096 → F096 → F096 → F096 |
| V05.04 | Filtrar dormitorios | V501 Galería → V502 Dormitorios → V505 Principal → V507 Segundo | F096 → F096 → F096 → F096 |
| V05.05 | Ampliar la vista | V501 Galería → V506 Balcón → V511 Ampliar | F096 → F096 → F096 |
| V05.06 | Iniciar recorrido | V401 Ficha → V516 Instrucciones → V517 Cargando → V512 Sala | F057 → F097 → F097 → F097 |
| V05.07 | Cambiar de ambiente | V512 Sala → V513 Cocina → V514 Dormitorio → V512 Volver → V515 Balcón | F097 → F097 → F097 → F097 → F097 |
| V05.08 | Activar narración | V513 Cocina → V519 Escuchar → V513 Silenciar | F097 → F097 → F097 |
| V05.09 | Conexión lenta | V517 Cargando → V518 Reintentar → V501 Usar fotos | F097 → F097 → F096 |
| V05.10 | Leer una descripción | V1002 Accesibilidad → V1003 Vista previa → V525 Descripción → V503 Ver sala | F076 → F076 → F097 → F096 |
| V05.11 | Fotos del minidepa | V402 Ficha → V520 Galería → V522 Cocina | F057 → F096 → F096 |
| V05.12 | Fotos de la habitación | V403 Ficha → V521 Galería → V523 Escritorio | F057 → F096 → F096 |

### V06 · Guardados y comparación

El corazón guarda el anuncio en este dispositivo. Elige dos espacios para compararlos o comparte una selección por enlace.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V06.01 | Guardar anuncio | V401 Corazón → V601 Guardado → V602 Ver guardados | F057 → F098 → F098 |
| V06.02 | Quitar y deshacer | V602 Guardados → V603 Quitar → V614 Deshacer → V602 Guardados | F098 → F098 → F098 → F098 |
| V06.03 | Sin guardados | V604 Lista vacía → V101 Catálogo → V401 Elegir → V601 Guardar | F098 → F060 → F057 → F098 |
| V06.04 | Comparar rentas | V602 Guardados → V605 Elegir dos → V606 Comparación → V607 Ingreso → V402 Minidepa | F098 → F099 → F099 → F099 → F057 |
| V06.05 | Comparar en San Miguel | V605 Elegir dos → V608 Comparación → V403 Habitación | F099 → F099 → F057 |
| V06.06 | Depa y habitación | V605 Elegir dos → V616 Comparación → V401 Casa Grau | F099 → F099 → F057 |
| V06.07 | Compartir por QR | V401 Compartir → V609 Opciones → V610 Código QR → V111 Escanear → V401 Abrir ficha | F057 → F058 → F058 → F090 → F057 |
| V06.08 | Copiar enlace | V609 Opciones → V611 Copiado → V401 Volver | F058 → F058 → F057 |
| V06.09 | Enviar por mensaje | V609 Opciones → V615 Revisar mensaje | F058 → F058 |
| V06.10 | Compartir selección | V602 Guardados → V612 Seleccionar → V613 Enlace recibido → V606 Comparar | F098 → F100 → F100 → F099 |

### V07 · Consultas y alertas

Haz una consulta a Diego o recibe un aviso de disponibilidad. Para activar una alerta, confirma tu correo.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V07.01 | Escribir por WhatsApp | V401 Ficha → V404 Consultar → V701 Contacto → V702 Abrir WhatsApp | F057 → F095 → F101 → F101 |
| V07.02 | Sin WhatsApp | V702 Continuar → V708 Alternativas → V704 Correo | F101 → F101 → F102 |
| V07.03 | Llamar al propietario | V701 Contacto → V703 Llamar | F101 → F101 |
| V07.04 | Enviar una consulta | V701 Contacto → V704 Pregunta → V706 Enviada | F101 → F102 → F102 |
| V07.05 | Corregir el correo | V704 Datos → V705 Revisar → V704 Corregir → V706 Enviar | F102 → F102 → F102 → F102 |
| V07.06 | Continuar por enlace | V706 Correo → V707 Respuesta → V715 Responder → V706 Enviar | F102 → F102 → F102 → F102 |
| V07.07 | Crear una alerta | V709 Preferencias → V710 Verificar → V711 Alerta activa | F103 → F103 → F103 |
| V07.08 | Editar y ver anuncios | V711 Alertas → V709 Editar → V710 Verificar → V711 Activar → V203 Barranco | F103 → F103 → F103 → F103 → F060 |
| V07.09 | Volvió a estar libre | V711 Alerta activa → V714 Aviso → V401 Casa Grau | F103 → F103 → F057 |
| V07.10 | Dejar de recibir avisos | V711 Alerta → V712 Eliminar → V713 Sin alertas | F103 → F103 → F103 |
| V07.11 | Preguntar por el mini | V204 San Miguel → V716 Las Palmeras → V717 Minidepa | F060 → F102 → F102 |
| V07.12 | Consultar un cuarto | V204 San Miguel → V716 Las Palmeras → V718 Habitación | F060 → F102 → F102 |

### V08 · Solicitud de visita

Elige una visita presencial o una videollamada. Al enviar la solicitud, el turno queda pendiente de confirmación.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V08.01 | Visita presencial | V401 Casa Grau → V801 Fecha y hora → V805 Tus datos → V808 Revisar → V809 Enviar | F057 → F104 → F104 → F104 → F104 |
| V08.02 | Explorar otras fechas | V801 Julio → V803 Calendario → V801 Elegir hora | F104 → F104 → F104 |
| V08.03 | Sin turnos | V801 Cambiar día → V804 Sin horarios → V801 Sábado | F104 → F104 → F104 |
| V08.04 | Añadir una pregunta | V805 Datos → V806 Nota → V805 Guardar → V808 Revisar | F104 → F104 → F104 → F104 |
| V08.05 | Número incompleto | V805 Datos → V807 Corregir → V805 Continuar | F104 → F104 → F104 |
| V08.06 | Turno recién ocupado | V808 Confirmar → V810 Otro turno → V820 Revisar → V821 Enviar | F104 → F104 → F104 → F104 |
| V08.07 | Solicitud repetida | V808 Confirmar → V811 Ya solicitada → V902 Ver estado | F104 → F104 → F105 |
| V08.08 | Videollamada | V802 Fecha y hora → V805 Datos → V812 Revisar → V813 Enviar → V914 Confirmada | F104 → F104 → F104 → F104 → F108 |
| V08.09 | Visitar el minidepa | V402 Minidepa → V814 Agendar → V805 Datos → V816 Revisar → V818 Enviar | F057 → F104 → F104 → F104 → F104 |
| V08.10 | Visitar la habitación | V403 Habitación → V815 Agendar → V805 Datos → V817 Revisar → V819 Enviar | F057 → F104 → F104 → F104 → F104 |
| V08.11 | Revisar el estado | V809 Enviada → V902 Pendiente → V903 Confirmada | F104 → F105 → F105 |

### V09 · Seguimiento de visitas

Revisa tu cita desde el enlace privado. El horario original sigue vigente mientras la otra persona evalúa un cambio.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V09.01 | Desde el catálogo | V102 Opciones → V901 Mis visitas → V903 Confirmada | F089 → F105 → F105 |
| V09.02 | Qué llevar y cómo ir | V903 Visita → V921 Antes de ir → V904 Cómo llegar | F105 → F105 → F106 |
| V09.03 | Agenda y avisos | V903 Visita → V905 Calendario → V903 Volver → V906 Recordatorio | F105 → F106 → F105 → F106 |
| V09.04 | Proponer otro turno | V903 Visita → V907 Cambiar → V908 En espera → V910 Aceptada → V924 Calendario | F105 → F107 → F107 → F107 → F106 |
| V09.05 | Aceptar otra fecha | V909 Propuesta → V910 Aceptar → V924 Actualizar | F107 → F107 → F106 |
| V09.06 | Conservar el turno | V909 Propuesta → V922 Rechazar → V903 Original | F107 → F107 → F105 |
| V09.07 | Cancelar una visita | V903 Confirmada → V911 Cancelar → V912 Cancelada → V801 Otra fecha | F105 → F065 → F065 → F104 |
| V09.08 | Retirar solicitud | V902 Pendiente → V923 Retirar → V925 Sin visitas | F105 → F065 → F105 |
| V09.09 | Espacio reservado | V913 Diego cancela → V105 Reservado → V709 Alerta | F105 → F060 → F103 |
| V09.10 | Turno rechazado | V902 Pendiente → V926 No aceptada → V801 Ver horarios | F105 → F105 → F104 |
| V09.11 | Preparar videollamada | V813 Solicitada → V914 Confirmación → V915 Probar equipo | F104 → F108 → F108 |
| V09.12 | Después de la visita | V901 Mis visitas → V916 Historial → V917 Quiero alquilar → V407 Requisitos | F105 → F105 → F109 → F095 |
| V09.13 | Recuperar la cita | V925 Sin visitas → V918 Correo → V919 Enlace privado → V901 Mis visitas | F105 → F110 → F110 → F105 |
| V09.14 | Enlace vencido | V920 Caducado → V918 Recuperar → V919 Revisar correo | F110 → F110 → F110 |

### V10 · Ayuda y accesibilidad

Personaliza el tamaño de texto y el movimiento. También puedes administrar tu historial o reportar datos incorrectos.

| Flujo | Objetivo | Pasos documentados | Operación por paso |
| --- | --- | --- | --- |
| V10.01 | Abrir la ayuda | V102 Opciones → V1001 Ayuda → V1010 Acceso por QR → V101 Catálogo | F089 → F077 → F077 → F060 |
| V10.02 | Encontrar guardados | V1001 Ayuda → V1011 Instrucciones → V602 Guardados | F077 → F077 → F098 |
| V10.03 | Costos del alquiler | V1001 Ayuda → V405 Gastos → V406 Condiciones | F077 → F095 → F095 |
| V10.04 | Recuperar una visita | V1001 Ayuda → V918 Recuperar → V919 Enlace | F077 → F110 → F110 |
| V10.05 | Guía del recorrido | V1001 Ayuda → V516 Instrucciones → V512 Recorrido | F077 → F097 → F097 |
| V10.06 | Ajustar la lectura | V1001 Ayuda → V1002 Accesibilidad → V1003 Vista previa → V525 Descripción | F077 → F076 → F076 → F097 |
| V10.07 | Privacidad | V102 Opciones → V1004 Preferencias → V1005 Borrar historial → V216 Sin búsquedas | F089 → F111 → F111 → F091 |
| V10.08 | Administrar alertas | V1004 Privacidad → V711 Alertas → V712 Eliminar | F111 → F103 → F103 |
| V10.09 | Instalar acceso directo | V1001 Ayuda → V1006 Instalar → V101 Catálogo | F077 → F080 → F060 |
| V10.10 | Reportar anuncio | V410 Opciones → V1007 Motivo → V1008 Revisar → V1009 Reportado | F095 → F112 → F112 → F112 |

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
