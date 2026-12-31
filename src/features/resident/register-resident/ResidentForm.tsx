import { useState } from 'react'
import type { ResidentDraft } from '../../../entities/resident/demo'
import { Actions } from '../../../entities/session/flow'
import { Avatar, FormField, Input, Notice } from '../../../shared/ui'

const empty: ResidentDraft = { name: '', document: '', phone: '', email: '' }
export function ResidentForm({
  initial,
  detail,
  save,
  cancel,
}: {
  initial?: ResidentDraft
  detail?: string
  save: (data: ResidentDraft) => void
  cancel: () => void
}) {
  const [draft, setDraft] = useState<ResidentDraft>(initial ?? empty)
  const change = (key: keyof ResidentDraft, value: string) =>
    setDraft((current) => ({ ...current, [key]: value }))
  return (
    <form
      className="p-flow p3-lease-list"
      onSubmit={(event) => {
        event.preventDefault()
        save(draft)
      }}
    >
      {initial && (
        <div className="p2-management-profile">
          <Avatar name={initial.name} />
          <p>
            <strong>{initial.name}</strong>
            <br />
            {detail || 'Datos de contacto'}
          </p>
        </div>
      )}
      <FormField label="Nombres y apellidos" required>
        {(props) => (
          <Input
            {...props}
            icon="user"
            value={draft.name}
            onChange={(event) => change('name', event.target.value)}
          />
        )}
      </FormField>
      {!initial && (
        <FormField label="Documento">
          {(props) => (
            <Input
              {...props}
              icon="idCard"
              value={draft.document}
              onChange={(event) => change('document', event.target.value)}
            />
          )}
        </FormField>
      )}
      <FormField label="Celular">
        {(props) => (
          <Input
            {...props}
            icon="smartphone"
            type="tel"
            value={draft.phone}
            onChange={(event) => change('phone', event.target.value)}
          />
        )}
      </FormField>
      <FormField label="Correo">
        {(props) => (
          <Input
            {...props}
            icon="mail"
            type="email"
            value={draft.email}
            onChange={(event) => change('email', event.target.value)}
          />
        )}
      </FormField>
      <Notice icon="security" tone="info">
        {initial
          ? 'Confirma los datos de contacto antes de enviar una invitación.'
          : 'El registro no otorga acceso. Primero asigna un alquiler.'}
      </Notice>
      <Actions
        primary={initial ? 'Guardar cambios' : 'Guardar inquilino'}
        icon={initial ? undefined : 'check'}
        secondary="Cancelar"
        cancel={cancel}
      />
    </form>
  )
}
