import { useState, type FormEvent } from 'react'
import { usePrivate, type View } from '../../../entities/session/flow'
import { MaintenanceSummary } from '../../../entities/maintenance/MaintenanceSummary'
import {
  Button,
  DemoFilePicker,
  Feedback,
  ListRow,
  Notice,
  Overlay,
  SearchField,
  SegmentedControl,
  Select,
  TextArea,
  Timeline,
} from '../../../shared/ui'

const guides: { title: string; id: View; terms: string }[] = [
  { title: '¿Cómo registro un pago?', id: 'I703', terms: 'pago registrar' },
  { title: '¿Cómo se reparte el agua?', id: 'I710', terms: 'agua servicios' },
  { title: '¿Dónde veo mi contrato?', id: 'I711', terms: 'contrato alquiler' },
  { title: '¿Cómo corrijo un comprobante?', id: 'I712', terms: 'pago corregir comprobante' },
]
const guideActions: Partial<Record<View, { target: View; label: string }>> = {
  I703: { target: 'I401', label: 'Ir a pagos' },
  I710: { target: 'I502', label: 'Ir al detalle del agua' },
  I711: { target: 'I302', label: 'Ver contrato de ejemplo' },
  I712: { target: 'I410', label: 'Ir al pago observado de ejemplo' },
}

export function TenantHelp() {
  const { main, view, go } = usePrivate()
  const guideAction = guideActions[main]
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Gasfitería')
  const [place, setPlace] = useState('Cocina')
  const [description, setDescription] = useState('')
  const [error, setError] = useState('')
  const [photo, setPhoto] = useState('')
  const normalized = (value: string) =>
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  const matching = guides.filter((item) =>
    normalized(item.title + ' ' + item.terms).includes(normalized(query.trim())),
  )
  function review(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!description.trim()) {
      setError('Describe el problema para revisar el reporte.')
      return
    }
    setError('')
    go('I705')
  }
  return (
    <div className="p-flow p6-layout">
      <Notice icon="info">
        Contenido y solicitudes de ejemplo. No se envían reportes ni se programan visitas.
      </Notice>
      {(main === 'I701' || main === 'I702') && (
        <>
          <SearchField
            label="Buscar en ayuda"
            value={query}
            update={(value) => {
              setQuery(value)
              if (main === 'I701') go('I702')
            }}
            placeholder="Escribe una pregunta"
          />
          <h3>Preguntas frecuentes</h3>
          {matching.map((item) => (
            <ListRow
              key={item.id}
              leading="circleHelp"
              title={item.title}
              onOpen={() => go(item.id)}
            />
          ))}
          {!matching.length && <p role="status">No hay coincidencias. Prueba con otra palabra.</p>}
          <h3>Mantenimiento</h3>
          <ListRow leading="maintenance" title="Reportar un problema" onOpen={() => go('I704')} />
          <ListRow leading="clipboardList" title="Mis solicitudes" onOpen={() => go('I707')} />
          <Button full icon="contact" onClick={() => go('I601')}>
            Escribir a Diego
          </Button>
        </>
      )}
      {(main === 'I704' || main === 'I705') && (
        <form className="p-flow" onSubmit={review} noValidate>
          <p>Los Olivos · Dpto. 302 · ejemplo</p>
          <Select
            label="Categoría"
            value={category}
            update={setCategory}
            items={['Gasfitería', 'Electricidad', 'Otro']}
            icon="maintenance"
          />
          <Select
            label="Lugar"
            value={place}
            update={setPlace}
            items={['Cocina', 'Baño', 'Otro']}
            icon="location"
          />
          <TextArea
            label="¿Qué ocurrió?"
            value={description}
            update={(value) => {
              setDescription(value)
              setError('')
            }}
            error={error}
          />
          <DemoFilePicker
            label="Foto opcional del reporte"
            triggerLabel="Adjuntar foto opcional de ejemplo"
            imagesOnly
            onSelect={setPhoto}
          />
          {photo && <p>Selección temporal: {photo}. No se lee ni se guarda.</p>}
          <div className="p6-actions">
            <Button type="submit" full>
              Revisar reporte de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('I701')}>
              Cancelar
            </Button>
          </div>
        </form>
      )}
      <Overlay
        title="Revisar reporte de ejemplo"
        open={view === 'I705'}
        onDismiss={() => go('I704')}
      >
        <div className="p-flow">
          <MaintenanceSummary title={`${category} · ${place}`} detail="Reporte de ejemplo" />
          <h3>Descripción</h3>
          <p>{description || 'No hay una descripción en este ejemplo.'}</p>
          {photo && <p>{photo} · selección temporal</p>}
          <Button full onClick={() => go('I706')}>
            Ver resultado de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('I704')}>
            Volver a editar
          </Button>
        </div>
      </Overlay>
      {main === 'I706' && (
        <>
          <Feedback icon="circleCheck" title="Reporte de ejemplo">
            No se envió ninguna solicitud. Puedes revisar un seguimiento ilustrativo.
          </Feedback>
          <div className="p6-actions">
            <Button full onClick={() => go('I708')}>
              Ver seguimiento de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('I701')}>
              Volver a ayuda
            </Button>
          </div>
        </>
      )}
      {(main === 'I707' || main === 'I709') && (
        <>
          <SegmentedControl
            label="Estado de solicitudes de ejemplo"
            items={['Abiertas', 'Resueltas']}
            value={main === 'I709' ? 1 : 0}
            onChange={(index) => go(index ? 'I709' : 'I707')}
          />
          <ListRow
            leading="maintenance"
            title="Caño de cocina · ejemplo"
            detail={main === 'I709' ? 'Resuelta · ejemplo' : 'En proceso · ejemplo'}
            onOpen={() => go('I708')}
          />
          {main === 'I709' && <p>Respuesta de ejemplo: se cambió el empaque del caño.</p>}
          {main === 'I707' && (
            <>
              <ListRow
                leading="maintenance"
                title="Gasfitería"
                detail="Visita ilustrativa · ejemplo"
                onOpen={() => go('I708')}
              />
              <Notice icon="info">Este seguimiento es un ejemplo y no genera avisos.</Notice>
            </>
          )}
          <div className="p6-actions">
            <Button full onClick={() => go('I708')}>
              Ver seguimiento de ejemplo
            </Button>
            <Button full variant="link" onClick={() => go('I704')}>
              Nuevo reporte
            </Button>
          </div>
        </>
      )}
      {main === 'I708' && (
        <>
          <ListRow
            leading="maintenance"
            title="Caño de cocina · ejemplo"
            detail="Solicitud 024 · escenario ilustrativo"
          />
          <h3>Seguimiento de ejemplo</h3>
          <Timeline
            steps={[
              ['Reporte simulado', '6 jul · 08:30'],
              ['Atención de ejemplo', '6 jul · 10:20'],
              ['Visita ilustrativa', '8 jul · 09:00'],
            ]}
          />
          <div className="p6-actions">
            <Button full onClick={() => go('I601')}>
              Escribir a Diego
            </Button>
            <Button full variant="link" onClick={() => go('I707')}>
              Mis solicitudes
            </Button>
          </div>
        </>
      )}
      {main === 'I703' && (
        <>
          <h3>¿Cómo registro un pago?</h3>
          <Timeline
            steps={[
              ['Paga por tu cuenta', 'Consulta los medios en Cómo pagar.'],
              ['Adjunta tu comprobante', 'En Pagos, elige Enviar comprobante.'],
              ['Revisa los datos', 'Comprueba el monto y el archivo.'],
              ['Consulta el estado', 'La revisión real requiere conectar el servicio.'],
            ]}
          />
        </>
      )}
      {main === 'I710' && (
        <>
          <h3>¿Cómo se reparte el agua?</h3>
          <p>
            En este ejemplo, S/ 240 se divide en partes iguales entre cinco departamentos: S/ 48 por
            departamento.
          </p>
          <Notice tone="info" icon="water">
            Julio · 5 departamentos · S/ 240 ÷ 5 = S/ 48
          </Notice>
        </>
      )}
      {main === 'I711' && (
        <>
          <h3>¿Dónde veo mi contrato?</h3>
          <p>Puedes consultar el contrato de ejemplo desde Mi alquiler.</p>
          <ListRow
            leading="file"
            title="Contrato de ejemplo"
            detail="No hay un archivo disponible"
          />
          <Notice icon="info">
            La disponibilidad y el alcance del contrato requieren el servicio.
          </Notice>
        </>
      )}
      {main === 'I712' && (
        <>
          <h3>¿Cómo corrijo un comprobante?</h3>
          <p>En Pagos, revisa el motivo de observación y reemplaza el archivo.</p>
          <Timeline
            steps={[
              ['Reemplaza el archivo', 'Elige una imagen o PDF legible.'],
              ['Revisa los datos', 'Comprueba la fecha y el monto.'],
              ['Revisa el resultado', 'El estado real requiere el servicio.'],
            ]}
          />
          <Notice tone="warning">No vuelvas a pagar para corregir un archivo.</Notice>
        </>
      )}
      {guideAction && (
        <div className="p6-actions">
          <Button full onClick={() => go(guideAction.target)}>
            {guideAction.label}
          </Button>
          <Button full variant="link" onClick={() => go('I601')}>
            Escribir a Diego
          </Button>
        </div>
      )}
    </div>
  )
}
