import { useEffect } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import { assets } from '../../../entities/session/model'
import { PropertySummary } from '../../../entities/session/Summaries'
import {
  Avatar,
  Badge,
  Button,
  Feedback,
  KeyValue,
  ListRow,
  Notice,
  Surface,
  Text,
} from '../../../shared/ui'

export function TenantLease() {
  const { main, session, go, future } = usePrivate()
  const lease = session.lease
  useEffect(() => {
    if (!lease) go('I801', 'No hay una estancia disponible.', true)
  }, [lease?.stayId])
  if (!lease) return null
  const contact = () => go('I601')
  if (main === 'I303')
    return (
      <div className="p-flow p3-access">
        <div className="p2-property-result">
          <Feedback icon="file" title="Ejemplo de descarga" tone="info">
            No se descargó ningún archivo. El contrato aún no está disponible.
          </Feedback>
          <Surface tone="card" radius="md" padding={12} className="p3-contract-result-file">
            <ListRow
              leading="file"
              title="Contrato no disponible"
              detail={`${lease.building} · ${lease.unit}`}
            />
          </Surface>
        </div>
        <div className="p-actions">
          <Button full onClick={() => go('I301')}>
            Volver a mi alquiler
          </Button>
        </div>
      </div>
    )
  if (main === 'I302')
    return (
      <div className="p-flow p3-lease-list">
        <Notice icon="info">No hay un archivo de contrato disponible en esta demostración.</Notice>
        <ListRow leading="file" title="Mi contrato" detail={`${lease.building} · ${lease.unit}`} />
        <Surface tone="panel" radius="md" padding={24} className="p-flow">
          <h3>Resumen de la estancia</h3>
          <p>
            {lease.building} · {lease.unit}
          </p>
          <KeyValue label="Inicio" value="Sin información" />
          <KeyValue label="Fin" value={lease.end} />
          <KeyValue label="Renta mensual" value="Sin información" />
          <p>Vista de ejemplo; no sustituye al documento.</p>
        </Surface>
        <Button full variant="link" onClick={() => go('I303')}>
          Ver ejemplo del resultado
        </Button>
        <div className="p-actions">
          <Button full icon="download" disabled>
            Descargar contrato
          </Button>
          <Button full variant="link" icon="conversations" onClick={() => go('I304')}>
            Consultar al administrador
          </Button>
        </div>
      </div>
    )
  if (main === 'I304')
    return (
      <div className="p-flow p3-lease-list">
        <div className="p2-management-profile">
          <Avatar name="Diego Rojas" src={assets('diego')} />
          <p>
            <strong>Diego Rojas</strong>
            <br />
            Administrador de ejemplo
          </p>
        </div>
        <PropertySummary title={lease.building} detail={lease.unit} image="verde" />
        <h3>¿Qué necesitas?</h3>
        <ListRow leading="conversations" title="Enviar un mensaje" onOpen={contact} />
        <ListRow leading="maintenance" title="Reportar un problema" onOpen={() => go('I704')} />
        <ListRow leading="fileQuestion" title="Preguntar por mi contrato" onOpen={contact} />
        <div className="p-actions">
          <Button full icon="conversations" onClick={contact}>
            Escribir al administrador
          </Button>
        </div>
      </div>
    )
  if (main === 'I305')
    return (
      <div className="p-flow p3-lease-list">
        <div className="p3-lease-amount">
          <div>
            <span>Alquiler mensual</span>
            <Text as="p" variant="section" weight={700}>
              Sin información
            </Text>
          </div>
          <Badge tone="neutral">Sin datos</Badge>
        </div>
        <KeyValue label="Espacio" value={lease.unit} />
        <KeyValue label="Concepto" value="Renta mensual" />
        <KeyValue label="Desde" value="Sin información" />
        <KeyValue label="Hasta" value="Sin información" />
        <Notice icon="info" tone="info">
          El importe no está disponible en esta demostración.
        </Notice>
        <ListRow leading="file" title="Consultar contrato" onOpen={() => go('I302')} />
        <div className="p-actions">
          <Button full icon="payments" onClick={() => go('I401')}>
            Ver pagos
          </Button>
          <Button full variant="link" onClick={contact}>
            Escribir al administrador
          </Button>
        </div>
      </div>
    )
  return (
    <div className="p-flow p3-lease-list">
      <PropertySummary title={lease.building} detail={lease.unit} image="verde" />
      <Notice icon="info">Datos de demostración de tu estancia.</Notice>
      <ListRow
        leading="lease"
        title="Alquiler mensual"
        detail="Sin información"
        onOpen={() => go('I305')}
      />
      <ListRow leading="calendar" title="Inicio" detail="Sin información" />
      <ListRow leading="calendarCheck" title="Fin de contrato" detail={lease.end} />
      <ListRow
        leading="user"
        title="Administrador"
        detail="Contacto de ejemplo"
        onOpen={() => go('I304')}
      />
      <div className="p-actions">
        <Button full icon="file" onClick={() => go('I302')}>
          Ver contrato
        </Button>
        <Button full variant="link" onClick={() => go('I401')}>
          Ver pagos
        </Button>
      </div>
    </div>
  )
}
