import { useState } from 'react'
import { Notice, Metric, Switch, SegmentedControl, Feedback, ListRow } from '../../../shared/ui'
import { defaults } from '../../../entities/session/model'
import { Actions, usePrivate } from '../../../entities/session/flow'
export function AccessibilitySettings() {
  const { admin, prefs, apply, view, go } = usePrivate()
  const [p, set] = useState(prefs)
  if (view === 'I808')
    return (
      <>
        <Feedback title="Cambios guardados" icon="check">
          Tus preferencias ya se aplicaron a tu cuenta.
        </Feedback>
        <div>
          <ListRow leading="notifications" title="Notificaciones" onOpen={() => go('I804')} />
          <ListRow leading="accessibility" title="Accesibilidad" onOpen={() => go('I807')} />
        </div>
        <Actions primary="Volver al perfil" accept={() => go('I801')} />
      </>
    )
  return (
    <>
      <h3>Tamaño del texto</h3>
      <SegmentedControl
        label="Tamaño del texto"
        items={[admin ? 'Normal' : 'Estándar', 'Grande', 'Muy grande']}
        value={p.size}
        onChange={(size) => set({ ...p, size })}
      />
      <div
        className="p-reading"
        data-contrast={p.contrast}
        style={{ fontSize: [16, 19, 22][p.size] }}
      >
        {admin ? (
          <Metric icon="type" title="Próximo pago" detail="S/ 1,310 · Dpto. 302" />
        ) : (
          <>
            <h3>Vista previa</h3>
            <p>Total de julio</p>
            <strong>S/ 1,310</strong>
          </>
        )}
      </div>
      <div>
        <Switch
          label={admin ? 'Aumentar contraste' : 'Más contraste'}
          checked={p.contrast}
          onChange={(contrast) => set({ ...p, contrast })}
        />
        <Switch
          label="Reducir movimiento"
          checked={p.motion}
          onChange={(motion) => set({ ...p, motion })}
        />
        {admin ? (
          <>
            <Switch
              label="Usar botones más grandes"
              checked={p.buttons}
              onChange={(buttons) => set({ ...p, buttons })}
            />
            <Switch
              label="Mostrar etiquetas en los íconos"
              checked={p.labels}
              onChange={(labels) => set({ ...p, labels })}
            />
          </>
        ) : (
          <Switch
            label="Destacar enlaces"
            checked={p.links}
            onChange={(links) => set({ ...p, links })}
          />
        )}
      </div>
      <Notice icon={admin ? 'info' : 'accessibility'}>
        {admin
          ? 'Estos ajustes solo cambian tu experiencia en este equipo.'
          : 'Con movimiento reducido, los paneles se abren sin deslizamientos.'}
      </Notice>
      <Actions
        primary="Aplicar cambios"
        accept={() => {
          apply(p)
          go(admin ? 'A1301' : 'I808', admin ? 'Cambios aplicados.' : undefined)
        }}
        secondary={admin ? 'Restablecer' : 'Restablecer valores'}
        cancel={() => set(defaults)}
      />
    </>
  )
}
