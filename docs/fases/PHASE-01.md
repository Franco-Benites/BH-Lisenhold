# P1 · Acceso, perfiles y sesión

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

## Estado de entrega

Frontend implementado con adaptador de prueba. Consulta [la evidencia y las decisiones](../P1.md). Los siguientes pasos documentan el plan de partida.

## Plan original

**Punto de entrada de Codex.** Abre [el índice visual](../referencias/README.md) y [P1.json](P1.json). El JSON enumera las 54 vistas, las referencias locales en ambos formatos, el contexto de acceso y las piezas de primer uso. Consulta la operación y el recorrido en la auditoría. Para cada módulo sigue esta secuencia.

1. **Identidad.** Definir usuario de administrador, cuenta del espacio, persona, estancia y dispositivo como conceptos separados. Definir un puerto de sesión y un adaptador simulado de pruebas. Acordar el contrato real antes de conectar datos externos. No persistir claves ni archivos privados.
2. **A01 e I01.** Empezar con A101–103 e I101–103 y F001. Diferenciar correo del propietario, usuario del espacio, desafío de equipo y creación de primera clave. Mantener el formulario en la funcionalidad. Incorporar recuperación F002, expiración F003 y desconexión F004. Montar `/admin/acceso` y `/mi/acceso`. Verificar los casos incorrectos con teclado y acceso directo.
3. **I09 y sesiones de A13.** Migrar el flujo de dispositivos a F075. Para I903E priorizar el monitor presente en el PNG. Distinguir sesión vencida I906 de estancia finalizada I905. F079 y F088 cancelan consultas y retiran contenido de las pestañas afectadas. No suponer que el tipo de dispositivo identifica la sesión actual.
4. **I08 y resto de A13.** Perfil, medios de pago de administración, ajustes de avisos, seguridad, lectura, soporte, ayuda e instalación. Crear las variantes de navegación privadas que correspondan. Usar el tema claro por omisión y conservar ajustes de accesibilidad. El área de visitante se integrará después.
5. **Integración.** Al entrar con datos de prueba, usar una salida temporal claramente marcada si el destino pertenece a P2 o P4. I907 solo introduce la lectura inicial de F082. Diferir descargas, recibos y chat hasta sus fases. No declarar cubiertos los recorridos que salen de P1.
6. **Entrega.** Agregar pruebas del cambio de ocupante sin filtración entre estancias, revocación con dos pestañas, caducidad y recuperación con enlace vencido. Cubrir error de red, reintento, foco y escala. Adjuntar comparaciones del par móvil y escritorio a la revisión. Marcar cada vista con su estado real.

### Contrato mínimo orientativo

| Operación | Datos permitidos | Resultado esperado |
| --- | --- | --- |
| Iniciar acceso | Identificador por área y secreto efímero | Sesión válida, desafío o error recuperable |
| Verificar o activar | Desafío vigente y datos del paso | Nuevo estado de la sesión o motivo de rechazo |
| Recuperar | Canal habilitado y comprobación correspondiente | Instrucción de continuación sin revelar cuentas de terceros |
| Consultar sesiones | Identidad ya autenticada | Equipos con indicador explícito del actual |
| Revocar o salir | Sesión autorizada para la operación | Confirmación y renovación de consultas permitidas |
| Consultar estancia | Ámbito de la sesión en el servidor | Solo la estancia vigente o estado restringido |

Los contratos son orientativos. No existe un servidor conectado en esta versión.

## Control por vista

M y E corresponden a la ejecución móvil y de escritorio. El estado verifica el frontend con datos de prueba.

| Vista | Estado visual | Operación | Ruta anfitriona prevista | Ejecución |
| --- | --- | --- | --- | --- |
| A101 | Ingresa a tu cuenta · Ingreso | F001 | `/admin/acceso` | M y E · Demo verificada |
| A102 | Verifica tu identidad · Verificar | F001 | `/admin/acceso` | M y E · Demo verificada |
| A103 | Revisa tus datos · Error | F001 | `/admin/acceso` | M y E · Demo verificada |
| A104 | Recupera tu acceso · Recuperar | F002 | `/admin/acceso` | M y E · Demo verificada |
| A105 | Revisa tu correo · Enlace | F002 | `/admin/acceso` | M y E · Demo verificada |
| A106 | Nueva contraseña · Nueva clave | F002 | `/admin/acceso` | M y E · Demo verificada |
| A107 | Sesión vencida · Sesion vencida | F003 | `/admin/acceso` | M y E · Demo verificada |
| A108 | Sin conexión · Sin conexion | F004 | `/admin/acceso` | M y E · Demo verificada |
| A1301 | Ajustes · Cuenta | F071 | `/admin/ajustes` | M y E · Demo verificada |
| A1302 | Mi perfil · Editar | F071 | `/admin/ajustes` | M y E · Demo verificada |
| A1303 | Medios de pago · Medios | F072 | `/admin/ajustes` | M y E · Demo verificada |
| A1304 | Configurar Yape · Yape | F072 | `/admin/ajustes` | M y E · Demo verificada |
| A1305 | Notificaciones · Avisos | F073 | `/admin/ajustes` | M y E · Demo verificada |
| A1306 | Seguridad · Seguridad | F074 | `/admin/ajustes` | M y E · Demo verificada |
| A1307 | Cambiar contraseña · Clave | F074 | `/admin/ajustes` | M y E · Demo verificada |
| A1308 | Dispositivos · Sesiones | F075 | `/admin/ajustes` | M y E · Demo verificada |
| A1309 | Accesibilidad · Accesibilidad | F076 | `/admin/ajustes` | M y E · Demo verificada |
| A1310 | Centro de ayuda · Ayuda | F077 | `/admin/ajustes` | M y E · Demo verificada |
| A1311 | Renovar una clave · Articulo | F077 | `/admin/ajustes` | M y E · Demo verificada |
| A1312 | Contactar a soporte · Soporte | F078 | `/admin/ajustes` | M y E · Demo verificada |
| A1313 | Cerrar sesión · Salir | F079 | `/admin/ajustes` | M y E · Demo verificada |
| A1314 | Cuenta bancaria · Cuenta bancaria | F072 | `/admin/ajustes` | M y E · Demo verificada |
| A1315 | Nuevo medio de pago · Agregar | F072 | `/admin/ajustes` | M y E · Demo verificada |
| A1316 | Quitar medio de pago · Quitar | F072 | `/admin/ajustes` | M y E · Demo verificada |
| A1317 | Verificación en dos pasos · Verificacion | F074 | `/admin/ajustes` | M y E · Demo verificada |
| A1318 | Instalar BH-Lisenhold · Instalar | F080 | `/admin/ajustes` | M y E · Demo verificada |
| A1319 | Consulta enviada · Enviado | F078 | `/admin/ajustes` | M y E · Demo verificada |
| A1320 | Cerrar otra sesión · Cerrar equipo | F075 | `/admin/ajustes` | M y E · Demo verificada |
| A1321 | Cambiar foto · Foto | F071 | `/admin/ajustes` | M y E · Demo verificada |
| I101 | Ingresa a tu cuenta · Ingresar | F001 | `/mi/acceso` | M y E · Demo verificada |
| I102 | Activa tu acceso · Activar | F001 | `/mi/acceso` | M y E · Demo verificada |
| I103 | Ingresa a tu cuenta · Error de acceso | F001 | `/mi/acceso` | M y E · Demo verificada |
| I104 | Recupera tu acceso · Recuperar | F002 | `/mi/acceso` | M y E · Demo verificada |
| I105 | Revisa tu correo · Verificar | F002 | `/mi/acceso` | M y E · Demo verificada |
| I106 | Nueva contraseña · Nueva clave | F002 | `/mi/acceso` | M y E · Demo verificada |
| I107 | Acceso recuperado · Clave renovada | F002 | `/mi/acceso` | M y E · Demo verificada |
| I108 | Ayuda para ingresar · Soporte acceso | F002 | `/mi/acceso` | M y E · Demo verificada |
| I801 | Perfil · Perfil | F071 | `/mi/perfil` | M y E · Demo verificada |
| I802 | Editar perfil · Editar | F071 | `/mi/perfil` | M y E · Demo verificada |
| I803 | Mi perfil · Perfil guardado | F071 | `/mi/perfil` | M y E · Demo verificada |
| I804 | Notificaciones · Preferencias avisos | F073 | `/mi/perfil` | M y E · Demo verificada |
| I805 | Seguridad · Seguridad | F074 | `/mi/perfil` | M y E · Demo verificada |
| I806 | Cambiar contraseña · Cambiar clave | F074 | `/mi/perfil` | M y E · Demo verificada |
| I807 | Accesibilidad · Accesibilidad | F076 | `/mi/perfil` | M y E · Demo verificada |
| I808 | Preferencias · Ajustes guardados | F076 | `/mi/perfil` | M y E · Demo verificada |
| I809 | Foto de perfil · Foto perfil | F071 | `/mi/perfil` | M y E · Demo verificada |
| I810 | Seguridad · Clave guardada | F074 | `/mi/perfil` | M y E · Demo verificada |
| I901 | Sesiones abiertas · Sesiones | F075 | `/mi/sesiones` | M y E · Demo verificada |
| I902 | Cerrar otra sesión · Cerrar otra | F075 | `/mi/sesiones` | M y E · Demo verificada |
| I903 | Sesiones abiertas · Otra cerrada | F075 | `/mi/sesiones` | M y E · Demo verificada |
| I904 | Cerrar sesión · Cerrar sesion | F079 | `/mi/sesiones` | M y E · Demo verificada |
| I905 | Estancia finalizada · Fin estancia | F088 | `/mi/acceso` | M y E · Demo verificada |
| I906 | Sesión vencida · Sesion expirada | F003 | `/mi/acceso` | M y E · Demo verificada |
| I907 | Fin de mi alquiler · Antes de salir | F082 | `/mi/sesiones` | M y E · Demo verificada |

## Referencias locales

[Índice de P1](P1.json) · [Galería](../../REFERENCIAS.html) · [Plan maestro](../../IMPLEMENTACION.md)

[Mapa de A01](../referencias/A01/A-01-00.png) · [Mapa de A13](../referencias/A13/A-13-00.png) · [Mapa de I01](../referencias/I01/I-01-00.png) · [Mapa de I08](../referencias/I08/I-08-00.png) · [Mapa de I09](../referencias/I09/I-09-00.png)
