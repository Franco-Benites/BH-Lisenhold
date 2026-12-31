import { usePrivate } from '../../../entities/session/flow'
import { Button, ListRow, Overlay } from '../../../shared/ui'

export function QuickActions({ startUnit }: { startUnit: () => void }) {
  const { view, go, back } = usePrivate()
  return (
    <Overlay title="¿Qué deseas registrar?" open={view === 'A203'} onDismiss={back}>
      <div className="p-flow">
        <div className="p2-quick-grid">
          <ListRow leading="property" title="Inmueble" onOpen={() => go('A305')} />
          <ListRow leading="doorOpen" title="Espacio" onOpen={startUnit} />
          <ListRow leading="userPlus" title="Inquilino" onOpen={() => go('A603')} />
          <ListRow leading="lease" title="Alquiler" onOpen={() => go('A503')} />
          <ListRow leading="payments" title="Cobro" onOpen={() => go('A714')} />
          <ListRow leading="receipt" title="Gasto" onOpen={() => go('A1204')} />
          <ListRow leading="water" title="Servicio" onOpen={() => go('A802')} />
          <ListRow leading="publications" title="Anuncio" onOpen={() => go('A1003')} />
          <ListRow leading="visit" title="Visita de ejemplo" onOpen={() => go('A1106')} />
          <ListRow leading="maintenance" title="Incidencia" onOpen={() => go('A916')} />
        </div>
        <Button full variant="neutral" onClick={back}>
          Cancelar
        </Button>
      </div>
    </Overlay>
  )
}
