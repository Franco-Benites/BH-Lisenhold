import { useRef, useState } from 'react'
import {
  Switch,
  Field,
  Select,
  Metric,
  ListRow,
  Notice,
  FileRow,
  Overlay,
  ChoiceRow,
  Button,
} from '../../../shared/ui'
import { imageUpload } from '../../../shared/utils/upload'
import { Actions, usePrivate } from '../../../entities/session/flow'
import type { PaymentMethod } from '../../../entities/session/model'
const caption = (m: PaymentMethod) => (m.type === 'Yape' ? 'Yape' : m.bank + ' · ' + m.kind)
const detail = (m: PaymentMethod) =>
  m.type === 'Yape'
    ? 'Celular terminado en ' + m.number.slice(-3)
    : 'Cuenta terminada en ' + m.number.slice(-4)
export function ManagePaymentMethods() {
  const { data, view, main, go, commit, api, refresh, future } = usePrivate()
  const [choice, pick] = useState<PaymentMethod['type']>('Banco')
  const [draft, set] = useState<PaymentMethod | undefined>()
  const [error, fail] = useState(''),
    [busy, loading] = useState(false)
  const file = useRef<HTMLInputElement>(null)
  function edit(type: PaymentMethod['type'], item?: PaymentMethod) {
    set(
      item ?? {
        id: '',
        holder: data.profile.name,
        bank: 'BCP',
        kind: 'Ahorros',
        number: '',
        cci: '',
        visible: true,
        type,
      },
    )
    fail('')
    go(type === 'Yape' ? 'A1304' : 'A1314', undefined, view === 'A1315')
  }
  const list = () => {
    set(undefined)
    go('A1303', undefined, true)
  }
  if (main === 'A1303' || !draft)
    return (
      <>
        <Metric icon="payments" title="Cobros en soles" detail="Disponibles para tus inquilinos" />
        <h3>Cuentas de destino</h3>
        <div>
          {data.payments.map((m) => (
            <ListRow
              key={m.id}
              leading={m.type === 'Yape' ? 'smartphone' : 'landmark'}
              title={caption(m)}
              detail={detail(m)}
              end={m.visible ? (m.type === 'Yape' ? 'Activo' : 'Activa') : 'Oculto'}
              onOpen={() => edit(m.type, m)}
            />
          ))}
          {!data.payments.length && <p>Aún no tienes medios de pago.</p>}
        </div>
        <Switch
          label="Permitir registro en efectivo"
          checked={data.cash}
          onChange={(cash) =>
            commit(() => {
              api.patch({ cash })
              refresh()
            })
          }
        />
        <Notice icon="shieldCheck" tone="info">
          Los inquilinos adjuntan sus comprobantes. Revisa el abono en tu cuenta antes de
          confirmarlo.
        </Notice>
        <Actions
          primary="Agregar medio de pago"
          icon="plus"
          accept={() => {
            pick('Banco')
            go('A1315')
          }}
          secondary="Ver cobros"
          cancel={() => go('A701')}
        />
        <Overlay title="Nuevo medio de pago" open={view === 'A1315'} onDismiss={list}>
          <div className="p-flow">
            <ChoiceRow
              label="Transferencia bancaria"
              icon="landmark"
              name="medio"
              checked={choice === 'Banco'}
              onChange={() => pick('Banco')}
            />
            <ChoiceRow
              label="Yape"
              icon="smartphone"
              name="medio"
              checked={choice === 'Yape'}
              onChange={() => pick('Yape')}
            />
            <Notice icon="security" tone="info">
              El medio de pago se mostrará únicamente a las personas que tengan un alquiler activo.
            </Notice>
            <Actions
              primary="Continuar"
              accept={() => edit(choice)}
              secondary="Cancelar"
              cancel={list}
            />
          </div>
        </Overlay>
      </>
    )
  const d = draft
  const yape = d.type === 'Yape'
  const rest = data.payments.filter((x) => x.id !== d.id)
  const close = () => go(main, undefined, true)
  function save() {
    const number = d.number.replace(/\s/g, '').replace(/^\+51/, '')
    const cci = d.cci.replace(/\s/g, '')
    if (!d.holder.trim()) {
      fail('Escribe el nombre del titular.')
      return
    }
    if (yape ? !/^9\d{8}$/.test(number) : !/^\d{8,20}$/.test(number)) {
      fail(
        yape
          ? 'Ingresa un celular de 9 dígitos que empiece con 9.'
          : 'Ingresa de 8 a 20 dígitos en el número de cuenta.',
      )
      return
    }
    if (!yape && !/^\d{20}$/.test(cci)) {
      fail('El CCI debe tener 20 dígitos.')
      return
    }
    if (rest.some((m) => m.type === d.type && (m.number === number || (!yape && m.cci === cci)))) {
      fail('Este medio ya está registrado. Revisa el número.')
      return
    }
    commit(() => {
      api.patch({ payments: [...rest, { ...d, id: d.id || String(Date.now()), number, cci }] })
      set(undefined)
      go('A1303', 'Medio guardado en la demo.', true)
    })
  }
  return (
    <form
      className="p-flow"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      {yape ? (
        <Metric icon="smartphone" title="Yape" detail="Cobros en soles" />
      ) : (
        <Select
          label="Banco"
          icon="landmark"
          items={['BCP', 'Interbank', 'BBVA', 'Scotiabank', 'Banco de la Nación']}
          value={d.bank}
          update={(bank) => set({ ...d, bank })}
        />
      )}
      <Field
        label={yape ? 'Nombre del titular' : 'Titular'}
        icon="user"
        value={d.holder}
        update={(holder) => set({ ...d, holder })}
        required
        maxLength={80}
      />
      {!yape && (
        <Select
          label="Tipo de cuenta"
          icon="payments"
          items={['Ahorros en soles', 'Corriente en soles']}
          value={d.kind + ' en soles'}
          update={(kind) => set({ ...d, kind: kind.split(' ')[0] })}
        />
      )}
      <Field
        label={yape ? 'Celular' : 'Número de cuenta'}
        icon={yape ? 'phone' : 'creditCard'}
        inputMode="numeric"
        autoComplete="off"
        value={d.number}
        update={(number) => set({ ...d, number })}
        required
      />
      {yape ? (
        <>
          <input
            type="file"
            hidden
            ref={file}
            accept="image/png,image/jpeg"
            onChange={async (e) => {
              const f = e.target.files?.[0]
              if (!f) return
              loading(true)
              try {
                const qr = await imageUpload(f)
                set((prev) => (prev ? { ...prev, qr } : prev))
                fail('')
              } catch (e) {
                fail((e as Error).message)
              } finally {
                loading(false)
              }
            }}
          />
          {d.qr ? (
            <FileRow
              name={d.qr.name}
              detail={'Imagen · ' + Math.ceil(d.qr.size / 1024) + ' KB'}
              onOpen={() => file.current?.click()}
            />
          ) : (
            <Button variant="soft" icon="qr" onClick={() => file.current?.click()}>
              Adjuntar QR de Yape
            </Button>
          )}
        </>
      ) : (
        <Field
          label="CCI"
          icon="security"
          inputMode="numeric"
          value={d.cci}
          autoComplete="off"
          update={(cci) => set({ ...d, cci })}
          required
        />
      )}
      <Switch
        label="Mostrar a los inquilinos"
        checked={d.visible}
        onChange={(visible) => set({ ...d, visible })}
      />
      {yape && <Notice tone="warning">Verifica el nombre y el número antes de guardar.</Notice>}
      {error && <Notice tone="danger">{error}</Notice>}
      <Actions
        primary={yape ? 'Guardar Yape' : 'Guardar cuenta'}
        disabled={busy}
        icon="check"
        secondary={d.id ? 'Quitar medio' : 'Cancelar'}
        cancel={() => (d.id ? go('A1316') : list())}
      />
      <Overlay title="Quitar medio de pago" open={view === 'A1316'} onDismiss={close}>
        <div className="p-flow">
          <Metric title={caption(d)} detail={detail(d)} icon={yape ? 'smartphone' : 'landmark'} />
          <p>
            Dejará de aparecer como opción de pago. Los abonos registrados seguirán en el historial.
          </p>
          <Notice icon="landmark">
            {rest.some((x) => x.visible)
              ? caption(rest.find((x) => x.visible)!) + ' seguirá disponible.'
              : 'No quedarán medios digitales visibles.'}
          </Notice>
          <Actions
            primary="Quitar medio"
            icon="trash2"
            variant="destructive"
            accept={() =>
              commit(() => {
                api.patch({ payments: rest })
                list()
              })
            }
            secondary="Cancelar"
            cancel={close}
          />
        </div>
      </Overlay>
    </form>
  )
}
