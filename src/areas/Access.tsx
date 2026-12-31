import { type ReactNode } from 'react'
import { IconButton, Icon, Button, Feedback, Notice } from '../shared/ui'
import { assets } from '../entities/session/model'
import { titles, useFlow } from '../entities/session/flow'
import { SignIn, Challenge, Activation } from '../features/access/sign-in/SignIn'
import { RecoverAccess } from '../features/access/recover-access/RecoverAccess'
import { SessionExpiry } from '../features/access/session-expiry/SessionExpiry'
import { StayEnded } from '../features/stay/stay-ended/StayEnded'
import { Brand } from './Brand'
export function Access({ change, children }: { change: () => void; children?: ReactNode }) {
  const { admin, login, view: current, back, demo, go, api } = useFlow()
  const view = children ? 'A108' : current
  const focus = ['I205', 'I905', 'I906', 'A105', 'I107', 'A107', 'A108'].includes(view)
  const first = login === view
  const title = children ? 'Sin conexión' : titles[view]
  const image = view === 'A107' || view === 'I905' ? 'verde' : 'casa'
  return (
    <main className={'p-access' + (focus ? ' focus' : '')} data-view={view}>
      <section
        className="p-wall"
        style={
          {
            backgroundImage:
              'linear-gradient(180deg,#03152e49,#0213291f 62%,#02152fb8),url(' +
              assets('casa') +
              ')',
            '--photo': 'url(' + assets(image) + ')',
          } as React.CSSProperties
        }
      >
        <div className="p-wall-head">
          <Brand />
          {!children && (
            <button type="button" className="p-trial" onClick={demo}>
              Demo <Icon name="chevronDown" size={16} />
            </button>
          )}
        </div>
        <div className="p-caption">
          <strong>Portal del {admin ? 'administrador' : 'inquilino'}</strong>
          <span>BH-Lisenhold · Lima, Perú</span>
        </div>
        {first && (
          <button className="p-role" onClick={change}>
            {admin ? 'Soy inquilino' : 'Soy administrador'} <Icon name="arrowRight" size={16} />
          </button>
        )}
      </section>
      <div className="p-access-body">
        {!first && !children && !['I905', 'I906', 'A107'].includes(view) && (
          <IconButton
            icon="chevronLeft"
            variant="disc"
            className="p-back"
            label="Volver"
            onClick={back}
          />
        )}
        <section className="p-flow p-auth">
          <h1 tabIndex={-1} data-heading>
            {title}
          </h1>
          {children ??
            (view === 'A101' || view === 'I101' || view === 'A103' || view === 'I103' ? (
              <SignIn />
            ) : view === 'I102' ? (
              <Activation />
            ) : view === 'A102' || view === 'I105' ? (
              <Challenge />
            ) : view === 'I205' ? (
              <>
                <Feedback
                  tone="warning"
                  icon="wifiOff"
                  title="Sin conexión · ejemplo"
                  headingLevel={2}
                >
                  Esta es una simulación de la pantalla sin conexión.
                </Feedback>
                <Notice tone="warning">No se envió ningún archivo.</Notice>
                <Button full onClick={() => go(api.signed ? 'I201' : 'I101')}>
                  Volver a intentar
                </Button>
              </>
            ) : view === 'I905' ? (
              <StayEnded />
            ) : view === 'I906' || view === 'A107' ? (
              <SessionExpiry />
            ) : (
              <RecoverAccess key={view} />
            ))}
        </section>
      </div>
    </main>
  )
}
