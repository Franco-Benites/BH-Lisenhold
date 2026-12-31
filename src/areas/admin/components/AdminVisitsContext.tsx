import { usePrivate } from '../../../entities/session/flow'
import { Image, ListRow } from '../../../shared/ui'

export function AdminVisitsContext() {
  const { go } = usePrivate()
  return (
    <aside className="p-card p-context p-flow">
      <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau de ejemplo" ratio="16 / 9" />
      <h2>Visitas de ejemplo</h2>
      <ListRow leading="calendar" title="Agenda" onOpen={() => go('A1101')} />
      <ListRow leading="calendarClock" title="Solicitudes" onOpen={() => go('A1112')} />
      <ListRow leading="calendarCheck" title="Confirmadas de ejemplo" onOpen={() => go('A1103')} />
      <ListRow leading="calendarClock" title="Horarios de ejemplo" onOpen={() => go('A1105')} />
      <ListRow leading="history" title="Historial de ejemplo" onOpen={() => go('A1109')} />
      <ListRow leading="calendarPlus" title="Nueva visita de ejemplo" onOpen={() => go('A1106')} />
    </aside>
  )
}
