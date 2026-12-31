'use client'
import { useState } from 'react'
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
  NavigationBar,
  Overlay,
  PageHeader,
  ResultState,
  Surface,
  Text,
  useTheme,
} from '../../shared/ui'
import { registry, type IconName } from '../../shared/icons/registry'
import { themes } from '../../shared/tokens/semantic'
import { navigation, photoSource } from './catalog'
export function OverlaySample() {
  const [open, toggle] = useState(false)
  const [draft, write] = useState('Casa Prado')
  return (
    <>
      <Button icon="property" onClick={() => toggle(true)}>
        Abrir formulario
      </Button>
      <Overlay
        title="Nombre del inmueble"
        open={open}
        onDismiss={() => toggle(false)}
        description="Cambia el ancho de la ventana para probar el formulario."
        footer={<Button onClick={() => toggle(false)}>Listo</Button>}
      >
        <FormField label="Nombre">
          {(props) => (
            <Input
              {...props}
              icon="property"
              value={draft}
              onChange={(e) => write(e.target.value)}
            />
          )}
        </FormField>
      </Overlay>
    </>
  )
}
export function Library({ id }: { id: string }) {
  const [chosen, choose] = useState(false)
  const [text, write] = useState('')
  const [current, setCurrent] = useState('home')
  const theme = useTheme()
  const states = ['info', 'warning', 'danger', 'success'] as const
  const feedback = chosen ? <Alert tone="success">Acción de prueba completada.</Alert> : null
  const run = () => choose(!chosen)
  switch (id) {
    case 'U01':
    case 'icon':
      return (
        <div className="glyph-grid">
          {(Object.keys(registry) as IconName[]).map((name) => (
            <div key={name}>
              <Icon name={name} size={24} />
              <span>{name}</span>
            </div>
          ))}
        </div>
      )
    case 'color':
      return (
        <div className="swatches">
          {Object.entries(themes[theme])
            .filter((row) => row[1].startsWith('#'))
            .map(([name, color]) => (
              <div key={name}>
                <i style={{ background: color }} />
                <strong>{name}</strong>
                <span>{color}</span>
              </div>
            ))}
        </div>
      )
    case 'U02':
    case 'type':
      return (
        <div className="grid gap-4">
          {(['amount', 'display', 'title', 'section', 'body', 'label', 'caption'] as const).map(
            (v, i) => (
              <Text key={v} variant={v}>
                {
                  [
                    'S/ 1,800',
                    'Casa Grau',
                    'Mi alquiler',
                    'Próximo pago',
                    '2 dormitorios y 1 baño',
                    'Barranco, Lima',
                    'Actualizado hoy',
                  ][i]
                }
              </Text>
            ),
          )}
        </div>
      )
    case 'U03':
      return (
        <div className="grid gap-3">
          {(['primary', 'soft', 'neutral', 'link', 'destructive'] as const).map((v, i) => (
            <Button key={v} variant={v} onClick={run} icon={i === 0 ? 'plus' : undefined}>
              {
                [
                  'Registrar inmueble',
                  'Ver detalle',
                  'Cancelar',
                  'Volver a la lista',
                  'Archivar inmueble',
                ][i]
              }
            </Button>
          ))}
          <Button busy>Guardando</Button>
          {feedback}
        </div>
      )
    case 'U04':
      return (
        <div className="flex gap-3 flex-wrap">
          {(['plain', 'disc', 'photo'] as const).map((v) => (
            <IconButton
              key={v}
              icon="favorite"
              variant={v}
              pressed={chosen}
              label={'Guardar · ' + v}
              onClick={run}
            />
          ))}
        </div>
      )
    case 'U05':
      return (
        <div className="grid gap-4">
          {(['card', 'panel', 'glass'] as const).map((tone, i) => (
            <Surface key={tone} tone={tone} padding={24} elevation={1}>
              {['Tarjeta', 'Panel interior', 'Translúcido'][i]}
            </Surface>
          ))}
        </div>
      )
    case 'U06':
      return (
        <div className="flex flex-wrap gap-3">
          {states.map((tone, i) => (
            <Badge key={tone} tone={tone} size="md">
              {['En revisión', 'Pendiente', 'Vencido', 'Confirmado'][i]}
            </Badge>
          ))}
        </div>
      )
    case 'U08':
      return <Image src={photoSource('balcon')} alt="Balcón de Casa Grau con vista al mar" />
    case 'U09':
      return (
        <>
          <ListRow
            title="Casa Grau"
            leading="property"
            detail="Barranco"
            selected={chosen}
            onOpen={run}
          />
          <ListRow title="Alquiler de julio" end="S/ 1,800" leading="payments" />
        </>
      )
    case 'U12':
      return (
        <div className="grid gap-3">
          {states.map((tone, i) => (
            <Alert key={tone} tone={tone}>
              {
                [
                  'Tu pago está en revisión.',
                  'Falta una lectura de agua.',
                  'No se pudo enviar el archivo.',
                  'Tu pago se registró.',
                ][i]
              }
            </Alert>
          ))}
        </div>
      )
    case 'U13':
      return (
        <ResultState
          variant={chosen ? 'success' : 'empty'}
          title={chosen ? 'Listo' : 'Sin inmuebles'}
          action={<Button onClick={run}>{chosen ? 'Reiniciar' : 'Probar acción'}</Button>}
        />
      )
    case 'U14':
      return <OverlaySample />
    case 'U15':
    case 'U16':
      return (
        <div className="grid gap-4">
          <FormField
            label="Nombre del inmueble"
            required
            hint="Usa al menos tres caracteres."
            error={
              text.length > 0 && text.trim().length < 3 ? 'El nombre es muy corto.' : undefined
            }
          >
            {(props) => (
              <Input
                {...props}
                placeholder="Casa Grau"
                icon="property"
                value={text}
                onChange={(e) => write(e.target.value)}
              />
            )}
          </FormField>
          <FormField label="Distrito">
            {(props) => <Input {...props} readOnly icon="location" value="Barranco" />}
          </FormField>
        </div>
      )
    case 'U44':
      return <NavigationBar items={navigation} current={current} onOpen={setCurrent} />
    case 'U45':
      return (
        <>
          <PageHeader
            title={chosen ? 'Inmuebles' : 'Casa Grau'}
            level={2}
            onBack={chosen ? undefined : run}
            actions={
              <IconButton
                label={chosen ? 'Abrir ficha' : 'Ver todos'}
                onClick={run}
                icon="property"
              />
            }
          />
        </>
      )
    default:
      return null
  }
}
