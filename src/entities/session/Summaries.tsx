import { Avatar, IconButton, ListRow, type IconName } from '../../shared/ui'
import { assets, type Profile, type Device, type Lease } from './model'
export function PropertySummary({
  title,
  detail,
  image = 'casa',
}: {
  title: string
  detail: string
  image?: string
}) {
  return (
    <div
      className="property-summary"
      style={{ backgroundImage: 'var(--media-scrim),url(' + assets(image) + ')' }}
    >
      <strong>{title}</strong>
      <span>{detail}</span>
    </div>
  )
}
export function ContactSummary({
  profile,
  detail,
  action,
  icon = 'pencil',
  label = 'Editar perfil',
}: {
  profile: Profile
  detail: string
  action?: () => void
  icon?: IconName
  label?: string
}) {
  return (
    <div className="contact-summary">
      <Avatar name={profile.name} src={profile.photo} size={68} />
      <span>
        <strong>{profile.name}</strong>
        <small>{detail}</small>
      </span>
      {action && <IconButton label={label} variant="disc" icon={icon} onClick={action} />}
    </div>
  )
}
export function UnitIdentity({
  profile,
  lease,
  edit,
}: {
  profile: Profile
  lease: Lease
  edit?: () => void
}) {
  return (
    <ContactSummary profile={profile} detail={lease.building + ' · ' + lease.unit} action={edit} />
  )
}
export function SessionDevice({ device, onOpen }: { device: Device; onOpen?: () => void }) {
  return (
    <ListRow
      leading={device.desktop ? 'monitor' : 'smartphone'}
      title={device.name}
      detail={device.detail}
      onOpen={device.current ? undefined : onOpen}
    />
  )
}
export function ContractSummary({ lease }: { lease: Lease }) {
  return (
    <div className="contract-summary">
      <h3>Tu estancia termina el {lease.end}</h3>
      <p>Antes de esa fecha, guarda los documentos que necesites conservar.</p>
    </div>
  )
}
