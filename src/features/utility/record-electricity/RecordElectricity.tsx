import { useRef, useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { Button, KeyValue, ListRow, Notice, Overlay, ResultState, Switch } from '../../../shared/ui'

export function RecordElectricity() {
  const { view: main, go } = usePrivate()
  const [scenario, setScenario] = useState('valid')
  const [date, setDate] = useState('2026-07-01')
  const [oldMeter, setOldMeter] = useState('1250')
  const [newMeter, setNewMeter] = useState('0')
  const [attachment, setAttachment] = useState('')
  const [readingAttachment, setReadingAttachment] = useState('')
  const [error, setError] = useState('')
  const [simulateNotice, setSimulateNotice] = useState(false)
  const dateRef = useRef<HTMLInputElement>(null)
  const oldRef = useRef<HTMLInputElement>(null)
  const newRef = useRef<HTMLInputElement>(null)
  return (
    <div className="p-flow p4-proof p5-demo">
      <Notice icon="info">
        Escenario ilustrativo. No registra lecturas ni cargos y no envía avisos.
      </Notice>
      <ListRow leading="maintenance" title="Los Olivos · Dpto. 302" detail="Julio 2026 · ejemplo" />
      {['A810', 'A811', 'A812'].includes(main) && (
        <>
          <label htmlFor="electricity-period">Periodo de ejemplo</label>
          <select id="electricity-period" defaultValue="Julio 2026">
            <option>Julio 2026</option>
          </select>
          <label htmlFor="electricity-previous">Lectura anterior en kWh</label>
          <input id="electricity-previous" value="1,250" readOnly />
          <label htmlFor="reading-scenario">Lectura de ejemplo</label>
          <select
            id="reading-scenario"
            value={scenario}
            onChange={(event) => setScenario(event.target.value)}
          >
            <option value="valid">1,350 kWh · lectura válida</option>
            <option value="invalid">1,150 kWh · lectura menor</option>
          </select>
          <label htmlFor="electricity-price">Precio por kWh de ejemplo en soles</label>
          <input id="electricity-price" value="0.62" readOnly />
          <label htmlFor="electricity-example-file">Archivo de luz de ejemplo (opcional)</label>
          <div className="p4-file-picker">
            <span aria-hidden="true">Seleccionar archivo</span>
            <input
              id="electricity-example-file"
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              onChange={(event) => {
                setReadingAttachment(event.target.files?.[0]?.name ?? '')
                event.target.value = ''
              }}
            />
          </div>
          <p>
            El archivo no se lee ni se envía.
            {readingAttachment ? ` Selección temporal: ${readingAttachment}` : ''}
          </p>
          {readingAttachment && (
            <Button full variant="link" onClick={() => setReadingAttachment('')}>
              Quitar archivo de ejemplo
            </Button>
          )}
          <Button full onClick={() => go(scenario === 'valid' ? 'A812' : 'A811')}>
            Revisar lectura de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A801')}>
            Volver
          </Button>
        </>
      )}
      {main === 'A811' && (
        <Overlay title="Revisa la lectura" open onDismiss={() => go('A810')}>
          <div className="p-flow p5-demo">
            <ListRow leading="maintenance" title="Los Olivos · Dpto. 302" detail="Ejemplo" />
            <KeyValue label="Lectura anterior" value="1,250 kWh" />
            <KeyValue label="Lectura actual del ejemplo" value="1,150 kWh" />
            <p className="p5-warning" role="alert">
              La lectura de ejemplo es menor que la anterior. Corrígela o revisa el cambio de
              medidor.
            </p>
            <Button
              full
              onClick={() => {
                setScenario('valid')
                go('A810')
              }}
            >
              Corregir lectura
            </Button>
            <Button full variant="soft" onClick={() => go('A822')}>
              Cambio de medidor
            </Button>
          </div>
        </Overlay>
      )}
      {main === 'A822' && (
        <>
          <h3>Cambio de medidor · ejemplo</h3>
          <label htmlFor="meter-date">Fecha de cambio de ejemplo</label>
          <input
            id="meter-date"
            ref={dateRef}
            type="date"
            value={date}
            onChange={(event) => {
              setDate(event.target.value)
              setError('')
            }}
            aria-invalid={!!error}
            aria-describedby={
              error ? 'meter-example-help meter-example-error' : 'meter-example-help'
            }
          />
          <label htmlFor="meter-old">Lectura final anterior en kWh</label>
          <input
            id="meter-old"
            ref={oldRef}
            inputMode="decimal"
            value={oldMeter}
            onChange={(event) => {
              setOldMeter(event.target.value)
              setError('')
            }}
            aria-invalid={!!error}
            aria-describedby={
              error ? 'meter-example-help meter-example-error' : 'meter-example-help'
            }
          />
          <label htmlFor="meter-new">Inicio del medidor nuevo en kWh</label>
          <input
            id="meter-new"
            ref={newRef}
            inputMode="decimal"
            value={newMeter}
            onChange={(event) => {
              setNewMeter(event.target.value)
              setError('')
            }}
            aria-invalid={!!error}
            aria-describedby={
              error ? 'meter-example-help meter-example-error' : 'meter-example-help'
            }
          />
          <p id="meter-example-help">
            Para este recorrido usa 1 de julio de 2026, 1,250 kWh y 0 kWh.
          </p>
          <label htmlFor="meter-example-file">Foto de ejemplo (opcional)</label>
          <div className="p4-file-picker">
            <span aria-hidden="true">Seleccionar foto</span>
            <input
              id="meter-example-file"
              type="file"
              accept="image/jpeg,image/png"
              onChange={(event) => {
                setAttachment(event.target.files?.[0]?.name ?? '')
                event.target.value = ''
              }}
            />
          </div>
          <p>
            La foto no se lee ni se envía.{attachment ? ` Selección temporal: ${attachment}` : ''}
          </p>
          {attachment && (
            <Button full variant="link" onClick={() => setAttachment('')}>
              Quitar foto de ejemplo
            </Button>
          )}
          {error && (
            <p id="meter-example-error" role="alert">
              {error}
            </p>
          )}
          <Button
            full
            onClick={() => {
              if (date !== '2026-07-01' || oldMeter.trim() !== '1250' || newMeter.trim() !== '0') {
                setError('Completa los datos indicados para continuar con el ejemplo.')
                ;(date !== '2026-07-01'
                  ? dateRef
                  : oldMeter.trim() !== '1250'
                    ? oldRef
                    : newRef
                ).current?.focus()
              } else {
                setScenario('valid')
                go('A810')
              }
            }}
          >
            Volver a la lectura de ejemplo
          </Button>
        </>
      )}
      {main === 'A812' && (
        <Overlay title="Luz del Dpto. 302" open onDismiss={() => go('A810')}>
          <div className="p-flow p5-demo">
            <ListRow
              leading="usersRound"
              title="Lucía Torres · ejemplo"
              detail="Los Olivos · Dpto. 302"
            />
            <KeyValue label="Lectura anterior" value="1,250 kWh" />
            <KeyValue label="Lectura actual" value="1,350 kWh" />
            <KeyValue label="Consumo" value="100 kWh" />
            <div className="p5-highlight">
              <span>Tarifa de ejemplo · S/ 0.62</span>
              <strong>100 × S/ 0.62 = S/ 62</strong>
            </div>
            <Switch
              label="Simular aviso a Lucía"
              checked={simulateNotice}
              onChange={setSimulateNotice}
            />
            <p>La opción es ilustrativa; no se envía ningún aviso.</p>
            <Button full onClick={() => go('A813')}>
              Ver resultado de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('A810')}>
              Editar
            </Button>
          </div>
        </Overlay>
      )}
      {main === 'A813' && (
        <>
          <ResultState
            variant="success"
            title="Resultado de ejemplo"
            body="No se agregó ningún cargo real."
          />
          <KeyValue label="Renta de ejemplo" value="S/ 1,200" />
          <KeyValue label="Agua de ejemplo" value="S/ 48" />
          <KeyValue label="Luz de ejemplo" value="S/ 62" />
          <KeyValue label="Total ilustrativo del 302" value="S/ 1,310" />
          <Button full onClick={() => go('A701')}>
            Ver cobros de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A801')}>
            Volver a servicios
          </Button>
        </>
      )}
    </div>
  )
}
