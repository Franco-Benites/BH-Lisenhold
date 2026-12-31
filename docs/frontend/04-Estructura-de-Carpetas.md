# Estructura de carpetas y archivos del frontend

**BH-Lisenhold** · Arquitectura frontend · 04 / 14 · 28 de diciembre de 2026

## Cómo usar este plano

Estas son **rutas previstas**. La tabla de páginas cubre los 32 módulos y la de componentes sitúa los 198 propietarios. Crear los directorios al implementar su primer consumidor. Los archivos de soporte se añaden al aparecer la responsabilidad descrita. El inventario no exige crear 500 archivos de página.

## Raíz y soporte transversal

| Ubicación propuesta | Responsabilidad |
| --- | --- |
| `FRONTEND_ARCHITECTURE.md` | Reglas de entrada al repositorio. |
| `docs/frontend/` | Copias coordinadas de los 14 entregables numerados. |
| `public/manifest.webmanifest` · `public/icons/` | Configuración de instalación y recursos del lanzador. |
| `src/main.tsx` · `src/app/App.tsx` | Inicio y composición de proveedores, rutas y límites de error. |
| `src/app/config/env.ts` · `src/app/config/locales.ts` | Configuración pública y valores iniciales es-PE, PEN y America/Lima. |
| `src/app/router/routes.ts` · `src/app/router/returnTo.ts` | Montar los tres manifiestos de área y resolver retorno permitido. |
| `src/app/auth/session.ts` · `src/app/auth/capabilities.ts` · `src/app/auth/guard.ts` | Sesión efectiva, comprobación de alcance y salida por revocación. |
| `src/app/providers/QueryProvider.tsx` · `src/app/providers/PreferencesProvider.tsx` | Ciclo de vida de caché y preferencias. |
| `src/app/errors/AppErrorBoundary.tsx` · `src/app/errors/OfflineBoundary.tsx` | Fallos de arranque o conectividad general. Errores de negocio se quedan en la operación. |
| `src/app/pwa/service-worker.ts` · `src/app/pwa/update.ts` | Recursos versionados, actualización e instalación. |
| `src/shared/api/client.ts` · `src/shared/api/problem.ts` · `src/shared/api/upload.ts` | Transporte, normalización de fallos y subida cancelable. Sin rutas del negocio. |
| `src/shared/icons/registry.ts` · `src/shared/icons/Icon.tsx` | Alias y único adaptador de iconos. |
| `src/shared/tokens/foundation.ts` · `src/shared/tokens/semantic.ts` · `src/shared/tokens/components.ts` | Escalas base, intención por tema y ajustes de cada familia. |
| `src/shared/styles/base.css` · `src/shared/styles/theme.css` · `src/shared/styles/motion.css` | Normalización, variables derivadas de tokens y movimiento reducido. |
| `src/shared/hooks/useFocusReturn.ts` · `src/shared/hooks/useMediaPreference.ts` | Comportamientos reutilizables de foco y preferencias visuales. |
| `src/shared/utils/money.ts` · `src/shared/utils/date.ts` · `src/shared/types/result.ts` | Formateo y resultado genérico. El reparto del agua vive en su dominio. |
| `src/shared/constants/locale.ts` | Tipos y claves de configuración aceptados. Los valores activos se eligen en app/config. |
| `src/shared/ui/` | Primitivas de presentación U02–U49. Una entrada por familia. |
| `src/assets/brand/` · `src/assets/illustrations/` · `src/assets/fonts/` | Marca, ilustraciones y fuentes de distribución autorizada. Fotos de inmuebles y documentos son datos remotos. |
| `tests/flows/` · `tests/fixtures/` · `tests/architecture/` | Pruebas entre áreas, datos sintéticos y reglas de dependencias. Pruebas unitarias junto al módulo. |

## Áreas

Cada archivo `routes.ts` declara páginas y permisos requeridos. `navigation.ts` referencia esas rutas por ID. El contenedor usa esa lista para construir la navegación que corresponda. Las páginas de acceso se muestran fuera del contenedor privado.

### Administrador

`src/areas/admin/routes.ts`, `src/areas/admin/navigation.ts`, `src/areas/admin/layouts/AdminLayout.tsx`, `src/areas/admin/permissions.ts`

| Módulo | Página anfitriona | Vistas de origen | Operaciones utilizadas |
| --- | --- | --- | --- |
| A01 | `src/areas/admin/pages/AdminAccess/AdminAccessPage.tsx` | A101–108 | F001, F002, F003, F004 |
| A02 | `src/areas/admin/pages/Dashboard/DashboardPage.tsx` | A201–212 | F005, F006, F007, F008, F009 |
| A03 | `src/areas/admin/pages/Properties/PropertiesPage.tsx` | A301–314 | F010, F011, F012, F013 |
| A04 | `src/areas/admin/pages/Units/UnitsPage.tsx` | A401–422 | F014, F015, F016, F017, F018 |
| A05 | `src/areas/admin/pages/Leases/LeasesPage.tsx` | A501–525 | F019, F020, F021, F022, F023, F024, F025, F026 |
| A06 | `src/areas/admin/pages/Residents/ResidentsPage.tsx` | A601–618 | F027, F028, F029, F030, F031, F032 |
| A07 | `src/areas/admin/pages/Collections/CollectionsPage.tsx` | A701–728 | F033, F034, F035, F036, F037, F038 |
| A08 | `src/areas/admin/pages/Utilities/UtilitiesPage.tsx` | A801–830 | F039, F040, F041, F042, F043, F044, F045, F046, F047 |
| A09 | `src/areas/admin/pages/Inbox/InboxPage.tsx` | A901–921 | F048, F049, F050, F051, F052, F053, F054, F087 |
| A10 | `src/areas/admin/pages/Listings/ListingsPage.tsx` | A1001–1023 | F055, F056, F057, F058, F059, F060 |
| A11 | `src/areas/admin/pages/VisitAgenda/VisitAgendaPage.tsx` | A1101–1116 | F061, F062, F063, F064, F065, F066, F067 |
| A12 | `src/areas/admin/pages/Reports/ReportsPage.tsx` | A1201–1212 | F068, F069, F070 |
| A13 | `src/areas/admin/pages/AdminSettings/AdminSettingsPage.tsx` | A1301–1321 | F071, F072, F073, F074, F075, F076, F077, F078, F079, F080 |

### Inquilino

`src/areas/tenant/routes.ts`, `src/areas/tenant/navigation.ts`, `src/areas/tenant/layouts/TenantLayout.tsx`, `src/areas/tenant/permissions.ts`

| Módulo | Página anfitriona | Vistas de origen | Operaciones utilizadas |
| --- | --- | --- | --- |
| I01 | `src/areas/tenant/pages/TenantAccess/TenantAccessPage.tsx` | I101–108 | F001, F002 |
| I02 | `src/areas/tenant/pages/TenantHome/TenantHomePage.tsx` | I201–205 | F004, F008, F081 |
| I03 | `src/areas/tenant/pages/MyLease/MyLeasePage.tsx` | I301–305 | F021, F081, F082 |
| I04 | `src/areas/tenant/pages/Payments/PaymentsPage.tsx` | I401–418 | F036, F081, F083, F084, F085 |
| I05 | `src/areas/tenant/pages/MyServices/MyServicesPage.tsx` | I501–508 | F039, F044, F046, F086 |
| I06 | `src/areas/tenant/pages/Messages/MessagesPage.tsx` | I601–609 | F048, F049, F050, F054 |
| I07 | `src/areas/tenant/pages/TenantHelp/TenantHelpPage.tsx` | I701–712 | F052, F077, F087 |
| I08 | `src/areas/tenant/pages/Profile/ProfilePage.tsx` | I801–810 | F071, F073, F074, F076 |
| I09 | `src/areas/tenant/pages/Sessions/SessionsPage.tsx` | I901–907 | F003, F075, F079, F082, F088 |

### Visitante

`src/areas/visitor/routes.ts`, `src/areas/visitor/navigation.ts`, `src/areas/visitor/layouts/VisitorLayout.tsx`, `src/areas/visitor/permissions.ts`

| Módulo | Página anfitriona | Vistas de origen | Operaciones utilizadas |
| --- | --- | --- | --- |
| V01 | `src/areas/visitor/pages/Catalog/CatalogPage.tsx` | V101–111 | F004, F060, F089, F090 |
| V02 | `src/areas/visitor/pages/Search/SearchPage.tsx` | V201–216 | F060, F091 |
| V03 | `src/areas/visitor/pages/Map/MapPage.tsx` | V301–312 | F092, F093, F094 |
| V04 | `src/areas/visitor/pages/Listing/ListingPage.tsx` | V401–412 | F057, F095 |
| V05 | `src/areas/visitor/pages/Gallery/GalleryPage.tsx` | V501–525 | F096, F097 |
| V06 | `src/areas/visitor/pages/Saved/SavedPage.tsx` | V601–616 | F058, F098, F099, F100 |
| V07 | `src/areas/visitor/pages/Contact/ContactPage.tsx` | V701–718 | F101, F102, F103 |
| V08 | `src/areas/visitor/pages/RequestVisit/RequestVisitPage.tsx` | V801–821 | F104 |
| V09 | `src/areas/visitor/pages/MyVisits/MyVisitsPage.tsx` | V901–926 | F065, F105, F106, F107, F108, F109, F110 |
| V10 | `src/areas/visitor/pages/PublicHelp/PublicHelpPage.tsx` | V1001–1011 | F076, F077, F080, F111, F112 |

Las páginas anfitrionas pueden delegar estados de sesión al acceso del área. I205, I905 e I906 son casos explícitos. Ver 11 para localizar los subdestinos. Un enlace directo a A305 abre la misma función que la hoja iniciada en el resumen.

## Catálogo de ubicaciones

Los nombres de dominio son carpetas. Cada fila es el archivo principal de una pieza. Las proyecciones de entidad se colocan en su subcarpeta `ui`, sus contratos en `model/types.ts` y las lecturas realmente compartidas en `api/queries.ts`. Conservar la separación de los datos públicos y privados incluso cuando la UI coincide.

### Nivel 1 · Interfaz global

| ID | Archivo | Responsabilidad |
| --- | --- | --- |
| U01 | `src/shared/icons/Icon.tsx` | Representa una acción o entidad |
| U02 | `src/shared/ui/Text.tsx` | Jerarquiza contenido |
| U03 | `src/shared/ui/Button.tsx` | Dispara una acción |
| U04 | `src/shared/ui/IconButton.tsx` | Ejecuta acción compacta |
| U05 | `src/shared/ui/Surface.tsx` | Agrupa información |
| U06 | `src/shared/ui/Badge.tsx` | Muestra una condición |
| U07 | `src/shared/ui/Avatar.tsx` | Identifica a una persona |
| U08 | `src/shared/ui/Image.tsx` | Muestra un recurso visual |
| U09 | `src/shared/ui/ListRow.tsx` | Une rótulo y dato o destino |
| U10 | `src/shared/ui/KeyValue.tsx` | Alinea atributo e importe |
| U11 | `src/shared/ui/Divider.tsx` | Delimita grupos |
| U12 | `src/shared/ui/Alert.tsx` | Explica una condición en contexto |
| U13 | `src/shared/ui/ResultState.tsx` | Explica resultado o ausencia |
| U14 | `src/shared/ui/Overlay.tsx` | Interrumpe para una tarea |
| U15 | `src/shared/ui/FormField.tsx` | Asocia etiqueta, entrada y ayuda |
| U16 | `src/shared/ui/Input.tsx` | Recibe texto corto o cifra |
| U17 | `src/shared/ui/Select.tsx` | Elige una opción |
| U18 | `src/shared/ui/TextArea.tsx` | Recoge detalle libre |
| U19 | `src/shared/ui/SearchField.tsx` | Captura consulta |
| U20 | `src/shared/ui/CodeInput.tsx` | Introduce código temporal |
| U21 | `src/shared/ui/Switch.tsx` | Activa una preferencia |
| U22 | `src/shared/ui/ChoiceRow.tsx` | Escoge entre opciones |
| U23 | `src/shared/ui/SegmentedControl.tsx` | Cambia vista o valor |
| U24 | `src/shared/ui/ChipGroup.tsx` | Aplica filtros breves |
| U25 | `src/shared/ui/ActionMenu.tsx` | Agrupa destinos o fuentes |
| U26 | `src/shared/ui/FileRow.tsx` | Resume un adjunto |
| U27 | `src/shared/ui/DocumentPreview.tsx` | Permite inspeccionar documento |
| U28 | `src/shared/ui/StepIndicator.tsx` | Indica avance de formulario |
| U29 | `src/shared/ui/ProgressBar.tsx` | Representa avance lineal |
| U30 | `src/shared/ui/DonutChart.tsx` | Muestra proporción |
| U31 | `src/shared/ui/BarChart.tsx` | Compara periodos |
| U32 | `src/shared/ui/Metric.tsx` | Destaca cifra y contexto |
| U33 | `src/shared/ui/FormulaSummary.tsx` | Explica un cálculo |
| U34 | `src/shared/ui/Timeline.tsx` | Ordena eventos |
| U35 | `src/shared/ui/PhotoStrip.tsx` | Navega entre imágenes |
| U36 | `src/shared/ui/DatePicker.tsx` | Selecciona día |
| U37 | `src/shared/ui/TimePicker.tsx` | Elige horario |
| U38 | `src/shared/ui/RangeField.tsx` | Restringe intervalo |
| U39 | `src/shared/ui/Skeleton.tsx` | Anticipa contenido |
| U40 | `src/shared/ui/QrDisplay.tsx` | Presenta código compartible |
| U41 | `src/shared/ui/ComparisonTable.tsx` | Compara atributos por columna |
| U42 | `src/shared/ui/ChatBubble.tsx` | Distingue autor y entrega |
| U43 | `src/shared/ui/MessageComposer.tsx` | Redacta y envía |
| U44 | `src/shared/ui/NavigationBar.tsx` | Ordena destinos principales |
| U45 | `src/shared/ui/PageHeader.tsx` | Da contexto y retorno |
| U46 | `src/shared/ui/MediaGrid.tsx` | Agrupa mosaico de fotos |
| U47 | `src/shared/ui/FilterPanel.tsx` | Combina criterios de consulta |
| U48 | `src/shared/ui/StatusTicket.tsx` | Presenta cita y estado |
| U49 | `src/shared/ui/SelectableGrid.tsx` | Permite elegir una celda |

### Nivel 2 · Negocio compartido

| ID | Archivo | Responsabilidad |
| --- | --- | --- |
| B01 | `src/entities/property/ui/PropertySummary.tsx` | Identifica inmueble y ubicación |
| B02 | `src/entities/unit/ui/UnitIdentity.tsx` | Distingue espacio dentro del inmueble |
| B03 | `src/entities/listing/ui/ListingCard.tsx` | Resume un anuncio en una colección |
| B04 | `src/entities/listing/ui/ListingSummary.tsx` | Presenta precio, características y fotos |
| B05 | `src/entities/contact/ui/ContactSummary.tsx` | Identifica al interlocutor |
| B06 | `src/entities/billing/ui/ChargeSummary.tsx` | Explica un cargo o saldo en soles |
| B07 | `src/entities/billing/ui/ProofSummary.tsx` | Vincula comprobante, pago y estado |
| B08 | `src/entities/utility/ui/MeterSeries.tsx` | Presenta consumos por servicio |
| B09 | `src/entities/visit/ui/VisitSummary.tsx` | Identifica una solicitud o visita |
| B10 | `src/entities/identity/ui/SessionDevice.tsx` | Identifica sesión y equipo |
| B11 | `src/entities/maintenance/ui/MaintenanceSummary.tsx` | Resume incidencia y avance |
| B12 | `src/entities/notification/ui/NoticeSummary.tsx` | Asocia aviso a su contexto |
| B13 | `src/entities/messaging/ui/MessageThread.tsx` | Presenta mensajes de una conversación |
| B14 | `src/entities/lease/ui/ContractSummary.tsx` | Muestra vigencia del contrato |
| B15 | `src/entities/listing/ui/PublicQr.tsx` | Identifica el recurso de un código compartible |

### Nivel 3 · Área

| ID | Archivo | Responsabilidad |
| --- | --- | --- |
| R01 | `src/areas/admin/components/AdminSidebar.tsx` | Navegar por la cartera |
| R02 | `src/areas/admin/components/AdminBottomNavigation.tsx` | Cambiar área y abrir registro |
| R03 | `src/areas/admin/components/AdminTopbar.tsx` | Acceder a búsqueda, avisos y cuenta |
| R04 | `src/areas/admin/components/AdminContextPanel.tsx` | Conservar el alcance de la gestión |
| R05 | `src/areas/admin/components/AdminOccupancy.tsx` | Presentar ocupación de la cartera |
| R06 | `src/areas/admin/components/AdminUnitGrid.tsx` | Seleccionar unidad por disponibilidad |
| R07 | `src/areas/tenant/components/TenantSidebar.tsx` | Navegar por la estancia |
| R08 | `src/areas/tenant/components/TenantBottomNavigation.tsx` | Acceder a las cuatro secciones principales |
| R09 | `src/areas/tenant/components/TenantBillLines.tsx` | Desglosar el mes |
| R10 | `src/areas/visitor/components/VisitorNavbar.tsx` | Buscar y recuperar favoritos |
| R11 | `src/areas/visitor/components/VisitorPropertyRail.tsx` | Conservar anuncio y galería al avanzar |
| R12 | `src/areas/visitor/components/VisitorMap.tsx` | Ubicar la oferta sin exponer datos privados |
| R13 | `src/areas/visitor/components/VisitorPhotoViewer.tsx` | Recorrer imágenes a pantalla completa |

### Nivel 4 · Funcionalidad

| Dominio en features | Operaciones | Primer uso propuesto |
| --- | --- | --- |
| identity | F001, F002, F003, F074, F075, F079, F088 | P1 |
| connectivity | F004 | P1 |
| portfolio | F005, F006, F007, F009 | P2 |
| notification | F008, F073 | P1 |
| property | F010, F011, F012, F013 | P2 |
| unit | F014, F015, F016, F017, F018 | P2 |
| lease | F019, F020, F021, F022, F023, F024, F025, F026, F082 | P1 |
| resident | F027, F028 | P3 |
| access | F029, F030, F031, F032 | P3 |
| billing | F033, F034, F035, F036, F037, F038, F081, F083, F084, F085 | P3 |
| utility | F039, F040, F041, F042, F043, F044, F045, F046, F047, F086 | P5 |
| messaging | F048, F049, F050, F051, F054 | P6 |
| maintenance | F052, F053, F087 | P6 |
| publication | F055, F056, F059 | P7 |
| listing | F057, F060, F089, F090, F091, F095, F112 | P7 |
| sharing | F058 | P7 |
| visit | F061, F062, F063, F064, F065, F066, F067, F104, F105, F106, F107, F108, F109, F110 | P8 |
| report | F068, F069, F070 | P9 |
| account | F071, F072 | P1 |
| preferences | F076, F111 | P1 |
| help | F077, F078 | P1 |
| installation | F080 | P1 |
| location | F092, F093, F094 | P7 |
| media | F096, F097 | P7 |
| favorites | F098, F099, F100 | P7 |
| contact | F101, F102, F103 | P8 |

| ID | Archivo | Responsabilidad |
| --- | --- | --- |
| F001 | `src/features/identity/sign-in/SignIn.tsx` | Acceder y activar |
| F002 | `src/features/identity/recover-access/RecoverAccess.tsx` | Recuperar acceso |
| F003 | `src/features/identity/session-expiry/SessionExpiry.tsx` | Recuperar sesión vencida |
| F004 | `src/features/connectivity/recover-connection/RecoverConnection.tsx` | Recuperar conexión |
| F005 | `src/features/portfolio/dashboard-summary/DashboardSummary.tsx` | Consultar cobranza y ocupación |
| F006 | `src/features/portfolio/quick-actions/QuickActions.tsx` | Abrir gestión o registro rápido |
| F007 | `src/features/portfolio/search-portfolio/SearchPortfolio.tsx` | Buscar inmueble, persona o espacio |
| F008 | `src/features/notification/notification-inbox/NotificationInbox.tsx` | Leer avisos y marcar leídos |
| F009 | `src/features/portfolio/select-period/SelectPeriod.tsx` | Seleccionar periodo |
| F010 | `src/features/property/register-property/RegisterProperty.tsx` | Registrar inmueble |
| F011 | `src/features/property/browse-properties/BrowseProperties.tsx` | Buscar inmuebles y abrir ficha |
| F012 | `src/features/property/edit-property/EditProperty.tsx` | Editar inmueble y portada |
| F013 | `src/features/property/archive-property/ArchiveProperty.tsx` | Archivar o restaurar inmueble |
| F014 | `src/features/unit/browse-units/BrowseUnits.tsx` | Consultar disponibilidad y ficha |
| F015 | `src/features/unit/register-unit/RegisterUnit.tsx` | Crear espacio |
| F016 | `src/features/unit/edit-unit/EditUnit.tsx` | Actualizar características del espacio |
| F017 | `src/features/unit/occupancy-history/OccupancyHistory.tsx` | Consultar estancias anteriores |
| F018 | `src/features/unit/block-unit/BlockUnit.tsx` | Bloquear o reactivar espacio |
| F019 | `src/features/lease/browse-leases/BrowseLeases.tsx` | Consultar alquileres y vencimientos |
| F020 | `src/features/lease/register-lease/RegisterLease.tsx` | Crear alquiler y acceso |
| F021 | `src/features/lease/view-contract/ViewContract.tsx` | Ver o descargar contrato |
| F022 | `src/features/lease/attach-addendum/AttachAddendum.tsx` | Adjuntar adenda |
| F023 | `src/features/lease/renew-lease/RenewLease.tsx` | Renovar contrato |
| F024 | `src/features/lease/close-lease/CloseLease.tsx` | Cerrar alquiler y liquidar garantía |
| F025 | `src/features/lease/edit-lease/EditLease.tsx` | Editar condiciones |
| F026 | `src/features/lease/reassign-unit/ReassignUnit.tsx` | Asignar una nueva estancia |
| F027 | `src/features/resident/browse-residents/BrowseResidents.tsx` | Consultar directorio y anteriores |
| F028 | `src/features/resident/register-tenant/RegisterTenant.tsx` | Registrar o editar inquilino |
| F029 | `src/features/access/inspect-access/InspectAccess.tsx` | Consultar cuentas y pendientes |
| F030 | `src/features/access/renew-access/RenewAccess.tsx` | Renovar acceso e invitar |
| F031 | `src/features/access/suspend-access/SuspendAccess.tsx` | Suspender o restablecer acceso |
| F032 | `src/features/access/revoke-tenant-sessions/RevokeTenantSessions.tsx` | Cerrar sesiones del inquilino |
| F033 | `src/features/billing/browse-collections/BrowseCollections.tsx` | Consultar cobros, saldos e historial |
| F034 | `src/features/billing/send-reminder/SendReminder.tsx` | Recordar deuda individual o por lote |
| F035 | `src/features/billing/review-payment/ReviewPayment.tsx` | Confirmar u observar comprobante |
| F036 | `src/features/billing/view-receipt/ViewReceipt.tsx` | Consultar constancia de pago |
| F037 | `src/features/billing/register-payment/RegisterPayment.tsx` | Registrar abono parcial o total |
| F038 | `src/features/billing/adjust-payment/AdjustPayment.tsx` | Corregir un cobro |
| F039 | `src/features/utility/browse-utilities/BrowseUtilities.tsx` | Consultar servicios y recibos |
| F040 | `src/features/utility/distribute-water/DistributeWater.tsx` | Registrar recibo y repartir agua |
| F041 | `src/features/utility/record-electricity/RecordElectricity.tsx` | Registrar lectura y cargo de luz |
| F042 | `src/features/utility/distribute-expense/DistributeExpense.tsx` | Repartir gasto común |
| F043 | `src/features/utility/adjust-distribution/AdjustDistribution.tsx` | Corregir reparto |
| F044 | `src/features/utility/consumption-history/ConsumptionHistory.tsx` | Consultar consumos |
| F045 | `src/features/utility/configure-utilities/ConfigureUtilities.tsx` | Configurar servicios |
| F046 | `src/features/utility/view-utility-bill/ViewUtilityBill.tsx` | Consultar recibo de agua o luz |
| F047 | `src/features/utility/export-consumption/ExportConsumption.tsx` | Exportar consumos |
| F048 | `src/features/messaging/search-conversations/SearchConversations.tsx` | Buscar conversaciones y mensajes |
| F049 | `src/features/messaging/send-message/SendMessage.tsx` | Conversar y responder en contexto |
| F050 | `src/features/messaging/send-attachment/SendAttachment.tsx` | Seleccionar y enviar adjunto |
| F051 | `src/features/messaging/broadcast-notice/BroadcastNotice.tsx` | Enviar aviso a varios inquilinos |
| F052 | `src/features/maintenance/track-maintenance/TrackMaintenance.tsx` | Consultar y seguir solicitudes |
| F053 | `src/features/maintenance/resolve-maintenance/ResolveMaintenance.tsx` | Programar atención y resolver |
| F054 | `src/features/messaging/shared-files/SharedFiles.tsx` | Consultar archivos del hilo |
| F055 | `src/features/publication/manage-listings/ManageListings.tsx` | Consultar anuncios y actividad |
| F056 | `src/features/publication/publish-listing/PublishListing.tsx` | Preparar, editar y publicar anuncio |
| F057 | `src/features/listing/listing-detail/ListingDetail.tsx` | Mostrar ficha pública de alquiler |
| F058 | `src/features/sharing/share-listing/ShareListing.tsx` | Compartir enlace o QR |
| F059 | `src/features/publication/change-publication/ChangePublication.tsx` | Pausar anuncio o eliminar borrador |
| F060 | `src/features/listing/browse-catalog/BrowseCatalog.tsx` | Explorar oferta y disponibilidad |
| F061 | `src/features/visit/review-visit/ReviewVisit.tsx` | Revisar, aceptar o rechazar solicitud |
| F062 | `src/features/visit/propose-time/ProposeTime.tsx` | Proponer nuevo turno |
| F063 | `src/features/visit/manage-slots/ManageSlots.tsx` | Publicar horarios de visita |
| F064 | `src/features/visit/register-visit/RegisterVisit.tsx` | Registrar visita desde la agenda |
| F065 | `src/features/visit/cancel-visit/CancelVisit.tsx` | Cancelar visita o retirar solicitud |
| F066 | `src/features/visit/record-visit-result/RecordVisitResult.tsx` | Registrar resultado de visita |
| F067 | `src/features/visit/contact-visitor/ContactVisitor.tsx` | Contactar a visitante |
| F068 | `src/features/report/portfolio-report/PortfolioReport.tsx` | Consultar balance, ocupación y movimientos |
| F069 | `src/features/report/manage-expense/ManageExpense.tsx` | Registrar o eliminar gasto propio |
| F070 | `src/features/report/export-report/ExportReport.tsx` | Generar y descargar reporte |
| F071 | `src/features/account/edit-profile/EditProfile.tsx` | Consultar o cambiar perfil y foto |
| F072 | `src/features/account/manage-payment-methods/ManagePaymentMethods.tsx` | Administrar medios de pago |
| F073 | `src/features/notification/notification-settings/NotificationSettings.tsx` | Elegir notificaciones |
| F074 | `src/features/identity/security-settings/SecuritySettings.tsx` | Cambiar clave o verificación |
| F075 | `src/features/identity/manage-sessions/ManageSessions.tsx` | Consultar y cerrar otros equipos |
| F076 | `src/features/preferences/accessibility-settings/AccessibilitySettings.tsx` | Ajustar lectura y movimiento |
| F077 | `src/features/help/help-center/HelpCenter.tsx` | Buscar ayuda y leer guías |
| F078 | `src/features/help/support-request/SupportRequest.tsx` | Pedir ayuda al soporte |
| F079 | `src/features/identity/sign-out/SignOut.tsx` | Cerrar sesión actual |
| F080 | `src/features/installation/install-app/InstallApp.tsx` | Instalar acceso directo |
| F081 | `src/features/billing/tenant-balance/TenantBalance.tsx` | Consultar mes, cargos e historial |
| F082 | `src/features/lease/my-lease/MyLease.tsx` | Consultar estancia y administrador |
| F083 | `src/features/billing/payment-instructions/PaymentInstructions.tsx` | Consultar medios habilitados |
| F084 | `src/features/billing/submit-proof/SubmitProof.tsx` | Enviar o corregir comprobante |
| F085 | `src/features/billing/payment-confirmation/PaymentConfirmation.tsx` | Ver pago aceptado |
| F086 | `src/features/utility/charge-breakdown/ChargeBreakdown.tsx` | Explicar cargo individual |
| F087 | `src/features/maintenance/report-issue/ReportIssue.tsx` | Reportar problema del espacio |
| F088 | `src/features/identity/stay-ended/StayEnded.tsx` | Comunicar fin de acceso |
| F089 | `src/features/listing/catalog-menu/CatalogMenu.tsx` | Abrir opciones públicas |
| F090 | `src/features/listing/open-qr/OpenQr.tsx` | Abrir catálogo o anuncio por QR |
| F091 | `src/features/listing/search-listings/SearchListings.tsx` | Buscar, filtrar y ordenar |
| F092 | `src/features/location/explore-map/ExploreMap.tsx` | Explorar por zona y marcador |
| F093 | `src/features/location/request-location/RequestLocation.tsx` | Solicitar ubicación del visitante |
| F094 | `src/features/location/listing-area/ListingArea.tsx` | Consultar entorno del anuncio |
| F095 | `src/features/listing/rental-terms/RentalTerms.tsx` | Consultar costos, requisitos y disponibilidad |
| F096 | `src/features/media/photo-gallery/PhotoGallery.tsx` | Explorar fotos y ampliar |
| F097 | `src/features/media/virtual-tour/VirtualTour.tsx` | Recorrer en 360° o leer descripción |
| F098 | `src/features/favorites/save-listing/SaveListing.tsx` | Guardar o quitar anuncio |
| F099 | `src/features/favorites/compare-listings/CompareListings.tsx` | Comparar espacios y gastos |
| F100 | `src/features/favorites/share-selection/ShareSelection.tsx` | Compartir selección |
| F101 | `src/features/contact/contact-owner/ContactOwner.tsx` | Abrir WhatsApp o teléfono |
| F102 | `src/features/contact/send-inquiry/SendInquiry.tsx` | Consultar anuncio y responder |
| F103 | `src/features/contact/availability-alert/AvailabilityAlert.tsx` | Activar o quitar alertas |
| F104 | `src/features/visit/schedule-visit/ScheduleVisit.tsx` | Solicitar visita |
| F105 | `src/features/visit/track-visit/TrackVisit.tsx` | Consultar estado e historial de visitas |
| F106 | `src/features/visit/visit-logistics/VisitLogistics.tsx` | Preparar llegada, calendario y recordatorio |
| F107 | `src/features/visit/reschedule-visit/RescheduleVisit.tsx` | Pedir, aceptar o rechazar cambio |
| F108 | `src/features/visit/join-video-visit/JoinVideoVisit.tsx` | Preparar videollamada |
| F109 | `src/features/visit/express-interest/ExpressInterest.tsx` | Expresar interés tras la visita |
| F110 | `src/features/visit/recover-visits/RecoverVisits.tsx` | Recuperar seguimiento por correo |
| F111 | `src/features/preferences/clear-local-data/ClearLocalData.tsx` | Revisar privacidad y borrar datos locales |
| F112 | `src/features/listing/report-listing/ReportListing.tsx` | Reportar anuncio |

### Nivel 5 · Local

| ID | Archivo | Responsabilidad |
| --- | --- | --- |
| L01 | `src/areas/admin/pages/Dashboard/local/FirstPropertyIntro.tsx` | Orientar al propietario sin cartera |
| L02 | `src/areas/admin/pages/Leases/local/DepositSettlement.tsx` | Desglosar devolución de garantía |
| L03 | `src/areas/admin/pages/Leases/local/HandoverChecklist.tsx` | Revisar condiciones de salida |
| L04 | `src/areas/admin/pages/Collections/local/PaymentMismatch.tsx` | Resolver posible duplicado |
| L05 | `src/areas/tenant/pages/TenantAccess/local/StayEndNotice.tsx` | Explicar fin de acceso |
| L06 | `src/areas/tenant/pages/MyServices/local/MissingBillNotice.tsx` | Ofrecer ayuda mientras falta recibo |
| L07 | `src/areas/visitor/pages/Gallery/local/TourFallback.tsx` | Ofrecer alternativa al recorrido fallido |
| L08 | `src/areas/visitor/pages/Map/local/LocationDenied.tsx` | Elegir distrito tras denegar ubicación |
| L09 | `src/areas/visitor/pages/PublicHelp/local/HistoryResetPrompt.tsx` | Precisar qué se quitará del navegador |

## Estructura interna de una funcionalidad

Para F010 el directorio es `src/features/property/register-property/`. Estas ubicaciones relativas definen dónde colocar cada responsabilidad si se necesita separarla. Los archivos pequeños pueden empezar juntos. Evitar carpetas de servicios o almacenes vacías.

| Archivo relativo | Función en el alta de inmueble | Cuándo separarlo |
| --- | --- | --- |
| index.ts | Exportar el punto de entrada y los tipos consumidos por páginas. | Al acceder desde otra carpeta. |
| RegisterProperty.tsx | Alojar el flujo, resolver paso, resultado y cierre. | Siempre como punto de composición. |
| ui/PropertyFields.tsx · ui/CoverStep.tsx | Datos de A305 y portada de A306. | Al aislar cada paso o compartir campos con edición. |
| model/useRegisterProperty.ts | Paso, borrador, campos pendientes y reintento. | Cuando la coordinación exceda al formulario. |
| model/schema.ts · model/types.ts · model/constants.ts | Validar entrada, separar borrador y datos enviados, nombrar pasos. | Al introducir reglas o serialización. |
| api/createProperty.ts | Adaptar el contrato de creación y sus errores. | Al conectar la escritura. |
| services/submitProperty.ts | Coordinar portada y alta cuando el contrato exija solicitudes distintas. | Omitir si el servidor lo hace en una operación. |
| model/store.ts | Compartir instancia entre rutas de un mismo borrador. | Solo si el propietario común no logra sostener el estado. |
| RegisterProperty.test.tsx · model/schema.test.ts | Ejercitar entradas, reanudación, validación y resultado único. | Junto con el primer comportamiento. |

Aplicar el mismo criterio por operación. En F040 ubicar el cálculo de previsualización en `src/features/utility/distribute-water/model/allocation.ts`. Si la explicación de I502 requiere una regla compartida, pasarla a `src/entities/utility/model/breakdown.ts` y consumir el desglose confirmado. El archivo `src/features/billing/submit-proof/api/submitProof.ts` transporta la evidencia. La decisión de aceptarla pertenece a `src/features/billing/review-payment/api/reviewPayment.ts`.

El componente común de recepción de archivos puede vivir en `shared/ui` cuando tenga un contrato genérico comprobado. Las restricciones por documento continúan en su funcionalidad. Los componentes exclusivos de una página en `local` se consumen desde la propia página. Los tipos y utilidades de un solo dominio permanecen junto a su dueño.

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
