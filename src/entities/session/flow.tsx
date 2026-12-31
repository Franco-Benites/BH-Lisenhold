'use client'
import { createContext, useContext, type ReactNode } from 'react'
import { Button, type IconName } from '../../shared/ui'
import type { Preferences, Records, Session } from './model'
import type { TrialPort } from './model'
export const titles = {
  A1201: 'Reportes',
  A1202: 'Ingresos',
  A1203: 'Gastos propios',
  A1204: 'Registrar gasto',
  A1205: 'Detalle del gasto',
  A1206: 'Ocupación',
  A1207: 'Exportar reporte',
  A1208: 'Reporte de ejemplo',
  A1209: 'Filtrar reporte',
  A1210: 'Eliminar gasto',
  A1211: 'Movimientos',
  A1212: 'Vista previa',
  A1101: 'Visitas de ejemplo',
  A1102: 'Solicitud de ejemplo',
  A1103: 'Visita de ejemplo',
  A1105: 'Horarios de ejemplo',
  A1106: 'Nueva visita de ejemplo',
  A1108: 'Resultado de ejemplo',
  A1109: 'Historial de ejemplo',
  A1110: 'Propuesta de ejemplo',
  A1111: 'Cancelación simulada',
  A1112: 'Solicitudes de ejemplo',
  A1001: 'Publicaciones',
  A1002: 'Casa Grau',
  A1003: 'Nuevo anuncio',
  A1004: 'Nuevo anuncio',
  A1005: 'Fotos y recorrido',
  A1006: 'Recorrido 360°',
  A1007: 'Vista pública',
  A1008: 'Antes de publicar',
  A1009: 'Publicación simulada',
  A1010: 'Compartir anuncio',
  A1011: 'Compartir catálogo',
  A1012: 'Editar anuncio',
  A1013: 'Pausar anuncio',
  A1014: 'Anuncio en pausa',
  A1015: 'Borradores',
  A1016: 'Actividad de ejemplo',
  A1017: 'Borrador de anuncio',
  A1018: 'Organizar fotos',
  A1019: 'Catálogo público de ejemplo',
  A1020: 'Eliminar borrador',
  A1021: 'Compartir enlace',
  A1022: 'Agregar fotos',
  A1023: 'Ubicación pública',
  A201: 'Resumen',
  A202: 'Mi gestión',
  A203: '¿Qué deseas registrar?',
  A204: 'Buscar',
  A205: 'Buscar',
  A206: 'Notificaciones',
  A207: 'Notificaciones',
  A208: 'Cambiar periodo',
  A209: 'Cobros del mes',
  A210: 'Ocupación',
  A212: 'Resumen',
  A211: 'Hola, Diego',
  A301: 'Inmuebles',
  A302: 'Inmuebles',
  A303: 'Filtrar inmuebles',
  A304: 'Ficha del inmueble',
  A305: 'Nuevo inmueble',
  A306: 'Foto del inmueble',
  A307: 'Inmueble registrado',
  A308: 'Administrar inmueble',
  A309: 'Editar inmueble',
  A310: 'Cambiar portada',
  A311: 'Archivo bloqueado',
  A312: 'Archivar inmueble',
  A313: 'Archivados',
  A314: 'Inmueble restaurado',
  A401: 'Disponibilidad',
  A402: 'Espacios libres',
  A403: 'Espacio ocupado',
  A416: 'Filtrar espacios',
  A417: 'Habitación',
  A418: 'Minidepartamento',
  A419: 'Espacios ocupados',
  A420: 'Editar espacio',
  A421: 'Editar habitación',
  A422: 'Editar minidepartamento',
  A405: 'Nuevo espacio',
  A406: 'Tipo de espacio',
  A407: 'Número repetido',
  A404: 'Detalle del espacio',
  A408: 'Características',
  A409: 'Precio y fotos',
  A410: 'Espacio creado',
  A411: 'Editar espacio',
  A412: 'Historial de ocupación',
  A413: 'Estancia anterior',
  A414: 'Bloquear espacio',
  A415: 'En mantenimiento',
  A501: 'Alquileres',
  A502: 'Alquiler vigente',
  A503: 'Nuevo alquiler',
  A504: 'Nuevo alquiler',
  A505: 'Nuevo alquiler',
  A506: 'Nuevo alquiler',
  A507: 'Revisar alquiler',
  A508: 'Alquiler programado',
  A509: 'Revisa las fechas',
  A510: 'Contrato vigente',
  A511: 'Adjuntar adenda',
  A512: 'Por vencer',
  A513: 'Renovar alquiler',
  A514: 'Renovación',
  A515: 'Finalizar estancia',
  A516: 'Devolver garantía',
  A517: 'Confirmar cierre',
  A518: 'Estancia cerrada',
  A519: 'Editar condiciones',
  A521: 'Renovar alquiler',
  A522: 'Renovación',
  A523: 'Nuevo inquilino',
  A524: 'Revisar nueva estancia',
  A525: 'Nuevo alquiler',
  A520: 'Alquileres cerrados',
  A601: 'Inquilinos',
  A602: 'Ficha de inquilino',
  A603: 'Registrar inquilino',
  A604: 'Sin asignar',
  A605: 'Editar datos',
  A606: 'Accesos por espacio',
  A607: 'Acceso del espacio',
  A608: 'Renovar acceso',
  A609: 'Invitación',
  A610: 'Clave temporal',
  A611: 'Suspender acceso',
  A612: 'Cuenta suspendida',
  A613: 'Invitaciones',
  A614: 'Actividad de la cuenta',
  A615: 'Sesiones',
  A616: 'Cuentas inactivas',
  A617: 'Anteriores',
  A618: 'Cuenta del espacio',
  A701: 'Cobros',
  A702: 'Pagos vencidos',
  A703: 'Cobro vencido',
  A704: 'Enviar recordatorio',
  A705: 'Recordatorios',
  A706: 'Por revisar',
  A707: 'Revisar comprobante',
  A708: 'Pago de Lucía',
  A709: 'Confirmar pago',
  A710: 'Pago registrado',
  A711: 'Constancia',
  A712: 'Pedir corrección',
  A713: 'Por corregir',
  A714: 'Registrar pago',
  A715: 'Pago parcial',
  A716: 'Abono registrado',
  A717: 'Pagos confirmados',
  A718: 'Filtrar cobros',
  A719: 'Posible pago repetido',
  A720: 'Recordar pago',
  A721: 'Recordatorio',
  A722: 'Buscar cobro',
  A723: 'Revisar comprobante',
  A724: 'Pago de Andrés',
  A725: 'Pedir corrección',
  A726: 'Pago completo',
  A727: 'Pago registrado',
  A728: 'Corregir un cobro',
  A801: 'Servicios',
  A802: 'Registrar recibo',
  A803: 'Repartir agua',
  A804: 'Elegir departamentos',
  A805: 'Reparto por personas',
  A806: 'Reparto por consumo',
  A807: 'Falta una lectura',
  A808: 'Detalle del reparto',
  A809: 'Agua distribuida',
  A810: 'Lectura de luz',
  A811: 'Revisa la lectura',
  A812: 'Luz del Dpto. 302',
  A813: 'Luz registrada',
  A814: 'Gasto compartido',
  A815: 'Confirmar gasto',
  A816: 'Historial de servicios',
  A817: 'Corregir reparto',
  A818: 'Confirmar ajuste',
  A819: 'Consumos',
  A820: 'Configurar servicios',
  A821: 'Residentes por espacio',
  A822: 'Cambio de medidor',
  A823: 'Recibos',
  A824: 'Recibo de agua',
  A825: 'Recibo de luz',
  A826: 'Consumos',
  A827: 'Revisar por persona',
  A828: 'Revisar por consumo',
  A829: 'Reparto guardado',
  A830: 'Exportar consumos',
  A901: 'Mensajes',
  A902: 'Conversación de ejemplo',
  A903: 'Adjuntar al chat',
  A904: 'Revisar mensaje',
  A905: 'Conversación de ejemplo',
  A906: 'Nueva conversación',
  A907: 'Aviso a inquilinos',
  A908: 'Confirmar aviso',
  A909: 'Aviso de ejemplo',
  A910: 'Solicitudes',
  A911: 'Solicitud 024',
  A912: 'Coordinar reparación',
  A913: 'Seguimiento',
  A914: 'Resolver solicitud',
  A915: 'Solicitudes resueltas',
  A916: 'Nueva incidencia',
  A917: 'Envío pendiente de ejemplo',
  A918: 'Archivos compartidos',
  A919: 'Buscar en el chat',
  A920: 'Mantenimiento',
  A921: 'Andrés Soto',
  A101: 'Ingresa a tu cuenta',
  A102: 'Verifica tu identidad',
  A103: 'Revisa tus datos',
  A104: 'Recupera tu acceso',
  A105: 'Revisa tu correo',
  A106: 'Nueva contraseña',
  A107: 'Sesión vencida',
  A108: 'Sin conexión',
  A1301: 'Ajustes',
  A1302: 'Mi perfil',
  A1303: 'Medios de pago',
  A1304: 'Configurar Yape',
  A1305: 'Notificaciones',
  A1306: 'Seguridad',
  A1307: 'Cambiar contraseña',
  A1308: 'Dispositivos',
  A1309: 'Accesibilidad',
  A1310: 'Centro de ayuda',
  A1311: 'Renovar una clave',
  A1312: 'Contactar a soporte',
  A1313: 'Cerrar sesión',
  A1314: 'Cuenta bancaria',
  A1315: 'Nuevo medio de pago',
  A1316: 'Quitar medio de pago',
  A1317: 'Verificación en dos pasos',
  A1318: 'Instalar BH-Lisenhold',
  A1319: 'Consulta enviada',
  A1320: 'Cerrar otra sesión',
  A1321: 'Cambiar foto',
  I101: 'Ingresa a tu cuenta',
  I102: 'Activa tu acceso',
  I103: 'Ingresa a tu cuenta',
  I104: 'Recupera tu acceso',
  I105: 'Revisa tu correo',
  I106: 'Nueva contraseña',
  I107: 'Acceso recuperado',
  I108: 'Ayuda para ingresar',
  I201: 'Inicio',
  I202: 'Notificaciones',
  I203: 'Notificaciones',
  I204: 'Historial de mi estancia',
  I205: 'Sin conexión',
  I401: 'Pagos',
  I402: 'Cómo pagar',
  I403: 'Cómo pagar',
  I409: 'Estado del pago',
  I410: 'Estado del pago',
  I412: 'Pago confirmado',
  I413: 'Constancia de pago',
  I414: 'Historial de pagos',
  I415: 'Pagos',
  I416: 'Comprobante enviado',
  I417: 'Pago vencido',
  I501: 'Servicios',
  I502: 'Detalle del agua',
  I503: 'Recibo de agua',
  I504: 'Detalle de la luz',
  I505: 'Recibo de luz',
  I506: 'Consumos',
  I507: 'Consumos',
  I508: 'Servicios',
  I601: 'Mensajes',
  I602: 'Enviar un archivo',
  I603: 'Revisar adjunto',
  I604: 'Mensajes',
  I605: 'Buscar en mensajes',
  I606: 'Archivos compartidos',
  I607: 'Consulta a Diego',
  I608: 'Envío pendiente',
  I609: 'Archivos compartidos',
  I701: 'Ayuda',
  I702: 'Buscar en ayuda',
  I703: 'Registrar un pago',
  I704: 'Reportar un problema',
  I705: 'Revisar reporte',
  I706: 'Reporte de ejemplo',
  I707: 'Mis solicitudes',
  I708: 'Solicitud 024',
  I709: 'Mis solicitudes',
  I710: 'Agua compartida',
  I711: 'Consultar contrato',
  I712: 'Corregir un archivo',
  I301: 'Mi alquiler',
  I302: 'Mi contrato',
  I303: 'Mi contrato',
  I304: 'Mi administrador',
  I305: 'Alquiler mensual',
  I801: 'Perfil',
  I802: 'Editar perfil',
  I803: 'Mi perfil',
  I804: 'Notificaciones',
  I805: 'Seguridad',
  I806: 'Cambiar contraseña',
  I807: 'Accesibilidad',
  I808: 'Preferencias',
  I809: 'Foto de perfil',
  I810: 'Seguridad',
  I901: 'Sesiones abiertas',
  I902: 'Cerrar otra sesión',
  I903: 'Sesiones abiertas',
  I904: 'Cerrar sesión',
  I905: 'Estancia finalizada',
  I906: 'Sesión vencida',
  I907: 'Fin de mi alquiler',
}
export type View = keyof typeof titles
export const sheets: Partial<Record<View, View>> = {
  A903: 'A902',
  A904: 'A902',
  A908: 'A907',
  A914: 'A913',
  I602: 'I601',
  I603: 'I601',
  I607: 'I601',
  I705: 'I704',
  A803: 'A801',
  A804: 'A801',
  A811: 'A810',
  A812: 'A810',
  A815: 'A814',
  A818: 'A817',
  A821: 'A805',
  A827: 'A805',
  A828: 'A806',
  A830: 'A826',
  A202: 'A201',
  A303: 'A301',
  A308: 'A304',
  A310: 'A304',
  A311: 'A304',
  A312: 'A304',
  A414: 'A404',
  A406: 'A405',
  A407: 'A405',
  A416: 'A402',
  A507: 'A506',
  A509: 'A505',
  A511: 'A510',
  A517: 'A516',
  A524: 'A523',
  A608: 'A607',
  A610: 'A607',
  A611: 'A607',
  A709: 'A707',
  A704: 'A702',
  A715: 'A714',
  A718: 'A717',
  A719: 'A714',
  A720: 'A703',
  A728: 'A711',
  A712: 'A707',
  A724: 'A723',
  A725: 'A723',
  A1313: 'A1301',
  A1320: 'A1308',
  A1321: 'A1302',
  A1315: 'A1303',
  A1316: 'A1304',
  I809: 'I802',
  I902: 'I901',
  I904: 'I801',
}
export const isAccess = (id: View) =>
  /^[AI]10\d$/.test(id) || id === 'I205' || id === 'I905' || id === 'I906'
export const host = (id: View) =>
  id.startsWith('A')
    ? isAccess(id)
      ? '/admin/acceso'
      : /^A12\d\d$/.test(id)
        ? '/admin/reportes'
        : /^A11\d\d$/.test(id)
          ? '/admin/visitas'
          : id === 'A1007'
            ? '/admin/publicaciones/casa-grau/vista-previa'
            : id === 'A1002'
              ? '/admin/publicaciones/casa-grau'
              : /^A10\d\d$/.test(id)
                ? '/admin/publicaciones'
                : ['A206', 'A207'].includes(id)
                  ? '/admin/avisos'
                  : /^A2/.test(id)
                    ? '/admin/inicio'
                    : ['A305', 'A306', 'A307'].includes(id)
                      ? '/admin/inmuebles/nuevo'
                      : ['A405', 'A406', 'A407', 'A408', 'A409', 'A410'].includes(id)
                        ? '/admin/espacios/nuevo'
                        : /^A3/.test(id)
                          ? '/admin/inmuebles'
                          : /^A4/.test(id)
                            ? '/admin/espacios'
                            : /^A5/.test(id)
                              ? ['A503', 'A504', 'A505', 'A506', 'A507', 'A508', 'A509'].includes(
                                  id,
                                )
                                ? '/admin/alquileres/nuevo'
                                : '/admin/alquileres'
                              : /^A6/.test(id)
                                ? '/admin/inquilinos'
                                : /^A7/.test(id)
                                  ? '/admin/cobros'
                                  : /^A8/.test(id)
                                    ? '/admin/servicios'
                                    : /^A9/.test(id)
                                      ? [
                                          'A910',
                                          'A911',
                                          'A912',
                                          'A913',
                                          'A914',
                                          'A915',
                                          'A916',
                                          'A920',
                                        ].includes(id)
                                        ? '/admin/solicitudes'
                                        : '/admin/mensajes'
                                      : '/admin/ajustes'
    : isAccess(id)
      ? '/mi/acceso'
      : id.startsWith('I9')
        ? '/mi/sesiones'
        : id.startsWith('I4')
          ? '/mi/pagos'
          : id.startsWith('I5')
            ? '/mi/servicios'
            : id.startsWith('I6')
              ? '/mi/mensajes'
              : id.startsWith('I7')
                ? ['I704', 'I705', 'I706', 'I707', 'I708', 'I709'].includes(id)
                  ? '/mi/solicitudes'
                  : '/mi/ayuda'
                : id === 'I202' || id === 'I203'
                  ? '/mi/avisos'
                  : id.startsWith('I2')
                    ? '/mi/inicio'
                    : id.startsWith('I3')
                      ? '/mi/alquiler'
                      : '/mi/perfil'
export type Flow = {
  admin: boolean
  api: TrialPort
  view: View
  main: View
  root: View
  login: View
  go: (id: View, message?: string, replace?: boolean) => void
  back: () => void
  unitListOrigin: View
  amountsHidden: boolean
  setAmountsHidden: (value: boolean) => void
  commit: (act: () => void) => void
  busy: boolean
  message: (value: string) => void
  future: (title: string, phase?: string) => void
  demo: () => void
  prefs: Preferences
  apply: (p: Preferences) => void
  refresh: () => void
}
export const FlowContext = createContext<Flow | null>(null)
export function useFlow() {
  const ctx = useContext(FlowContext)
  if (!ctx) throw Error('Falta el contexto de navegación.')
  return ctx
}
export function usePrivate(): Flow & { data: Records; session: Session } {
  const ctx = useFlow()
  return { ...ctx, ...ctx.api.read() }
}
export function Actions({
  primary,
  secondary,
  icon,
  variant = 'primary',
  accept,
  cancel,
  children,
  disabled,
}: {
  primary: string
  secondary?: string
  icon?: IconName
  variant?: 'primary' | 'neutral' | 'destructive' | 'soft'
  accept?: () => void
  cancel?: () => void
  children?: ReactNode
  disabled?: boolean
}) {
  const { busy, back } = useFlow()
  return (
    <div className="p-actions">
      {children}
      <Button
        full
        type={accept ? 'button' : 'submit'}
        busy={busy}
        variant={variant}
        disabled={disabled}
        icon={icon}
        onClick={accept}
      >
        {primary}
      </Button>
      {secondary && (
        <Button full variant="link" disabled={busy} onClick={cancel ?? back}>
          {secondary}
        </Button>
      )}
    </div>
  )
}
