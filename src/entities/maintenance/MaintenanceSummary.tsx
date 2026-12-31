import { ListRow } from '../../shared/ui'

export function MaintenanceSummary({
  title,
  detail,
  onOpen,
}: {
  title: string
  detail: string
  onOpen?: () => void
}) {
  return <ListRow leading="maintenance" title={title} detail={detail} onOpen={onOpen} />
}
