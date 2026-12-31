import { useState } from 'react'
import { Metric, Timeline, Notice, ListRow, SearchField, type IconName } from '../../../shared/ui'
import { Actions, useFlow } from '../../../entities/session/flow'
const questions: [string, IconName, string, string][] = [
  ['¿Cómo renuevo una clave?', 'security', 'accesos inquilinos contraseña', 'P3'],
  ['¿Cómo reparto el agua?', 'water', 'servicios consumo', 'P5'],
  ['¿Cómo corrijo un cobro?', 'receipt', 'pagos cobros', 'P4'],
  ['¿Cómo comparto el catálogo?', 'publications', 'visitas anuncios qr', 'P7'],
]
const clean = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
export function HelpCenter({ onAdjustPayment }: { onAdjustPayment: () => void }) {
  const { go, view, future } = useFlow()
  const [q, set] = useState('')
  const rows = questions.filter(([name, , tags]) =>
    clean(name + ' ' + tags).includes(clean(q.trim())),
  )
  if (view === 'A1311')
    return (
      <>
        <Metric icon="lease" title="Acceso de inquilinos" detail="El usuario se conserva." />
        <Timeline
          steps={[
            ['Abre Inquilinos', 'Toca Ver accesos por espacio.'],
            ['Selecciona el departamento', 'Verifica el nombre de la persona.'],
            ['Toca Renovar acceso', 'Elige enlace o clave temporal.'],
          ]}
        />
        <Notice icon="shieldCheck" tone="info">
          Si cambió el inquilino, finaliza primero la estancia anterior y registra un nuevo
          alquiler.
        </Notice>
        <Actions
          primary="Ir a accesos"
          icon="security"
          accept={() => go('A606')}
          secondary="Ver alquileres"
          cancel={() => go('A501')}
        />
      </>
    )
  return (
    <>
      <SearchField value={q} label="Buscar ayuda" update={set} />
      <h3>Preguntas frecuentes</h3>
      <div>
        {rows.map(([text, icon, , phase]) => (
          <ListRow
            key={text}
            leading={icon}
            title={text}
            onOpen={() =>
              icon === 'security'
                ? go('A1311')
                : icon === 'water'
                  ? go('A803')
                  : icon === 'receipt'
                    ? onAdjustPayment()
                    : icon === 'publications'
                      ? go('A1011')
                      : future(text, phase)
            }
          />
        ))}
        {!rows.length && <p role="status">No hay coincidencias. Prueba con otra palabra.</p>}
      </div>
      <Notice icon="shieldCheck">
        Evita enviar contraseñas, comprobantes o datos de los inquilinos al pedir ayuda.
      </Notice>
      <Actions primary="Contactar a soporte" icon="contact" accept={() => go('A1312')} />
    </>
  )
}
