import { useState } from 'react'
import { usePrivate } from '../../../entities/session/flow'
import {
  Avatar,
  Badge,
  Button,
  ChoiceRow,
  Feedback,
  FormField,
  Input,
  KeyValue,
  ListRow,
  Notice,
  Overlay,
  SegmentedControl,
  Surface,
} from '../../../shared/ui'

export function InspectAccess({
  onHistory,
  accountName,
}: { onHistory?: () => void; accountName?: string } = {}) {
  const { main, view, go } = usePrivate()
  const [method, setMethod] = useState<'email' | 'temporary'>('email')
  const [space, setSpace] = useState('Espacio de ejemplo')
  const isList = ['A606', 'A613', 'A616'].includes(main)
  const selected = main === 'A613' ? 1 : main === 'A616' ? 2 : 0

  if (isList)
    return (
      <div className="p-flow p3-access">
        <Notice icon="info">Cuentas y espacios de demostración.</Notice>
        {selected === 0 && (
          <FormField label="Inmueble">
            {(props) => (
              <select {...props} className="p2-select" defaultValue="demo">
                <option value="demo">Inmueble de ejemplo</option>
              </select>
            )}
          </FormField>
        )}
        <SegmentedControl
          label="Estado de accesos"
          items={['Activos', 'Pendientes', 'Inactivos']}
          value={selected}
          onChange={(index) => go(index === 0 ? 'A606' : index === 1 ? 'A613' : 'A616')}
        />
        {selected === 0 &&
          [
            'Espacio de ejemplo',
            'Departamento 201 de ejemplo',
            'Departamento 101 de ejemplo',
            'Departamento 102 de ejemplo',
            'Departamento 202 de ejemplo',
          ].map((name) => (
            <ListRow
              key={name}
              leading="security"
              title={name}
              detail="Cuenta de ejemplo"
              onOpen={() => {
                setSpace(name)
                go('A607')
              }}
            />
          ))}
        {selected === 1 && (
          <>
            <Notice icon="mail">No hay invitaciones reales en esta demostración.</Notice>
            <Surface tone="panel" radius="md" padding={0}>
              <ListRow
                title="Invitación de ejemplo"
                detail="Pendiente de demostración"
                end={<Badge tone="info">Ejemplo</Badge>}
                onOpen={() => go('A607')}
              />
            </Surface>
            <Surface tone="panel" radius="md" padding={0}>
              <ListRow
                title="Invitación programada de ejemplo"
                detail="Sin envío real"
                onOpen={() => go('A607')}
              />
            </Surface>
          </>
        )}
        {selected === 2 && (
          <>
            {['Espacio sin asignar', 'Segundo espacio de ejemplo', 'Tercer espacio de ejemplo'].map(
              (name, index) => (
                <Surface key={name} tone="panel" radius="md" padding={0}>
                  <ListRow
                    title={name}
                    detail={
                      index === 0 ? 'Cuenta de ejemplo inactiva' : 'Cuenta inactiva de demostración'
                    }
                    end={<Badge>Sin acceso</Badge>}
                    onOpen={() => go('A503')}
                  />
                </Surface>
              ),
            )}
            <Notice icon="security" tone="info">
              La cuenta y su acceso se verificarán al iniciar otra estancia.
            </Notice>
          </>
        )}
        <div className="p-actions">
          <Button
            full
            onClick={() => go(selected === 0 ? 'A613' : selected === 2 ? 'A503' : 'A606')}
          >
            {selected === 0 ? 'Ver pendientes' : selected === 2 ? 'Nuevo alquiler' : 'Ver accesos'}
          </Button>
        </div>
      </div>
    )

  if (main === 'A612')
    return (
      <div className="p-flow p3-access">
        <div className="p2-property-result">
          <div className="p2-management-profile">
            <Avatar name="Inquilino de ejemplo" />
            <p>
              <strong>Inquilino de ejemplo</strong>
              <br />
              Espacio de ejemplo
            </p>
          </div>
          <Surface tone="panel" radius="md" padding={0}>
            <ListRow
              leading="security"
              title="Cuenta de ejemplo"
              detail="Estado de demostración"
              end={<Badge tone="danger">Suspendida · ejemplo</Badge>}
            />
          </Surface>
          <Notice icon="info" tone="info">
            No se suspendió ningún acceso.
          </Notice>
        </div>
        <div className="p-actions">
          <Button full onClick={() => go('A608')}>
            Reactivar acceso de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A607')}>
            Volver a la cuenta
          </Button>
        </div>
      </div>
    )

  if (main === 'A618')
    return (
      <div className="p-flow p3-access">
        <Surface tone="panel" radius="md" padding={0}>
          <ListRow
            leading="user"
            title={accountName || 'Inquilino de ejemplo'}
            detail="Nueva estancia de ejemplo"
            end={<Badge tone="success">Ejemplo</Badge>}
          />
        </Surface>
        <KeyValue label="Usuario" value="Cuenta de ejemplo" />
        <KeyValue label="Activación" value="Fecha de ejemplo" />
        <KeyValue label="Sesiones abiertas" value="Sin datos reales" />
        <Notice icon="security" tone="info">
          Esta vista no modifica la cuenta ni los documentos de ninguna estancia.
        </Notice>
        <div className="p-actions">
          <Button full icon="history" onClick={onHistory ?? (() => go('A412'))}>
            Ver historial de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A606')}>
            Volver a cuentas
          </Button>
        </div>
      </div>
    )

  if (main === 'A609' || main === 'A615')
    return (
      <div className="p-flow p3-access">
        <div className="p2-property-result">
          <Feedback
            icon={main === 'A609' ? 'mail' : 'security'}
            title="Demostración completada"
            tone="info"
          >
            {main === 'A609' ? 'No se envió ninguna invitación.' : 'No se cerró ninguna sesión.'}
          </Feedback>
          {main === 'A609' && (
            <Surface tone="panel" radius="md" padding={0}>
              <ListRow
                leading="security"
                title="Cuenta de ejemplo"
                detail="Sin invitación enviada"
              />
            </Surface>
          )}
        </div>
        <div className="p-actions">
          {main === 'A609' && (
            <Button full onClick={() => go('A613')}>
              Ver invitaciones
            </Button>
          )}
          <Button full variant={main === 'A609' ? 'link' : 'primary'} onClick={() => go('A607')}>
            Volver a la cuenta
          </Button>
        </div>
      </div>
    )

  if (main === 'A614')
    return (
      <div className="p-flow p3-access">
        <Notice icon="info">Actividad de ejemplo. No se muestran sesiones reales.</Notice>
        <div className="p2-management-profile">
          <Avatar name="Inquilino de ejemplo" />
          <p>
            <strong>Inquilino de ejemplo</strong>
            <br />
            Espacio de ejemplo
          </p>
        </div>
        <h3>Dispositivos conectados · ejemplo</h3>
        <ListRow
          leading="smartphone"
          title="Dispositivo de ejemplo"
          detail="Sesión de demostración"
        />
        <ListRow
          leading="monitor"
          title="Otro dispositivo de ejemplo"
          detail="Sesión de demostración"
        />
        <Notice icon="security">
          En este ejemplo no se cambian las credenciales ni el alquiler.
        </Notice>
        <div className="p-actions">
          <Button full variant="destructive" onClick={() => go('A615')}>
            Cerrar sesiones de ejemplo
          </Button>
          <Button full variant="link" onClick={() => go('A607')}>
            Volver a la cuenta
          </Button>
        </div>
      </div>
    )

  return (
    <div className="p-flow p3-access">
      <Notice icon="info">Cuenta de demostración. No representa una cuenta real.</Notice>
      <div className="p2-management-profile">
        <Avatar name="Inquilino de ejemplo" />
        <p>
          <strong>Inquilino de ejemplo</strong>
          <br />
          {space}
        </p>
      </div>
      <Notice icon="security">
        <strong>Cuenta de ejemplo</strong>
        <br />
        Estado de demostración
      </Notice>
      <KeyValue label="Último ingreso" value="Sin datos reales" />
      <KeyValue label="Sesiones abiertas" value="Sin datos reales" />
      <ListRow leading="security" title="Renovar acceso de ejemplo" onOpen={() => go('A608')} />
      <ListRow leading="smartphone" title="Cerrar sesiones de ejemplo" onOpen={() => go('A614')} />
      <ListRow
        leading="history"
        title="Actividad de la cuenta"
        detail="Sesiones de ejemplo"
        onOpen={() => go('A614')}
      />
      <Notice icon="security">La clave actual es privada.</Notice>
      <div className="p-actions">
        <Button full onClick={() => go('A608')}>
          Renovar acceso
        </Button>
        <Button full variant="link" onClick={() => go('A611')}>
          Suspender acceso
        </Button>
      </div>
      <Overlay
        title="Renovar acceso"
        open={view === 'A608'}
        onDismiss={() => go('A607', undefined, true)}
      >
        <div className="p-flow">
          <div className="p2-management-profile">
            <Avatar name="Inquilino de ejemplo" />
            <p>
              <strong>Inquilino de ejemplo</strong>
              <br />
              {space}
            </p>
          </div>
          <KeyValue label="Usuario" value="Cuenta de ejemplo" />
          <Notice icon="info">Esta demostración no envía invitaciones ni genera claves.</Notice>
          <ChoiceRow
            icon="mail"
            label="Enviar enlace por correo"
            name="access-method"
            checked={method === 'email'}
            onChange={() => setMethod('email')}
          />
          <ChoiceRow
            icon="security"
            label="Entregar una clave temporal"
            name="access-method"
            checked={method === 'temporary'}
            onChange={() => setMethod('temporary')}
          />
          <Button full onClick={() => go(method === 'email' ? 'A609' : 'A610')}>
            Continuar demostración
          </Button>
          <Button full variant="link" onClick={() => go('A607', undefined, true)}>
            Cancelar
          </Button>
        </div>
      </Overlay>
      <Overlay
        title="Clave temporal"
        open={view === 'A610'}
        onDismiss={() => go('A607', undefined, true)}
      >
        <div className="p-flow">
          <Notice icon="security">
            <strong>Cuenta de ejemplo</strong>
            <br />
            Clave temporal
          </Notice>
          <FormField label="Clave temporal">
            {(props) => <Input {...props} icon="security" value="No generada" readOnly />}
          </FormField>
          <Notice icon="security">No se generó ninguna clave temporal.</Notice>
          <Button full disabled>
            Copiar clave temporal
          </Button>
          <Button full onClick={() => go('A607', undefined, true)}>
            Entendido
          </Button>
        </div>
      </Overlay>
      <Overlay
        title="Suspender acceso"
        open={view === 'A611'}
        onDismiss={() => go('A607', undefined, true)}
      >
        <div className="p-flow">
          <div className="p2-management-profile">
            <Avatar name="Inquilino de ejemplo" />
            <p>
              <strong>Inquilino de ejemplo</strong>
              <br />
              {space}
            </p>
          </div>
          <Notice icon="info">Esta demostración no suspende cuentas ni cierra sesiones.</Notice>
          <Notice icon="info" tone="warning">
            El alquiler y los cobros no se modifican en esta demostración.
          </Notice>
          <Button full variant="destructive" onClick={() => go('A612')}>
            Confirmar demostración
          </Button>
          <Button full variant="link" onClick={() => go('A607', undefined, true)}>
            Cancelar
          </Button>
        </div>
      </Overlay>
    </div>
  )
}
