'use client'
import { useId, useState, useRef } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { zodResolver } from '@hookform/resolvers/zod'
import {
  Alert,
  Badge,
  Button,
  FormField,
  Icon,
  IconButton,
  Image,
  Input,
  ListRow,
  Overlay,
  PageHeader,
  ResultState,
  Surface,
  Text,
} from '../../shared/ui'
import { money } from '../../shared/utils/money'
import { photos, photoSource } from './catalog'
export type CardOptions = { available: boolean; price: boolean; details: boolean; photo: number }
export const defaults: CardOptions = { available: true, price: true, details: true, photo: 0 }
export function Listing({
  options,
  changePhoto,
}: {
  options: CardOptions
  changePhoto: (index: number) => void
}) {
  const [saved, setSaved] = useState(false)
  const [open, setOpen] = useState(false)
  const [hour, pick] = useState('')
  const [finished, finish] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const reduce = useReducedMotion()
  const { available, photo, price, details } = options
  const [file, , alt] = photos[photo]
  const move = (delta: number) => changePhoto((photo + delta + photos.length) % photos.length)
  return (
    <Surface className="listing" padding={0} elevation={2}>
      <div className="listing-media" role="group" aria-label="Fotos de Casa Grau">
        <motion.div
          key={file}
          initial={reduce ? false : { opacity: 0.7, scale: 1.025 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.2 }}
        >
          <Image src={photoSource(file)} alt={alt} ratio="auto" loading="eager" />
        </motion.div>
        <div className="media-tools">
          <span className="availability" data-free={available}>
            <span />
            {available ? 'Disponible' : 'Reservado'}
          </span>
          <IconButton
            variant="photo"
            icon="favorite"
            label="Guardar inmueble"
            pressed={saved}
            onClick={() => setSaved(!saved)}
          />
        </div>
        <div className="photo-controls">
          <IconButton
            variant="photo"
            icon="chevronLeft"
            label="Foto anterior"
            onClick={() => move(-1)}
          />
          <span aria-live="polite" aria-atomic="true">
            {photo + 1} / {photos.length}
          </span>
          <IconButton
            variant="photo"
            icon="chevronRight"
            label="Foto siguiente"
            onClick={() => move(1)}
          />
        </div>
      </div>
      <div className="listing-copy">
        <div className="listing-name">
          <h2>Casa Grau</h2>
          {saved && (
            <Badge tone="info" icon="check">
              Guardado
            </Badge>
          )}
        </div>
        <p className="location">
          <Icon name="location" size={16} />
          Barranco, Lima
        </p>
        {details && (
          <div className="amenities">
            <span>
              <Icon name="bedDouble" />2 dormitorios
            </span>
            <span>
              <Icon name="bath" />1 baño
            </span>
            <span>
              <Icon name="dimension" />
              68 m²
            </span>
          </div>
        )}
        <div className="listing-foot">
          {price && (
            <div>
              <strong>{money(180000)}</strong>
              <span> / mes</span>
            </div>
          )}
          <Button
            size="md"
            ref={trigger}
            icon="visit"
            onClick={() => {
              setOpen(true)
              finish(false)
              pick('')
            }}
            disabled={!available}
          >
            {available ? 'Agendar visita' : 'Sin horarios'}
          </Button>
        </div>
      </div>
      <Overlay
        open={open}
        title="Agendar visita"
        description="Casa Grau · Barranco, Lima"
        returnFocus={trigger}
        onDismiss={() => setOpen(false)}
        footer={
          finished ? (
            <Button onClick={() => setOpen(false)}>Cerrar ejemplo</Button>
          ) : (
            <Button disabled={!hour} onClick={() => finish(true)}>
              Probar selección
            </Button>
          )
        }
      >
        {finished ? (
          <ResultState
            focusOnMount
            variant="success"
            title="Horario seleccionado"
            body={'Elegiste las ' + hour + '. Esta demostración no envía solicitudes.'}
          />
        ) : (
          <>
            <Text as="h3" variant="label" weight={600}>
              Sábado 11 de julio · Hora de Lima
            </Text>
            <div className="mt-3 mb-4">
              {['10:00 a. m.', '12:00 p. m.', '4:00 p. m.'].map((h) => (
                <ListRow
                  key={h}
                  leading="clock"
                  title={h}
                  selected={hour === h}
                  onOpen={() => pick(h)}
                />
              ))}
            </div>
            <Alert>Vista de prueba. No se reservará ningún turno.</Alert>
          </>
        )}
      </Overlay>
    </Surface>
  )
}
const schema = z.object({
  name: z.string().trim().min(3, 'Escribe al menos tres caracteres.'),
  district: z.string().trim().min(2, 'Ingresa un distrito.'),
  address: z.string().trim().min(4, 'Ingresa una dirección.'),
})
export function RegisterSample() {
  const [ready, setReady] = useState(false)
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: 'Casa Prado', district: 'Pueblo Libre', address: 'Jr. El Prado 420' },
  })
  return (
    <Surface className="form-demo" elevation={1} padding={24}>
      {ready ? (
        <ResultState
          title="Datos validados"
          focusOnMount
          variant="success"
          body="El ejemplo termina aquí. No se creó ningún inmueble."
          action={<Button onClick={() => setReady(false)}>Volver al formulario</Button>}
        />
      ) : (
        <form noValidate className="grid gap-4" onSubmit={handleSubmit(() => setReady(true))}>
          <PageHeader title="Nuevo inmueble" level={2} />
          <FormField label="Nombre" required error={errors.name?.message}>
            {(props) => <Input {...props} {...register('name')} icon="property" />}
          </FormField>
          <FormField label="Distrito" required error={errors.district?.message}>
            {(props) => <Input {...props} {...register('district')} icon="location" />}
          </FormField>
          <FormField label="Dirección privada" required error={errors.address?.message}>
            {(props) => <Input {...props} {...register('address')} icon="location" />}
          </FormField>
          <Alert>La dirección exacta solo se mostrará si decides publicarla.</Alert>
          <Button type="submit">Validar datos</Button>
          <Button variant="link" onClick={() => reset()}>
            Restablecer
          </Button>
        </form>
      )}
    </Surface>
  )
}
export function TaskSample({ water = false }: { water?: boolean }) {
  const [open, setOpen] = useState(false)
  const [total, setTotal] = useState(water ? '240' : '1310')
  const inputId = useId()
  const [error, setError] = useState('')
  const [finished, finish] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const input = useRef<HTMLInputElement>(null)
  const title = water ? 'Repartir agua' : 'Enviar comprobante'
  const value = Number(total)
  const valid = /^[0-9]{1,7}([.][0-9]{1,2})?$/.test(total) && value > 0
  const cents = valid ? Math.round(value * 100) : null
  const even = cents !== null && cents % 5 === 0
  const message = water
    ? 'El ejemplo requiere cinco cuotas iguales, sin céntimos sobrantes.'
    : 'Escribe un importe mayor a cero.'
  return (
    <Surface className="form-demo" elevation={1} padding={24}>
      <div className="grid gap-5">
        <Text variant="section" as="h2">
          {water ? 'Servicios' : 'Pagos'}
        </Text>
        <ListRow
          leading={water ? 'water' : 'payments'}
          title={water ? 'Agua de julio' : 'Julio de 2026'}
          detail={water ? 'Los Olivos · 5 departamentos' : 'Dpto. 302 · Los Olivos'}
          end={money(water ? 24000 : 131000)}
        />
        <Button
          ref={trigger}
          icon={water ? 'water' : 'upload'}
          onClick={() => {
            finish(false)
            setOpen(true)
          }}
        >
          {title}
        </Button>
      </div>
      <Overlay
        open={open}
        onDismiss={() => setOpen(false)}
        title={title}
        description={water ? 'Los Olivos · Julio 2026' : 'Dpto. 302 · Julio 2026'}
        initialFocus={input}
        returnFocus={trigger}
        footer={
          finished ? (
            <Button onClick={() => setOpen(false)}>Cerrar ejemplo</Button>
          ) : (
            <Button type="submit" form={inputId}>
              Revisar ejemplo
            </Button>
          )
        }
      >
        {finished ? (
          <ResultState
            title="Revisión completa"
            body="Los valores son de prueba. No se enviaron datos."
            variant="success"
            focusOnMount
          />
        ) : (
          <form
            className="grid gap-4"
            noValidate
            id={inputId}
            onSubmit={(e) => {
              e.preventDefault()
              if (!valid || (water && !even)) {
                setError(!valid ? 'Escribe un importe mayor a cero.' : message)
                input.current?.focus()
                return
              }
              finish(true)
            }}
          >
            <FormField
              label={water ? 'Total del recibo (S/)' : 'Monto pagado (S/)'}
              required
              error={error}
            >
              {(props) => (
                <Input
                  {...props}
                  ref={input}
                  inputMode="decimal"
                  value={total}
                  onChange={(e) => {
                    setTotal(e.currentTarget.value.replace(',', '.'))
                    setError('')
                  }}
                  icon="payments"
                />
              )}
            </FormField>
            {water ? (
              <>
                <ListRow leading="property" title="Departamentos" end="5 seleccionados" />
                <Alert>
                  {even && cents !== null ? money(cents / 5) + ' por departamento' : message}
                </Alert>
              </>
            ) : (
              <>
                <ListRow title="Método de pago" leading="creditCard" end="Transferencia" />
                <Alert>Ejemplo de importe y revisión. Aquí no se suben archivos.</Alert>
              </>
            )}
          </form>
        )}
      </Overlay>
    </Surface>
  )
}
