# Mapa de dependencias, composición y datos

**BH-Lisenhold** · Arquitectura frontend · 10 / 14 · 28 de diciembre de 2026

Los diagramas describen la arquitectura propuesta. Las flechas representan dependencia en los gráficos 1, 2, 3 y 6. En los demás indican relación de uso, composición o secuencia según el título. El detalle completo de las referencias está en 07 y las rutas están en 11.

## 1. Arquitectura general

```mermaid
flowchart TD
  App["app · composición e identidad"] --> Areas["areas · páginas por perfil"]
  Areas --> Features["features · operaciones"]
  Areas --> Entities["entities · lecturas"]
  Features --> Entities
  Features --> Client["shared/api · transporte"]
  Features --> UI["shared/ui · componentes"]
  Entities --> UI
  Entities --> Client
  UI --> Tokens["tokens e iconos"]
```

## 2. Jerarquía de componentes en una ficha

```mermaid
flowchart TD
  P["ListingPage"] --> F["F057 ListingDetail"]
  F --> B["B04 ListingSummary"]
  F --> G["U35 PhotoStrip"]
  F --> C["U03 Button"]
  B --> M["U32 Metric"]
  B --> S["U06 Badge"]
  C --> I["U01 Icon"]
  C --> T["U02 Text"]
```

La ficha recibe la selección y emite la intención de agendar. La página canaliza esa intención hacia F104. La composición muestra piezas posibles de la familia, con contrato de datos públicos.

## 3. Dependencias entre módulos de alquiler

```mermaid
flowchart TD
  L["LeasesPage"] --> Open["F020 RegisterLease"]
  L --> Who["F028 RegisterTenant"]
  L --> Close["F024 CloseLease"]
  Open --> U["Espacio y disponibilidad"]
  Open --> Person["Persona"]
  Who --> Person
  Open --> Lease["Contrato y estancia"]
  Close --> Lease
  Close --> Access["Alcance de acceso"]
```

El anfitrión conserva el borrador mientras se crea una persona. El resultado de F028 se entrega al selector por ID. F020 evita importar F028.

## 4. Perfiles relacionados por datos

```mermaid
flowchart TD
  Admin["Administrador"] -->|gestiona| Stay["Estancia"]
  Tenant["Inquilino"] -->|consulta la vigente| Stay
  Admin -->|publica| Listing["Anuncio"]
  Visitor["Visitante"] -->|explora| Listing
  Visitor -->|solicita| Visit["Visita"]
  Admin -->|responde| Visit
```

No hay dependencia directa entre carpetas de perfiles. El cruce sucede a través de datos con permisos y resultados verificables.

## 5. Composición de layouts

```mermaid
flowchart TD
  Root["App"] --> Access["Acceso y recuperación"]
  Root --> A["AdminLayout"]
  Root --> T["TenantLayout"]
  Root --> V["VisitorLayout"]
  A --> AN["R01 lateral o R02 inferior"]
  T --> TN["R07 lateral o R08 inferior"]
  V --> VN["R10 y controles de ficha"]
  AN --> Body["Página y superficie temporal"]
  TN --> Body
  VN --> Body
```

Las barras y el contenido están al mismo nivel dentro del contenedor. Las últimas flechas indican el área de contenido que cambia al navegar.

## 6. Lecturas compartidas y permisos distintos

```mermaid
flowchart TD
  Review["F035 Revisar evidencia"] --> Proof["B07 ProofSummary"]
  Send["F084 Enviar comprobante"] --> Proof
  Proof --> File["U26 FileRow"]
  Review --> Viewer["U27 DocumentPreview"]
  Send --> Viewer
  Review --> Check["Decisión de administración"]
  Send --> Upload["Subida de la estancia"]
```

## 7. Una funcionalidad reutilizable

```mermaid
flowchart TD
  A["A201 · registrar"] --> Q["A203 · inmueble"]
  Q --> R["F010 RegisterProperty"]
  W["A211 · primer inmueble"] --> R
  P["A304E · nuevo inmueble"] --> R
  D["A301 · acceso propuesto"] -.-> R
  R --> Fields["A305 · datos"]
  Fields --> Media["A306 · portada"]
  Fields --> Fail["A108 · recuperación"]
  Fail --> Fields
  Media --> Result["A307 · creado"]
  Result --> Unit["F015 · crear espacio"]
```

El último paso es una decisión de navegación del anfitrión tras recibir un ID confirmado.

## 8. Navegación pública y enlace privado

```mermaid
flowchart TD
  QR["/q/:codigo"] -->|catálogo| Catalog["/catalogo"]
  QR -->|espacio| Detail["/espacios/:slug"]
  Catalog --> Detail
  Detail --> Tour["/espacios/:slug/recorrido"]
  Detail --> Request["/espacios/:slug/visita"]
  Request -->|solicitud enviada| Verify["Validar acceso a la visita"]
  Recover["/mis-visitas/recuperar"] --> Verify
  Verify -->|válido| Visit["/mis-visitas/:id"]
  Verify -->|vencido| Recover
```

## 9. Flujo de datos del comprobante

```mermaid
sequenceDiagram
  participant U as Inquilino
  participant F as F084
  participant S as Servicio
  participant A as F035
  U->>F: Monto y adjunto
  F->>F: Validar y revisar
  F->>S: Enviar para revisión
  S-->>F: Referencia pendiente
  A->>S: Consultar bandeja y archivo
  S-->>A: Evidencia autorizada
  alt Abono comprobado
    A->>S: Confirmar una vez
    S-->>A: Saldo actualizado
  else Archivo por corregir
    A->>S: Observar con motivo
  end
  F->>S: Revalidar al volver
  S-->>F: Estado y siguiente acción permitida
  F-->>U: Constancia o corrección
```

## 10. Ciclo de una estancia

```mermaid
stateDiagram-v2
  [*] --> Disponible
  Disponible --> Invitada: Alta confirmada
  Invitada --> Activa: Activar acceso
  Activa --> Suspendida: Suspender
  Suspendida --> Activa: Restablecer
  Activa --> Cerrada: Cerrar y revocar
  Suspendida --> Cerrada: Cerrar y revocar
  Cerrada --> Disponible: Unidad liberada
```

El diagrama simplifica la relación entre ocupación y acceso en una unidad sin bloqueo. Al cerrar, la estancia anterior queda cerrada. Una nueva invitación usa otra estancia. Una suspensión de acceso no implica que se haya liberado el espacio.

## Reglas de importación

| Origen | Permitido | Evitar |
| --- | --- | --- |
| app | Manifiestos públicos de áreas, proveedores, transporte y configuración | Reimplementar altas o revisiones |
| Página de área | Su navegación, presentadores propios, interfaces públicas de features, entities y shared | Otra área, controladores internos de una función o rutas codificadas en botones |
| Componente de área | UI propia, entidades, globales y acciones inyectadas | Importar páginas o manejar consultas de un rol vecino |
| Funcionalidad | Sus archivos privados, interfaces de entidades y shared | Otras funcionalidades, áreas, router raíz o datos globales del usuario sin alcance explícito |
| Entidad | Su modelo, piezas propias y shared | Otra entidad para combinar casos de uso o una operación que la consume |
| shared | Elementos inferiores del mismo soporte o bibliotecas autorizadas | Datos de negocio, proveedores de área o rutas de aplicación |

1. Exportar el contrato público desde la raíz de cada módulo. Dentro del mismo módulo usar referencias internas directas, sin reimportar su propia raíz.
2. Tipos entre capas siguen la misma dirección. Si dos funciones comparten un concepto, mover el contrato al dominio dueño o intercambiar un ID mediante la página.
3. Evitar un índice general que reexporte todas las operaciones. Las rutas cargan solo las entradas que necesitan.
4. Los botones, iconos y tokens no importan componentes de mayor nivel. El registro de iconos no importa su renderer.
5. Probar el grafo estático en integración continua, incluidos tipos y alias. Rechazar cruces de áreas, ciclos y acceso a archivos privados. Una ruta de vuelta en un mapa de usuario es válida y no implica una importación circular.

### Estados y actualizaciones

El estado local controla el foco, el paso o una elección. El estado compartido coordina sesión y preferencias. Las consultas contienen resultados del servidor por alcance. Las rutas guardan selección y filtros reproducibles. Para el ciclo de invalidación consultar 03. Las dependencias de 06 y 07 recogen las piezas base sugeridas. Las importaciones finales dependen de la implementación.

---

[Guía y directorio de entregables](../../FRONTEND_ARCHITECTURE.md) · [Estado y límites de la revisión](14-Estado-del-Analisis.md)
