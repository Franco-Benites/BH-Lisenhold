import type { IconName } from '../../shared/icons/Icon'
export const examples = [
  ['V401', 'Ficha de inmueble', 'property', 'Visitante'],
  ['A305', 'Nuevo inmueble', 'home', 'Administrador'],
  ['I404', 'Enviar comprobante', 'receipt', 'Inquilino'],
  ['A803', 'Repartir agua', 'water', 'Administrador'],
] as const
export const pieces = [
  ['U01', 'Icon', 'sparkles', 'Icono semántico'],
  ['U02', 'Text', 'type', 'Tipografía'],
  ['U03', 'Button', 'button', 'Botón'],
  ['U04', 'IconButton', 'favorite', 'Botón con icono'],
  ['U05', 'Surface', 'publications', 'Superficie'],
  ['U06', 'Badge', 'tag', 'Indicador'],
  ['U08', 'Image', 'image', 'Imagen'],
  ['U09', 'ListRow', 'list', 'Fila de lista'],
  ['U12', 'Alert', 'circleAlert', 'Alerta'],
  ['U13', 'ResultState', 'circleCheck', 'Estado de resultado'],
  ['U14', 'Overlay', 'columns2', 'Hoja o diálogo'],
  ['U15', 'FormField', 'field', 'Campo con etiqueta'],
  ['U16', 'Input', 'pencil', 'Entrada'],
  ['U44', 'NavigationBar', 'navigation', 'Navegación'],
  ['U45', 'PageHeader', 'panel', 'Cabecera'],
] as const
export const foundations = [
  ['color', 'Colores', 'palette', 'Paleta semántica'],
  ['type', 'Tipografía', 'type', 'Inter'],
  ['icon', 'Iconos', 'sparkles', 'Registro central'],
] as const
export type Item = readonly [string, string, IconName, string]
export const groups: [string, readonly Item[]][] = [
  ['Ejemplos', examples],
  ['Componentes', pieces],
  ['Fundamentos', foundations],
]
export const catalog = groups.flatMap((g) => g[1])
export const photos = [
  ['sala', 'Sala', 'Sala de Casa Grau con vista al mar y buganvillas'],
  ['cocina', 'Cocina', 'Cocina de madera con encimera clara'],
  ['dormitorio', 'Dormitorio', 'Dormitorio iluminado con cama doble'],
  ['balcon', 'Balcón', 'Balcón de Casa Grau al atardecer'],
] as const
export const navigation = [
  { id: 'home', icon: 'home', label: 'Inicio' },
  { id: 'properties', icon: 'property', label: 'Inmuebles' },
  { id: 'messages', icon: 'inbox', label: 'Mensajes' },
] as const

export function photoSource(name: string) {
  const local = (globalThis as { __BH_PHOTOS__?: Record<string, string> }).__BH_PHOTOS__
  return local?.[name] ?? '/casa-grau/' + name + '.webp'
}
