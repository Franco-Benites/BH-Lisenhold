import { useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { Badge, Button, Icon, ListRow, Notice, SegmentedControl } from '../../../shared/ui'

export function AdminUtilities() {
  const { main, go } = usePrivate()
  const [billFilter, setBillFilter] = useState(0)
  const [attachment, setAttachment] = useState('')
  return (
    <div className="p-flow p5-demo">
      <Notice icon="info">
        Información sintética de demostración; no consulta ni modifica servicios reales.
      </Notice>
      {main === 'A801' && (
        <>
          <div className="p4-proof">
            <label htmlFor="utility-example-property">Inmueble de ejemplo</label>
            <select id="utility-example-property" defaultValue="Los Olivos">
              <option>Los Olivos</option>
            </select>
          </div>
          <SegmentedControl
            label="Servicios del inmueble"
            items={['Julio', 'Historial']}
            value={0}
            onChange={(index) => {
              if (index) go('A816')
            }}
          />
          <div className="p5-service-cards">
            <ListRow
              leading="water"
              title="Agua compartida"
              detail="S/ 240 · 5 departamentos · ejemplo"
              end={<Badge tone="warning">Repartir</Badge>}
              onOpen={() => go('A803')}
            />
            <ListRow
              leading="maintenance"
              title="Luz individual"
              detail="4 de 5 lecturas · ejemplo"
              end={<Badge>Falta 1</Badge>}
              onOpen={() => go('A810')}
            />
          </div>
          <div className="p2-quick-grid">
            <ListRow leading="usersRound" title="Repartos" onOpen={() => go('A816')} />
            <ListRow leading="reports" title="Consumos" onOpen={() => go('A819')} />
            <ListRow leading="file" title="Recibos" onOpen={() => go('A823')} />
            <ListRow leading="receipt" title="Gasto común" onOpen={() => go('A814')} />
          </div>
          <ListRow leading="settings" title="Configurar servicios" onOpen={() => go('A820')} />
          <Button full onClick={() => go('A802')}>
            Nuevo recibo
          </Button>
        </>
      )}
      {main === 'A816' && (
        <>
          <SegmentedControl
            label="Servicios del inmueble"
            items={['Este mes', 'Historial']}
            value={1}
            onChange={(index) => {
              if (!index) go('A801')
            }}
          />
          <h3>Historial de ejemplo</h3>
          <div className="p4-proof">
            <label htmlFor="history-example-property">Inmueble de ejemplo</label>
            <select id="history-example-property" defaultValue="Los Olivos">
              <option>Los Olivos</option>
            </select>
          </div>
          <h3>Agosto 2026</h3>
          <ListRow
            leading="receipt"
            title="Limpieza · ejemplo"
            detail="5 departamentos"
            end="S/ 100"
            onOpen={() => go('A814')}
          />
          <h3>Julio 2026</h3>
          <ListRow
            leading="water"
            title="Agua compartida · julio"
            detail="Reparto ilustrativo"
            end="S/ 240"
            onOpen={() => go('A824')}
          />
          <ListRow
            leading="maintenance"
            title="Luz del 302 · julio"
            end="S/ 62"
            onOpen={() => go('A825')}
          />
          <Button full variant="soft" onClick={() => go('A819')}>
            Ver consumos
          </Button>
          <Button full onClick={() => go('A830')}>
            Opciones de exportación
          </Button>
        </>
      )}
      {main === 'A823' && (
        <>
          <h3>Recibos de ejemplo</h3>
          <SegmentedControl
            label="Filtrar recibos de ejemplo"
            items={['Todos', 'Agua', 'Luz']}
            value={billFilter}
            onChange={setBillFilter}
          />
          {billFilter !== 2 && (
            <ListRow
              leading="file"
              title="Agua · julio"
              detail="Vista ilustrativa, sin archivo"
              onOpen={() => go('A824')}
            />
          )}
          {billFilter !== 1 && (
            <ListRow
              leading="file"
              title="Luz · julio"
              detail="Vista ilustrativa, sin archivo"
              onOpen={() => go('A825')}
            />
          )}
          <div className="p4-file-sources p5-file-sources">
            {(
              [
                ['camera', 'Cámara', 'image/*'],
                ['images', 'Fotos', 'image/*'],
                ['folderOpen', 'Archivos', 'image/jpeg,image/png,application/pdf'],
              ] as const
            ).map(([icon, label, accept]) => (
              <label className="p4-file-picker" key={label}>
                <Icon name={icon} />
                <span>{label}</span>
                <input
                  type="file"
                  accept={accept}
                  capture={label === 'Cámara' ? 'environment' : undefined}
                  aria-label={`${label} de ejemplo`}
                  onChange={(event) => {
                    setAttachment(event.target.files?.[0]?.name ?? '')
                    event.target.value = ''
                  }}
                />
              </label>
            ))}
          </div>
          <p>
            {attachment ? `Selección temporal: ${attachment}. ` : ''}Los archivos no se leen ni se
            envían.
          </p>
          <Button full onClick={() => go('A802')}>
            Registrar recibo de ejemplo
          </Button>
        </>
      )}
    </div>
  )
}
