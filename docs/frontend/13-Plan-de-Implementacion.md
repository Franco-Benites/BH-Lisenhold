# Plan de implementación por dependencias

**BH-Lisenhold** · Arquitectura frontend · 13 / 14 · 28 de diciembre de 2026

## Orden de trabajo

Las prioridades de 07 señalan **primera necesidad de construcción**. Las fases de 02 señalan integración del módulo completo. Una operación puede empezar con una lectura pequeña y crecer después. No se asignan semanas sin información de equipo y servicios.

La primera demostración útil es un propietario que entra, crea un inmueble y registra un espacio. El primer recorrido entre perfiles es dar de alta una estancia y permitir que su ocupante consulte el contrato. El segundo vincula envío, revisión y corrección de un comprobante.

| Fase | Resultado | Módulos | Pares integrados | Unidades nuevas | Pares acumulados |
| --- | --- | --- | --- | --- | --- |
| P0 | Fundamentos y accesibilidad | — | 0 | 15 | 0 |
| P1 | Acceso, perfiles y sesión | A01, A13, I01, I08, I09 | 54 | 41 | 54 |
| P2 | Cartera, espacios e inicio | A02, A03, A04 | 48 | 27 | 102 |
| P3 | Personas, estancia y contrato | A05, A06, I03 | 48 | 20 | 150 |
| P4 | Cobros y comprobantes | A07, I02, I04 | 51 | 12 | 201 |
| P5 | Agua, electricidad y gastos comunes | A08, I05 | 38 | 13 | 239 |
| P6 | Comunicación y mantenimiento | A09, I06, I07 | 42 | 12 | 281 |
| P7 | Publicación y experiencia pública | A10, V01, V02, V03, V04, V05, V06, V10 | 126 | 37 | 407 |
| P8 | Consultas y visitas | A11, V07, V08, V09 | 81 | 18 | 488 |
| P9 | Gastos, reportes y cierre de integración | A12 | 12 | 3 | 500 |

- P0 es una base de 15 piezas. Las demás se implementan al incorporarse sus consumidores.
- F082 aparece en I907 antes de integrar I301 en P3. F081 aparece en I305 antes de integrar el panel y pagos de P4. En cada caso se introduce solo el subconjunto del contrato ya utilizado.
- En P2, mostrar únicamente accesos implementados del registro rápido. A203 se completa al incorporar cada destino. Los importes de prueba del resumen se sustituyen por consultas reales en P4 y P5.
- El catálogo público puede desarrollarse desde que exista un modelo de publicación y disponibilidad. Reservar agendamiento y seguimiento para P8.
- Una prueba que cruza fases se completa cuando esté integrada la última vista involucrada. Probar permisos, accesibilidad y fallos desde la primera fase.

## P0 · Fundamentos y accesibilidad

Acordar modelo de tokens, iconos, tipografía, control de foco, superficies y contratos de error. Construir primero un botón, campo, menú y superficie temporal en ambos temas.

**Dependencias** — Paletas, necesidades de acceso y decisiones de tecnología.

**Reutilización posterior** — Todos los módulos. U14 se reutiliza en los 131 pares de superposición.

**Criterio de salida** — Cambiar el alias de inmueble en un punto, verificar los dos temas y recorrer una superficie temporal completa con teclado.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U01 Icon, U02 Text, U03 Button, U04 IconButton, U05 Surface, U06 Badge, U08 Image, U09 ListRow, U12 Alert, U13 ResultState, U14 Overlay, U15 FormField, U16 Input, U44 NavigationBar, U45 PageHeader |

Usar A305, I404, V401 y A803 como referencias de prueba de los componentes base. Las pantallas completas se integran en fases posteriores.

## P1 · Acceso, perfiles y sesión

Separar las tres áreas, acceso privado, recuperación, equipos, cierre, preferencias, ayuda inicial y comportamiento sin conexión. Usar un contrato de estancia de prueba para I907.

**Dependencias** — P0 y contratos de sesión, verificación y alcance.

**Reutilización posterior** — Identidad, dispositivo, ayuda, preferencias, acceso renovable y contexto por perfil.

**Criterio de salida** — Distinguir credenciales inválidas, sesión vencida, estancia cerrada y equipo actual. Probar cierre en dos pestañas y limpieza del contexto.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U07 Avatar, U10 KeyValue, U11 Divider, U17 Select, U18 TextArea, U19 SearchField, U20 CodeInput, U21 Switch, U22 ChoiceRow, U23 SegmentedControl, U25 ActionMenu, U26 FileRow, U32 Metric, U34 Timeline |
| Negocio compartido | B01 PropertySummary, B02 UnitIdentity, B05 ContactSummary, B10 SessionDevice, B14 ContractSummary |
| Área | R01 AdminSidebar, R03 AdminTopbar, R04 AdminContextPanel, R07 TenantSidebar, R08 TenantBottomNavigation |
| Funcionalidad | F001 SignIn, F002 RecoverAccess, F003 SessionExpiry, F004 RecoverConnection, F071 EditProfile, F072 ManagePaymentMethods, F073 NotificationSettings, F074 SecuritySettings, F075 ManageSessions, F076 AccessibilitySettings, F077 HelpCenter, F078 SupportRequest, F079 SignOut, F080 InstallApp, F082 MyLease, F088 StayEnded |
| Local | L05 StayEndNotice |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A01 Acceso y recuperación | A101–108 | U01, U02, U03, U04, U05, U08, U12, U13, U15, U16 |
| A13 Ajustes y seguridad | A1301–1321 | U01, U02, U03, U04, U05, U08, U09, U12, U13, U14, U15, U16, U44, U45 |
| I01 Primer ingreso y recuperación | I101–108 | U01, U02, U03, U04, U05, U08, U12, U13, U15, U16 |
| I08 Perfil y preferencias | I801–810 | U01, U02, U03, U04, U05, U08, U09, U12, U13, U14, U15, U16, U44, U45 |
| I09 Sesiones y fin de estancia | I901–907 | U01, U02, U03, U04, U05, U08, U09, U12, U13, U14, U44, U45 |

**Recorridos que ya pueden probarse completos** (24) — A01.04, A01.05, A13.02, A13.03, A13.04, A13.06, A13.07, A13.08, A13.10, A13.15, A13.16, I01.03, I01.04, I01.05, I08.01, I08.02, I08.03, I08.04, I08.05, I08.06, I08.07, I09.01, I09.02, I09.07.

## P2 · Cartera, espacios e inicio

Implementar la primera tarea completa A211 → A305 → A306 → A307 → A405. Incorporar barra inferior, búsqueda, filtros, disponibilidad y agenda de acciones rápidas.

**Dependencias** — P0–P1 y contratos de propiedad, espacio y métricas.

**Reutilización posterior** — F010, F015, navegación inferior, filtros, selección de periodo y avisos.

**Criterio de salida** — Crear desde bienvenida y registro rápido con la misma validación. Verificar reintento, número repetido, bloqueo y regreso al filtro original.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U24 ChipGroup, U28 StepIndicator, U29 ProgressBar, U30 DonutChart, U35 PhotoStrip, U47 FilterPanel, U48 StatusTicket, U49 SelectableGrid |
| Negocio compartido | B12 NoticeSummary |
| Área | R02 AdminBottomNavigation, R05 AdminOccupancy, R06 AdminUnitGrid |
| Funcionalidad | F005 DashboardSummary, F006 QuickActions, F007 SearchPortfolio, F008 NotificationInbox, F009 SelectPeriod, F010 RegisterProperty, F011 BrowseProperties, F012 EditProperty, F013 ArchiveProperty, F014 BrowseUnits, F015 RegisterUnit, F016 EditUnit, F017 OccupancyHistory, F018 BlockUnit |
| Local | L01 FirstPropertyIntro |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A02 Inicio y acciones rápidas | A201–212 | B01, B05, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U13, U14, U15, U17, U19, U22, U23, U25, U32, U44, U45 |
| A03 Gestión de inmuebles | A301–314 | B01, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U12, U13, U14, U15, U16, U17, U21, U22, U23, U25, U32, U44, U45 |
| A04 Espacios y disponibilidad | A401–422 | B01, B02, B05, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U18, U21, U22, U23, U25, U26, U32, U44, U45 |

**Recorridos que ya pueden probarse completos** (33) — A01.01, A01.02, A01.03, A01.06, A01.07, A02.07, A02.08, A02.10, A02.11, A02.14, A02.15, A02.16, A03.01, A03.02, A03.04, A03.05, A03.06, A03.07, A03.09, A03.10, A04.01, A04.02, A04.04, A04.05, A04.06, A04.07, A04.08, A04.10, A04.11, A13.01, A13.05, A13.09, A13.17.

## P3 · Personas, estancia y contrato

Registrar persona, crear alquiler, emitir acceso, renovar, cerrar, liquidar garantía y reasignar. Conectar la lectura del contrato del inquilino.

**Dependencias** — P1–P2, identidad de cuenta, vigencia y documentos autorizados.

**Reutilización posterior** — Contrato, vínculo de estancia, visor de documentos y resumen de cobro.

**Criterio de salida** — Impedir cruces de fechas. Tras A518, comprobar I905 y abrir otra estancia sin recuperar documentos previos.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U27 DocumentPreview, U33 FormulaSummary |
| Negocio compartido | B06 ChargeSummary |
| Funcionalidad | F019 BrowseLeases, F020 RegisterLease, F021 ViewContract, F022 AttachAddendum, F023 RenewLease, F024 CloseLease, F025 EditLease, F026 ReassignUnit, F027 BrowseResidents, F028 RegisterTenant, F029 InspectAccess, F030 RenewAccess, F031 SuspendAccess, F032 RevokeTenantSessions, F081 TenantBalance |
| Local | L02 DepositSettlement, L03 HandoverChecklist |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A05 Alquileres y contratos | A501–525 | B01, B02, B05, B14, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U19, U21, U22, U23, U25, U26, U28, U32, U44, U45, U48 |
| A06 Inquilinos y credenciales | A601–618 | B02, B05, B10, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U19, U22, U23, U24, U25, U44, U45, U48 |
| I03 Alquiler y contrato | I301–305 | B01, B02, B05, B14, F082, R07, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U11, U12, U13, U26, U32, U44, U45 |

**Recorridos que ya pueden probarse completos** (32) — A02.02, A02.09, A03.03, A03.08, A04.03, A04.13, A05.01, A05.02, A05.03, A05.04, A05.05, A05.06, A05.07, A05.08, A05.09, A05.10, A05.11, A06.01, A06.02, A06.03, A06.05, A06.06, A06.07, A06.08, A06.09, A06.10, A06.11, A06.12, A13.11, I03.07, I08.08, I09.04.

## P4 · Cobros y comprobantes

Conectar resumen del inquilino, medios, envío, revisión, corrección, abonos, constancia y recordatorios.

**Dependencias** — P1–P3, contrato monetario y servicio de archivos.

**Reutilización posterior** — Evidencia, saldo, avisos y línea de revisión.

**Criterio de salida** — Enviar, observar, corregir y confirmar una vez. Probar adjunto rechazado, fallo incierto, pago parcial y coincidencia.

| Alcance | Piezas que se introducen |
| --- | --- |
| Negocio compartido | B07 ProofSummary |
| Área | R09 TenantBillLines |
| Funcionalidad | F033 BrowseCollections, F034 SendReminder, F035 ReviewPayment, F036 ViewReceipt, F037 RegisterPayment, F038 AdjustPayment, F083 PaymentInstructions, F084 SubmitProof, F085 PaymentConfirmation |
| Local | L04 PaymentMismatch |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A07 Cobros y comprobantes | A701–728 | B05, B06, R01, R02, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U18, U19, U21, U22, U23, U24, U25, U26, U27, U29, U32, U33, U34, U44, U45, U47, U48 |
| I02 Inicio y avisos | I201–205 | B01, B02, B06, B12, F004, F008, F081, R07, R08, U01, U02, U03, U04, U05, U06, U07, U08, U09, U12, U13, U23, U32, U44, U45 |
| I04 Pagos y comprobantes | I401–418 | B05, B06, F081, R07, R08, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U22, U23, U25, U26, U27, U32, U34, U44, U45, U48 |

**Recorridos que ya pueden probarse completos** (38) — A02.12, A02.13, A07.01, A07.02, A07.03, A07.04, A07.05, A07.06, A07.07, A07.09, A07.10, A07.11, A07.12, A13.12, I01.01, I01.02, I01.06, I02.01, I02.02, I02.04, I02.07, I02.08, I02.09, I03.01, I03.02, I03.05, I04.01, I04.02, I04.03, I04.04, I04.05, I04.06, I04.07, I04.08, I04.09, I06.07, I09.03, I09.05.

## P5 · Agua, electricidad y gastos comunes

Registrar recibo, elegir base, revisar, publicar y explicar cuota. Abrir historial y ajuste con la versión anterior.

**Dependencias** — P2–P4, integrantes por periodo, medidores, cobros y decisión de redondeo.

**Reutilización posterior** — Series de consumo, fórmula y desgloses para servicio, cobros y reportes.

**Criterio de salida** — Reproducir los tres casos de agua, bloquear falta de lectura, preservar suma en céntimos y ocultar datos de otros inquilinos.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U31 BarChart |
| Negocio compartido | B08 MeterSeries |
| Funcionalidad | F039 BrowseUtilities, F040 DistributeWater, F041 RecordElectricity, F042 DistributeExpense, F043 AdjustDistribution, F044 ConsumptionHistory, F045 ConfigureUtilities, F046 ViewUtilityBill, F047 ExportConsumption, F086 ChargeBreakdown |
| Local | L06 MissingBillNotice |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A08 Agua, luz y gastos comunes | A801–830 | B05, R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U18, U21, U22, U23, U24, U25, U26, U27, U32, U33, U44, U45, U48 |
| I05 Agua, luz y consumos | I501–508 | B06, R07, R09, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U23, U24, U26, U27, U32, U33, U44, U45 |

**Recorridos que ya pueden probarse completos** (22) — A02.03, A03.11, A08.01, A08.02, A08.03, A08.04, A08.05, A08.06, A08.07, A08.08, A08.09, A08.10, A08.11, A08.12, A13.13, I02.05, I02.06, I05.01, I05.02, I05.04, I05.05, I05.06.

## P6 · Comunicación y mantenimiento

Conectar hilo, archivos, búsqueda, envío grupal, registro de incidencia y seguimiento. Habilitar consultas con contexto desde cobros y servicios.

**Dependencias** — P1–P5 para identidad, archivos y referencias de origen. El hilo básico puede iniciarse después de P3.

**Reutilización posterior** — Conversaciones y avisos, contacto a partir de saldos, casos o ayuda.

**Criterio de salida** — Reintentar mensaje sin duplicación, impedir lectura ajena y comprobar el paso de incidencia abierta a resuelta.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U42 ChatBubble, U43 MessageComposer |
| Negocio compartido | B11 MaintenanceSummary, B13 MessageThread |
| Funcionalidad | F048 SearchConversations, F049 SendMessage, F050 SendAttachment, F051 BroadcastNotice, F052 TrackMaintenance, F053 ResolveMaintenance, F054 SharedFiles, F087 ReportIssue |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A09 Chat y mantenimiento | A901–921 | B05, R01, R02, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U12, U13, U14, U15, U16, U17, U18, U19, U21, U23, U24, U25, U26, U34, U44, U45, U48 |
| I06 Mensajes y adjuntos | I601–609 | B05, R07, R08, U01, U02, U03, U04, U05, U07, U08, U09, U12, U13, U14, U15, U18, U19, U23, U25, U26, U44, U45 |
| I07 Ayuda y mantenimiento | I701–712 | F077, R07, U01, U02, U03, U04, U05, U06, U07, U08, U09, U11, U12, U13, U14, U15, U17, U18, U19, U23, U33, U34, U44, U45, U48 |

**Recorridos que ya pueden probarse completos** (36) — A02.01, A02.04, A06.04, A07.08, A09.01, A09.02, A09.03, A09.04, A09.05, A09.06, A09.07, A09.08, A09.10, A09.11, I02.03, I03.03, I03.04, I03.06, I04.10, I05.03, I05.07, I06.01, I06.02, I06.03, I06.04, I06.05, I06.06, I07.01, I07.02, I07.03, I07.04, I07.05, I07.06, I07.07, I07.08, I09.06.

## P7 · Publicación y experiencia pública

Preparar, previsualizar, publicar y pausar. Resolver QR, navegar el catálogo oscuro, mapa, galería, recorrido, filtros, guardados y comparación.

**Dependencias** — P0–P3 y proyección pública del espacio. Puede avanzar en paralelo con P4–P6 después de acordar disponibilidad.

**Reutilización posterior** — Ficha, QR, selección de anuncio, horarios, formulario público y preferencias.

**Criterio de salida** — Comparar A1007 con V401 sin efectos reales en vista previa. Probar QR de catálogo y anuncio, pausa, GPS denegado, recorrido fallido y borrado selectivo.

| Alcance | Piezas que se introducen |
| --- | --- |
| Interfaz global | U36 DatePicker, U37 TimePicker, U38 RangeField, U39 Skeleton, U40 QrDisplay, U41 ComparisonTable, U46 MediaGrid |
| Negocio compartido | B03 ListingCard, B04 ListingSummary, B15 PublicQr |
| Área | R10 VisitorNavbar, R11 VisitorPropertyRail, R12 VisitorMap, R13 VisitorPhotoViewer |
| Funcionalidad | F055 ManageListings, F056 PublishListing, F057 ListingDetail, F058 ShareListing, F059 ChangePublication, F060 BrowseCatalog, F089 CatalogMenu, F090 OpenQr, F091 SearchListings, F092 ExploreMap, F093 RequestLocation, F094 ListingArea, F095 RentalTerms, F096 PhotoGallery, F097 VirtualTour, F098 SaveListing, F099 CompareListings, F100 ShareSelection, F111 ClearLocalData, F112 ReportListing |
| Local | L07 TourFallback, L08 LocationDenied, L09 HistoryResetPrompt |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A10 Publicaciones y catálogo | A1001–1023 | R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U18, U19, U21, U22, U23, U24, U25, U26, U28, U29, U32, U34, U35, U44, U45, U48 |
| V01 Acceso por QR y catálogo | V101–111 | F004, U01, U02, U03, U04, U05, U06, U08, U09, U12, U13, U14, U19, U24, U44, U45, U48 |
| V02 Búsqueda y filtros | V201–216 | U01, U02, U03, U04, U05, U08, U09, U12, U13, U14, U15, U17, U19, U21, U22, U23, U24, U25, U44, U45, U47 |
| V03 Mapa y ubicación | V301–312 | U01, U02, U03, U04, U05, U08, U09, U12, U13, U14, U19, U23, U24, U25, U44, U45 |
| V04 Detalles del alquiler | V401–412 | U01, U02, U03, U04, U05, U06, U08, U09, U10, U12, U14, U19, U23, U32, U33, U35, U44, U45, U48 |
| V05 Fotos y recorrido 360° | V501–525 | U01, U02, U03, U04, U05, U08, U09, U12, U13, U14, U21, U23, U24, U25, U29, U35 |
| V06 Guardados y comparación | V601–616 | U01, U02, U03, U04, U05, U08, U09, U11, U12, U13, U14, U15, U18, U19, U22, U25, U33, U35, U44, U45 |
| V10 Ayuda y accesibilidad | V1001–1011 | F076, F077, F080, U01, U02, U03, U04, U05, U06, U08, U09, U12, U13, U14, U15, U18, U19, U21, U22, U23, U25, U32, U35, U44, U45 |

**Recorridos que ya pueden probarse completos** (80) — A04.09, A04.12, A10.01, A10.02, A10.03, A10.04, A10.05, A10.06, A10.07, A10.08, A10.09, A10.10, A10.11, A13.14, V01.02, V01.03, V01.04, V01.05, V01.06, V01.09, V01.10, V01.11, V02.01, V02.02, V02.03, V02.04, V02.05, V02.06, V02.07, V02.08, V02.09, V02.10, V02.11, V02.12, V02.14, V03.01, V03.02, V03.03, V03.04, V03.05, V03.06, V03.08, V04.02, V04.04, V04.05, V04.06, V04.07, V04.08, V04.09, V04.12, V05.01, V05.02, V05.03, V05.04, V05.05, V05.06, V05.07, V05.08, V05.09, V05.10, V05.11, V05.12, V06.01, V06.02, V06.03, V06.04, V06.05, V06.06, V06.07, V06.08, V06.09, V06.10, V10.01, V10.02, V10.03, V10.05, V10.06, V10.07, V10.09, V10.10.

## P8 · Consultas y visitas

Conectar propietario y visitante, consulta, alerta, solicitud, agenda, propuesta de hora, reprogramación, cancelación y recuperación.

**Dependencias** — P1, P3 y P7. Contratos de turnos, contacto verificado, ubicación y calendario.

**Reutilización posterior** — Agenda, resúmenes de visita y conversión a alquiler desde administración.

**Criterio de salida** — Dos solicitudes al mismo turno no producen dos confirmaciones. Probar enlace vencido, cambio de hora, visita virtual y retiro pendiente.

| Alcance | Piezas que se introducen |
| --- | --- |
| Negocio compartido | B09 VisitSummary |
| Funcionalidad | F061 ReviewVisit, F062 ProposeTime, F063 ManageSlots, F064 RegisterVisit, F065 CancelVisit, F066 RecordVisitResult, F067 ContactVisitor, F101 ContactOwner, F102 SendInquiry, F103 AvailabilityAlert, F104 ScheduleVisit, F105 TrackVisit, F106 VisitLogistics, F107 RescheduleVisit, F108 JoinVideoVisit, F109 ExpressInterest, F110 RecoverVisits |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A11 Agenda de visitas | A1101–1116 | R01, R03, R04, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U18, U21, U22, U23, U25, U36, U44, U45, U48 |
| V07 Consultas y alertas | V701–718 | B03, B05, R10, R11, U01, U02, U03, U04, U05, U06, U07, U08, U09, U11, U12, U13, U14, U15, U16, U17, U18, U19, U21, U22, U32, U35, U42, U44, U45, U48 |
| V08 Solicitud de visita | V801–821 | R10, R11, U01, U02, U03, U04, U05, U06, U08, U09, U10, U12, U13, U14, U15, U16, U18, U19, U22, U23, U28, U36, U37, U44, U45, U48 |
| V09 Seguimiento de visitas | V901–926 | B03, B05, R10, R12, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U18, U19, U21, U22, U23, U25, U34, U35, U36, U37, U42, U44, U45, U48 |

**Recorridos que ya pueden probarse completos** (61) — A02.05, A10.12, A11.01, A11.02, A11.03, A11.04, A11.05, A11.06, A11.07, A11.08, A11.09, A11.10, V01.01, V01.07, V01.08, V02.13, V03.07, V03.09, V04.01, V04.03, V04.10, V04.11, V07.01, V07.02, V07.03, V07.04, V07.05, V07.06, V07.07, V07.08, V07.09, V07.10, V07.11, V07.12, V08.01, V08.02, V08.03, V08.04, V08.05, V08.06, V08.07, V08.08, V08.09, V08.10, V08.11, V09.01, V09.02, V09.03, V09.04, V09.05, V09.06, V09.07, V09.08, V09.09, V09.10, V09.11, V09.12, V09.13, V09.14, V10.04, V10.08.

## P9 · Gastos, reportes y cierre de integración

Completar gastos del negocio, filtros y descarga. Integrar accesos aplazados del resumen. Revisar los mapas de las tres áreas y el comportamiento instalado.

**Dependencias** — P2–P5 para datos financieros. P6–P8 para la verificación integral del producto.

**Reutilización posterior** — Consultas agrupadas, exportación y pruebas de regresión entre áreas.

**Criterio de salida** — Conciliar periodo e importes de tablero y reporte. Verificar exportaciones restringidas y documentar resultado de los 339 recorridos, incidencias y resolución.

| Alcance | Piezas que se introducen |
| --- | --- |
| Funcionalidad | F068 PortfolioReport, F069 ManageExpense, F070 ExportReport |

| Módulo | Vistas en ambos formatos | Reutiliza de fases anteriores |
| --- | --- | --- |
| A12 Gastos y reportes | A1201–1212 | R01, R03, R04, R05, U01, U02, U03, U04, U05, U06, U07, U08, U09, U10, U12, U13, U14, U15, U16, U17, U22, U24, U25, U26, U27, U29, U30, U31, U32, U33, U44, U45, U47 |

**Recorridos que ya pueden probarse completos** (13) — A02.06, A03.12, A07.13, A09.09, A12.01, A12.02, A12.03, A12.04, A12.05, A12.06, A12.07, A12.08, A12.09.

## Seguimiento de ejecución

Para cada flujo de 08 registrar móvil, escritorio, resultado esperado, evidencia de ejecución y defectos. Añadir pruebas negativas de 11 y criterios de revisión de 12. Un recorrido visto en un mockup sigue sin probarse en producto hasta que una ejecución reproduzca sus pasos. Al cerrar la fase, revisar los accesos que estuvieron diferidos y retirar cualquier dato de prueba del camino de producción.

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
