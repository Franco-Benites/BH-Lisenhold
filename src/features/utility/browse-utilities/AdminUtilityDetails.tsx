import { useState, type Dispatch, type SetStateAction } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import {
  Button,
  ChoiceRow,
  KeyValue,
  ListRow,
  Notice,
  Overlay,
  SegmentedControl,
  Switch,
} from '../../../shared/ui'
import { MeterSeries } from '../../../entities/utility/ui/MeterSeries'

export function AdminUtilityDetails({
  preferences,
  setPreferences,
  method,
  setMethod,
}: {
  preferences: boolean[]
  setPreferences: Dispatch<SetStateAction<boolean[]>>
  method: string
  setMethod: Dispatch<SetStateAction<string>>
}) {
  const { view: main, go } = usePrivate()
  const [format, setFormat] = useState('PDF')
  const [draftPreferences, setDraftPreferences] = useState(preferences)
  const [draftMethod, setDraftMethod] = useState(method)
  const [exportWater, setExportWater] = useState(true)
  const [exportElectricity, setExportElectricity] = useState(true)
  const [origin, setOrigin] = useState<'A819' | 'A826'>('A826')
  const electricity = main === 'A825' || main === 'A826' || (main === 'A830' && origin === 'A826')
  return (
    <div className="p-flow p4-proof p5-demo">
      <Notice icon="info">
        Información de ejemplo. No hay conexión con servicios ni documentos reales.
      </Notice>
      {(main === 'A824' || main === 'A825') && (
        <>
          <div className="p5-preview">
            <div className="p5-preview-heading">
              <strong>BH-Lisenhold</strong>
              <span>Vista previa · ejemplo</span>
            </div>
            <h3>Recibo de {electricity ? 'luz' : 'agua'} · ejemplo</h3>
            <p>Los Olivos · Julio 2026</p>
            <p>{electricity ? 'Medidor del departamento' : 'Consumo compartido del edificio'}</p>
            {electricity ? (
              <>
                <KeyValue label="Lectura inicial" value="1,250 kWh" />
                <KeyValue label="Lectura final" value="1,350 kWh" />
                <KeyValue label="Total" value="S/ 62" />
              </>
            ) : (
              <>
                <KeyValue label="Consumo del edificio" value="60 m³" />
                <KeyValue label="Departamentos" value="5" />
                <KeyValue label="Total" value="S/ 240" />
              </>
            )}
            <p>
              {electricity ? 'Consumo de ejemplo: 100 kWh' : 'Por departamento: S/ 48 · ejemplo'}
            </p>
          </div>
          <ListRow leading="file" title="Archivo no disponible" detail="Vista ilustrativa" />
          <Button full disabled>
            Descargar recibo
          </Button>
          <Button full variant="soft" onClick={() => go(electricity ? 'A826' : 'A817')}>
            {electricity ? 'Ver consumo de luz' : 'Corregir reparto de ejemplo'}
          </Button>
          <Button full variant="link" onClick={() => go('A823')}>
            Volver a recibos
          </Button>
        </>
      )}
      {(main === 'A819' || main === 'A826' || main === 'A830') && (
        <>
          <SegmentedControl
            label="Servicio"
            items={['Agua', 'Luz']}
            variant="chips"
            value={electricity ? 1 : 0}
            onChange={(index) => go(index ? 'A826' : 'A819')}
          />
          <h3>Diciembre 2026 · ejemplo</h3>
          <p className="p4-amount">{electricity ? '88 kWh' : '51 m³'}</p>
          <MeterSeries
            values={electricity ? [100, 90, 96, 92, 97, 88] : [60, 55, 62, 58, 54, 51]}
            unit={electricity ? 'kWh' : 'm³'}
          />
          <KeyValue label="Noviembre · ejemplo" value={electricity ? '97 kWh' : '54 m³'} />
          <KeyValue label="Diciembre · ejemplo" value={electricity ? '88 kWh' : '51 m³'} />
          <Button full variant="soft" onClick={() => go(electricity ? 'A819' : 'A826')}>
            Ver consumo de {electricity ? 'agua' : 'luz'}
          </Button>
          <Button
            full
            onClick={() => {
              setOrigin(main === 'A819' ? 'A819' : 'A826')
              go('A830')
            }}
          >
            Opciones de exportación
          </Button>
        </>
      )}
      {main === 'A820' && (
        <>
          <ListRow
            leading="building"
            title="Los Olivos · ejemplo"
            detail="5 departamentos sintéticos"
          />
          <h3>Preferencias de ejemplo</h3>
          <p>Los cambios se conservan solo durante esta demostración.</p>
          <label htmlFor="utility-default-method">Reparto predeterminado de ejemplo</label>
          <select
            id="utility-default-method"
            value={draftMethod}
            onChange={(event) => setDraftMethod(event.target.value)}
          >
            <option>Por igual</option>
            <option>Por personas</option>
            <option>Por consumo</option>
          </select>
          {[
            'Agua compartida',
            'Luz individual',
            'Gastos comunes',
            'Enviar aviso al distribuir',
          ].map((label, index) => (
            <Switch
              key={label}
              label={label}
              checked={draftPreferences[index]}
              onChange={(checked) =>
                setDraftPreferences((items) =>
                  items.map((value, i) => (i === index ? checked : value)),
                )
              }
            />
          ))}
          <Button
            full
            onClick={() => {
              setPreferences(draftPreferences)
              setMethod(draftMethod)
              go(
                'A801',
                'Preferencias de ejemplo conservadas en memoria; no se guardaron cambios reales.',
              )
            }}
          >
            Guardar preferencias de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A801')}>
            Cancelar
          </Button>
        </>
      )}
      {main === 'A830' && (
        <Overlay title="Exportar consumos de ejemplo" open onDismiss={() => go(origin)}>
          <div className="p-flow p4-proof p5-demo">
            <p>No existe un informe disponible en esta demostración.</p>
            <ListRow
              leading="building"
              title="Los Olivos · ejemplo"
              detail="Julio a diciembre de 2026"
            />
            <label>
              <input
                type="checkbox"
                checked={exportWater}
                onChange={(event) => setExportWater(event.target.checked)}
              />{' '}
              Agua · m³
            </label>
            <label>
              <input
                type="checkbox"
                checked={exportElectricity}
                onChange={(event) => setExportElectricity(event.target.checked)}
              />{' '}
              Luz · kWh
            </label>
            <fieldset className="p5-choices">
              <legend>Formato de ejemplo</legend>
              <ChoiceRow
                label="PDF"
                icon="fileText"
                name="utility-export-format"
                checked={format === 'PDF'}
                onChange={() => setFormat('PDF')}
              />
              <ChoiceRow
                label="Hoja de cálculo"
                icon="fileSpreadsheet"
                name="utility-export-format"
                checked={format === 'Hoja de cálculo'}
                onChange={() => setFormat('Hoja de cálculo')}
              />
            </fieldset>
            <Button full disabled>
              Descargar informe
            </Button>
            <Button full variant="link" onClick={() => go(origin)}>
              Volver a consumos
            </Button>
          </div>
        </Overlay>
      )}
    </div>
  )
}
