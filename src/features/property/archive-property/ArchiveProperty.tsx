import { useEffect } from 'react'
import { Actions, usePrivate } from '../../../entities/session/flow'
import type { DemoProperty } from '../../../entities/property/demo'
import { Button, Feedback, ListRow, Notice, Overlay } from '../../../shared/ui'

export function ArchiveProperty({
  property,
  blocked,
  archive,
}: {
  property?: DemoProperty
  blocked: boolean
  archive: (id: string) => void
}) {
  const { view, go, commit } = usePrivate()
  const showBlocked = blocked || view === 'A311'
  return (
    <Overlay
      title={property ? `Archivar ${property.name}` : 'Archivar inmueble'}
      open={view === 'A311' || view === 'A312'}
      onDismiss={() => go('A304', undefined, true)}
    >
      <div className="p-flow">
        {property && (
          <Notice icon="property">
            <strong>{property.name}</strong>
            <br />
            {property.district}
          </Notice>
        )}
        {view === 'A311' && !blocked && (
          <Notice icon="info">Ejemplo ilustrativo: no se han comprobado alquileres reales.</Notice>
        )}
        {showBlocked ? (
          <Notice tone="warning" icon="triangleAlert">
            Hay alquileres activos. Finalízalos antes de archivar este inmueble.
          </Notice>
        ) : (
          <p>
            Se ocultará de tu lista y podrás restaurarlo después. Esta demostración no comprueba
            alquileres reales.
          </p>
        )}
        {showBlocked && (
          <>
            <ListRow leading="lease" title="Revisar alquileres" onOpen={() => go('A501')} />
            <Button full onClick={() => go('A501')}>
              Ver alquileres
            </Button>
          </>
        )}
        {!showBlocked && property && (
          <Button
            full
            variant="destructive"
            onClick={() =>
              commit(() => {
                archive(property.id)
                go('A313', 'Inmueble archivado.')
              })
            }
          >
            Confirmar archivo
          </Button>
        )}
        <Button full variant="link" onClick={() => go('A304', undefined, true)}>
          Volver
        </Button>
      </div>
    </Overlay>
  )
}

export function ArchivedProperties({
  properties,
  restored,
  restore,
}: {
  properties: DemoProperty[]
  restored?: DemoProperty
  restore: (id: string) => void
}) {
  const { view, go, commit } = usePrivate()
  useEffect(() => {
    if (view === 'A314' && !restored) go('A301', 'El inmueble ya no está disponible.', true)
  }, [view, restored?.id])
  if (view === 'A314' && !restored) return null
  if (view === 'A314')
    return (
      <div className="p-flow p2-property-step">
        <Feedback icon="check" title="Inmueble restaurado">
          {restored?.name} vuelve a figurar en la lista de inmuebles activos.
        </Feedback>
        <Actions primary="Ir a inmuebles" accept={() => go('A301')} />
      </div>
    )
  return (
    <div className="p-flow p2-property-step">
      {properties.length === 0 ? (
        <p>No hay inmuebles archivados.</p>
      ) : (
        properties.map((property) => (
          <div key={property.id} className="p-flow">
            <Notice icon="archive">
              <strong>{property.name}</strong>
              <br />
              {property.district}
            </Notice>
            <Notice icon="info">
              Al restaurar el inmueble volverá a aparecer en tu lista. Revisa sus anuncios por
              separado.
            </Notice>
            <Button
              full
              icon="archive"
              onClick={() =>
                commit(() => {
                  restore(property.id)
                  go('A314')
                })
              }
            >
              Restaurar {property.name}
            </Button>
          </div>
        ))
      )}
      <Actions primary="Volver a inmuebles" variant="neutral" accept={() => go('A301')} />
    </div>
  )
}
