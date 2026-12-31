import { usePrivate } from '../../../entities/session/flow'
import { Button, Image, ListRow } from '../../../shared/ui'
import type { PublicationSource } from '../../../entities/listing/demo'

export function AdminPublicationContext({
  source,
  onNew,
}: {
  source: PublicationSource | null
  onNew: () => void
}) {
  const { go } = usePrivate()
  return (
    <aside className="p-context p-card p-flow">
      {source ? (
        <p>Sin foto autorizada para este espacio de ejemplo.</p>
      ) : (
        <Image src="/casa-grau/sala.webp" alt="Sala de Casa Grau" ratio="16 / 9" />
      )}
      <strong>
        {source
          ? `${source.name} · ${source.kind} ${source.number}`
          : 'Casa Grau · Departamento 301'}
      </strong>
      <nav aria-label="Publicaciones de ejemplo">
        <ListRow leading="publications" title="Publicaciones" onOpen={() => go('A1001')} />
        <ListRow leading="images" title="Fotografías" onOpen={() => go('A1005')} />
        <ListRow leading="qr" title="Compartir catálogo" onOpen={() => go('A1011')} />
      </nav>
      <Button
        variant="soft"
        full
        icon="plus"
        onClick={() => {
          onNew()
          go('A1003')
        }}
      >
        Nuevo anuncio
      </Button>
    </aside>
  )
}
