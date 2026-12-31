import { useState } from 'react'
import { Switch, Notice } from '../../../shared/ui'
import { Actions, usePrivate } from '../../../entities/session/flow'
export function NotificationSettings() {
  const { api, data, admin, commit, go, future } = usePrivate()
  const [values, set] = useState(data.notifications)
  const labels = admin
    ? [
        'En este dispositivo',
        'Correo electrónico',
        'Pagos y vencimientos',
        'Mensajes e incidencias',
        'Lecturas de servicios',
        'Visitas y publicaciones',
        'Contratos por vencer',
      ]
    : [
        'Recordatorios de pago',
        'Recibos de agua y luz',
        'Mensajes de Diego',
        'Mantenimiento',
        'En este dispositivo',
        'Por correo',
      ]
  const split = admin ? 2 : 4
  const controls = labels.map((label, i) => (
    <Switch
      key={label}
      label={label}
      checked={values[i]}
      onChange={(v) => set(values.map((x, j) => (i === j ? v : x)))}
    />
  ))
  return (
    <>
      <h3>{admin ? 'Canales' : 'Qué quieres recibir'}</h3>
      <div>{controls.slice(0, split)}</div>
      <h3>{admin ? 'Quiero recibir avisos de' : 'Dónde recibirlos'}</h3>
      <div>{controls.slice(split)}</div>
      {!admin && (
        <Notice icon="notifications">
          Siempre puedes consultar los avisos desde la campana de Inicio.
        </Notice>
      )}
      <Actions
        primary="Guardar preferencias"
        accept={() =>
          commit(() => {
            api.patch({ notifications: values })
            go(admin ? 'A1301' : 'I808', admin ? 'Preferencias guardadas.' : undefined)
          })
        }
        secondary={admin ? 'Volver' : 'Ver avisos'}
        cancel={() => (admin ? go('A1301') : go('I202'))}
      />
    </>
  )
}
