import { Notice, ListRow, Button } from '../../../shared/ui'
import {
  PropertySummary,
  ContractSummary,
  ContactSummary,
} from '../../../entities/session/Summaries'
import { assets } from '../../../entities/session/model'
import { Actions, usePrivate } from '../../../entities/session/flow'
export function MyLease() {
  const { session, future, demo, go } = usePrivate()
  const lease = session.lease!
  const contact = () => go('I601')
  return (
    <div className="p-lease">
      <PropertySummary title={lease.building} detail={'Surco · ' + lease.unit} />
      <section className="p-card">
        <ContractSummary lease={lease} />
        <ListRow leading="fileText" title="Mi contrato" onOpen={() => go('I302')} />
        <ListRow leading="lease" title="Ver detalle de mi alquiler" onOpen={() => go('I301')} />
        <ListRow leading="payments" title="Mis constancias de pago" onOpen={() => go('I414')} />
        <div className="p-mobile">
          <ListRow leading="conversations" title="Coordinar la entrega" onOpen={contact} />
        </div>
        <Button variant="link" size="sm" onClick={demo}>
          Simular fin de estancia
        </Button>
      </section>
      <section className="p-card p-flow">
        <h3 className="p-wide">Acceso y entrega</h3>
        <Notice tone="warning" icon="security">
          Al finalizar tu estancia se cerrará tu acceso a este departamento.
        </Notice>
        <div className="p-wide">
          <ContactSummary
            profile={{
              id: 'owner-1',
              name: 'Diego Rojas',
              photo: assets('diego'),
              phone: '',
              email: '',
              visible: false,
            }}
            detail="Administrador"
            action={contact}
            icon="chevronRight"
            label="Coordinar la entrega"
          />
        </div>
        <Actions primary="Escribir a Diego" accept={contact} icon="contact" />
      </section>
    </div>
  )
}
