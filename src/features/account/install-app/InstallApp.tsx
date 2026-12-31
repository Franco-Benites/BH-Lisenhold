import { Metric, Notice, Timeline, Button } from '../../../shared/ui'
import { Actions, useFlow } from '../../../entities/session/flow'
export type InstallPrompt = Event & { prompt: () => Promise<{ outcome: string }> }
export function InstallApp({ prompt, clear }: { prompt?: InstallPrompt; clear: () => void }) {
  const { go, message } = useFlow()
  return (
    <>
      <Metric
        icon="smartphone"
        title="Acceso directo"
        detail="Según las opciones de tu navegador"
      />
      <h3>Desde el celular</h3>
      <Timeline
        steps={[
          ['Abre el menú del navegador', 'En iPhone, toca Compartir.'],
          ['Elige Agregar a inicio', 'Confirma el nombre de la aplicación.'],
        ]}
      />
      <h3>Desde la computadora</h3>
      <p>Usa la opción Instalar del navegador si está disponible.</p>
      {prompt && (
        <Button
          icon="download"
          variant="soft"
          onClick={async () => {
            try {
              const result = await prompt.prompt()
              message(
                result.outcome === 'accepted'
                  ? 'Se aceptó la instalación.'
                  : 'Instalación cancelada.',
              )
            } catch {
              message('Usa el menú del navegador.')
            } finally {
              clear()
            }
          }}
        >
          Instalar ahora
        </Button>
      )}
      <Notice tone="info" icon="wifi">
        Para actualizar saldos o registrar cambios necesitas conexión.
      </Notice>
      <Actions primary="Entendido" icon="check" accept={() => go('A1301')} />
    </>
  )
}
