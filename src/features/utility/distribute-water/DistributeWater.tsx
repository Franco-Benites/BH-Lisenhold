import { useRef, useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import {
  Button,
  KeyValue,
  ListRow,
  Notice,
  Overlay,
  ResultState,
  SegmentedControl,
} from '../../../shared/ui'

const units = ['101', '102', '201', '202', '302']

export function DistributeWater() {
  const { view: current, go, back } = usePrivate()
  const main =
    current === 'A804'
      ? 'A803'
      : current === 'A821' || current === 'A827'
        ? 'A805'
        : current === 'A828'
          ? 'A806'
          : current
  const [readingComplete, setReadingComplete] = useState(false)
  const [missingReading, setMissingReading] = useState('12')
  const missingReadingRef = useRef<HTMLInputElement>(null)
  const [participants, setParticipants] = useState([true, true, true, true, true])
  const [issue, setIssue] = useState('')
  const [billTotal, setBillTotal] = useState('240')
  const [buildingVolume, setBuildingVolume] = useState('60')
  const [residentCount, setResidentCount] = useState('2')
  const residentCountRef = useRef<HTMLInputElement>(null)
  const [attachment, setAttachment] = useState('')
  const billTotalRef = useRef<HTMLInputElement>(null)
  const volumeRef = useRef<HTMLInputElement>(null)
  const methods = (
    <SegmentedControl
      label="Método de reparto de ejemplo"
      items={['Por igual', 'Personas', 'Consumo']}
      value={main === 'A805' ? 1 : main === 'A806' ? 2 : 0}
      onChange={(index) => go(index === 1 ? 'A805' : index === 2 ? 'A806' : 'A803')}
    />
  )
  const notice = (
    <Notice icon="info">
      Demostración con datos fijos. No se publica ni guarda un reparto real.
    </Notice>
  )
  const example = (
    <ListRow
      leading="water"
      title="Agua de julio · ejemplo"
      detail="Los Olivos · 5 departamentos"
      end="S/ 240"
    />
  )
  if (current === 'A801') return null
  const content = (
    <div className="p-flow p4-proof p5-demo">
      {notice}
      {main === 'A802' && (
        <>
          <p>Recibo de ejemplo para Los Olivos · Julio 2026</p>
          <label htmlFor="water-example-service">Servicio de ejemplo</label>
          <select id="water-example-service" defaultValue="Agua compartida">
            <option>Agua compartida</option>
          </select>
          <label htmlFor="water-example-property">Inmueble de ejemplo</label>
          <select id="water-example-property" defaultValue="Los Olivos">
            <option>Los Olivos</option>
          </select>
          <label htmlFor="water-example-period">Periodo de ejemplo</label>
          <select id="water-example-period" defaultValue="Julio 2026">
            <option>Julio 2026</option>
          </select>
          <label htmlFor="p5-bill-total">Total del recibo de ejemplo en soles</label>
          <input
            id="p5-bill-total"
            ref={billTotalRef}
            inputMode="decimal"
            value={billTotal}
            onChange={(event) => {
              setBillTotal(event.target.value)
              setIssue('')
            }}
            aria-describedby={issue ? 'p5-water-help p5-water-error' : 'p5-water-help'}
            aria-invalid={!!issue}
          />
          <label htmlFor="p5-building-volume">Consumo del edificio de ejemplo en m³</label>
          <input
            id="p5-building-volume"
            ref={volumeRef}
            inputMode="decimal"
            value={buildingVolume}
            onChange={(event) => {
              setBuildingVolume(event.target.value)
              setIssue('')
            }}
            aria-describedby={issue ? 'p5-water-help p5-water-error' : 'p5-water-help'}
            aria-invalid={!!issue}
          />
          <Notice icon="info">
            <span id="p5-water-help">
              Para este recorrido usa S/ 240 y 60 m³. El archivo elegido no se lee ni se envía.
            </span>
          </Notice>
          <label htmlFor="water-example-file">Archivo de ejemplo (opcional)</label>
          <div className="p4-file-picker">
            <span aria-hidden="true">Seleccionar archivo</span>
            <input
              id="water-example-file"
              type="file"
              accept="image/jpeg,image/png,application/pdf"
              onChange={(event) => {
                setAttachment(event.target.files?.[0]?.name ?? '')
                event.target.value = ''
              }}
            />
          </div>
          {attachment && <p>Selección temporal: {attachment}</p>}
          {attachment && (
            <Button full variant="link" onClick={() => setAttachment('')}>
              Quitar archivo de ejemplo
            </Button>
          )}
          {issue && (
            <p id="p5-water-error" role="alert">
              {issue}
            </p>
          )}
          <Button
            full
            onClick={() => {
              if (billTotal.trim() === '240' && buildingVolume.trim() === '60') {
                setIssue('')
                go('A803')
              } else {
                setIssue('Completa los valores del ejemplo: S/ 240 y 60 m³.')
                ;(billTotal.trim() !== '240' ? billTotalRef : volumeRef).current?.focus()
              }
            }}
          >
            Continuar al reparto de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A801')}>
            Cancelar
          </Button>
        </>
      )}
      {main === 'A803' && (
        <>
          {example}
          <ListRow
            leading="usersRound"
            title="Departamentos"
            detail="5 seleccionados · ejemplo"
            onOpen={() => go('A804')}
          />
          {methods}
          <div className="p5-highlight">
            <span>En partes iguales · ejemplo</span>
            <strong>S/ 48 por departamento</strong>
          </div>
          <Button full variant="soft" onClick={() => go('A808')}>
            Ver detalle
          </Button>
          <Button full onClick={() => go('A808')}>
            Revisar reparto de ejemplo
          </Button>
        </>
      )}
      {current === 'A804' && (
        <Overlay title="Elegir departamentos" open onDismiss={() => go('A803')}>
          <div className="p-flow p5-demo">
            {example}
            <p>El ejemplo usa los cinco departamentos para conservar el desglose ilustrativo.</p>
            {units.map((unit, index) => (
              <label className="p5-check-row" key={unit}>
                <input
                  type="checkbox"
                  checked={participants[index]}
                  onChange={(event) => {
                    setParticipants((items) =>
                      items.map((selected, i) => (i === index ? event.target.checked : selected)),
                    )
                    setIssue('')
                  }}
                />
                <span>Dpto. {unit} · S/ 48 de ejemplo</span>
              </label>
            ))}
            <KeyValue label="Asignado en el ejemplo" value="S/ 240" />
            {issue && <p role="alert">{issue}</p>}
            <Button
              full
              onClick={() => {
                if (participants.every(Boolean)) go('A803')
                else setIssue('Selecciona los cinco departamentos para continuar con este ejemplo.')
              }}
            >
              Guardar selección de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('A803')}>
              Volver
            </Button>
          </div>
        </Overlay>
      )}
      {(main === 'A805' || main === 'A806') && (
        <>
          {methods}
          <div className="p5-highlight">
            <span>{main === 'A805' ? 'S/ 240 entre 8 personas' : 'S/ 240 entre 60 m³'}</span>
            <strong>{main === 'A805' ? 'S/ 30 por persona' : 'S/ 4 por m³'}</strong>
          </div>
          {units.map((unit, index) => (
            <KeyValue
              key={unit}
              label={`Dpto. ${unit} · ${main === 'A805' ? `${[2, 1, 2, 1, 2][index]} personas` : `${[10, 8, 16, 14, 12][index]} m³`}`}
              value={
                main === 'A805'
                  ? ['S/ 60', 'S/ 30', 'S/ 60', 'S/ 30', 'S/ 60'][index]
                  : ['S/ 40', 'S/ 32', 'S/ 64', 'S/ 56', 'S/ 48'][index]
              }
            />
          ))}
          <KeyValue label="Total asignado de ejemplo" value="S/ 240" />
          <Button full variant="soft" onClick={() => go(main === 'A805' ? 'A821' : 'A807')}>
            {main === 'A805' ? 'Ver residentes' : 'Ver lectura incompleta'}
          </Button>
          <Button
            full
            onClick={() => go(main === 'A805' ? 'A827' : readingComplete ? 'A828' : 'A807')}
          >
            Revisar reparto
          </Button>
          <Button full variant="link" onClick={() => go('A803')}>
            Cambiar método
          </Button>
        </>
      )}
      {main === 'A807' && (
        <>
          {example}
          <KeyValue label="Medidor general" value="60 m³" />
          <KeyValue label="Lecturas registradas" value="48 m³" />
          <KeyValue label="Diferencia del ejemplo" value="12 m³" />
          <Notice icon="info">
            Falta una lectura en este escenario. Elige el caso completo para continuar.
          </Notice>
          <label htmlFor="water-missing-reading">Consumo del Dpto. 302 de ejemplo en m³</label>
          <input
            id="water-missing-reading"
            ref={missingReadingRef}
            inputMode="decimal"
            value={missingReading}
            onChange={(event) => {
              setMissingReading(event.target.value)
              setIssue('')
            }}
            aria-invalid={!!issue && readingComplete}
            aria-describedby={
              issue && readingComplete
                ? 'water-missing-help water-missing-error'
                : 'water-missing-help'
            }
          />
          <p id="water-missing-help">Este recorrido utiliza la lectura de ejemplo de 12 m³.</p>
          <label>
            <input
              type="checkbox"
              checked={readingComplete}
              onChange={(event) => {
                setReadingComplete(event.target.checked)
                setIssue('')
              }}
            />{' '}
            Usar lectura de ejemplo de 12 m³
          </label>
          {issue && (
            <p id="water-missing-error" role="alert">
              {issue}
            </p>
          )}
          <Button
            full
            onClick={() => {
              if (!readingComplete) setIssue('Selecciona la lectura de ejemplo para continuar.')
              else if (missingReading.trim() !== '12') {
                setIssue('Ingresa 12 m³ para continuar con este ejemplo.')
                missingReadingRef.current?.focus()
              } else go('A806')
            }}
          >
            Volver a calcular el ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A806')}>
            Volver
          </Button>
        </>
      )}
      {current === 'A821' && (
        <Overlay title="Residentes por espacio" open onDismiss={() => go('A805')}>
          <div className="p-flow p4-proof p5-demo">
            {example}
            {units.slice(0, 4).map((unit, index) => (
              <KeyValue
                key={unit}
                label={`Dpto. ${unit}`}
                value={`${[2, 1, 2, 1, 2][index]} personas`}
              />
            ))}
            <label htmlFor="water-resident-count">Personas del Dpto. 302 en el ejemplo</label>
            <input
              id="water-resident-count"
              ref={residentCountRef}
              inputMode="numeric"
              value={residentCount}
              onChange={(event) => {
                setResidentCount(event.target.value)
                setIssue('')
              }}
              aria-invalid={!!issue}
              aria-describedby={
                issue ? 'water-resident-help water-resident-error' : 'water-resident-help'
              }
            />
            <p id="water-resident-help">Este escenario usa 2 personas en el Dpto. 302.</p>
            {issue && (
              <p id="water-resident-error" role="alert">
                {issue}
              </p>
            )}
            <Button
              full
              onClick={() => {
                if (residentCount.trim() === '2') go('A827')
                else {
                  setIssue('Ingresa 2 personas para continuar con este ejemplo.')
                  residentCountRef.current?.focus()
                }
              }}
            >
              Revisar ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('A805')}>
              Volver
            </Button>
          </div>
        </Overlay>
      )}
      {(current === 'A808' || current === 'A827' || current === 'A828') &&
        (() => {
          const detail = (
            <div className="p-flow p5-demo">
              {example}
              <h3>
                {current === 'A808'
                  ? 'En partes iguales'
                  : current === 'A827'
                    ? 'Por persona'
                    : 'Por consumo'}{' '}
                · ejemplo
              </h3>
              {current === 'A808' ? (
                units.map((unit) => <KeyValue key={unit} label={`Dpto. ${unit}`} value="S/ 48" />)
              ) : current === 'A827' ? (
                <>
                  <KeyValue label="Residentes de ejemplo" value="8" />
                  <KeyValue label="Monto por persona" value="S/ 30" />
                </>
              ) : (
                <>
                  <KeyValue label="Consumo total de ejemplo" value="60 m³" />
                  <KeyValue label="Suma de lecturas de ejemplo" value="60 m³" />
                </>
              )}
              <KeyValue label="Total ilustrativo" value="S/ 240" />
              <Notice icon="info">
                {current === 'A808'
                  ? 'La diferencia del ejemplo es S/ 0. Los permisos reales se verifican en el servicio.'
                  : current === 'A827'
                    ? 'En este ejemplo, el importe depende del número de residentes.'
                    : 'En este ejemplo, se consideran S/ 4 por metro cúbico.'}
              </Notice>
              <Button full onClick={() => go(current === 'A808' ? 'A809' : 'A829')}>
                Ver resultado de ejemplo
              </Button>
              <Button
                full
                variant="link"
                onClick={() =>
                  go(current === 'A808' ? 'A803' : current === 'A827' ? 'A805' : 'A806')
                }
              >
                Volver a editar
              </Button>
            </div>
          )
          return current === 'A808' ? (
            detail
          ) : (
            <Overlay
              title={current === 'A827' ? 'Revisar por persona' : 'Revisar por consumo'}
              open
              onDismiss={() => go(current === 'A827' ? 'A805' : 'A806')}
            >
              {detail}
            </Overlay>
          )
        })()}
      {(main === 'A809' || main === 'A829') && (
        <>
          <ResultState
            variant="success"
            title="Resultado de ejemplo"
            body="No se guardó ni publicó ningún reparto y no se enviaron avisos."
          />
          {example}
          <Button full onClick={() => go('A816')}>
            Consultar historial de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A801')}>
            Volver a servicios
          </Button>
        </>
      )}
    </div>
  )
  return current === 'A803' || current === 'A804' ? (
    <Overlay title="Repartir agua de ejemplo" open onDismiss={back}>
      {content}
    </Overlay>
  ) : (
    content
  )
}
