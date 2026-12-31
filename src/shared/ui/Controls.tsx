'use client'
import { useState, type ComponentProps, type ReactNode } from 'react'
import * as Menu from '@radix-ui/react-dropdown-menu'
import { Icon, type IconName } from '../icons/Icon'
import { IconButton } from './IconButton'
import { FormField } from './FormField'
import { Input } from './Input'
import { useTheme } from './ThemeScope'

export function Avatar({ name, src, size = 56 }: { name: string; src?: string; size?: number }) {
  return (
    <span className="pc-avatar" style={{ width: size, height: size }} aria-hidden>
      {src ? (
        <img src={src} alt="" />
      ) : (
        name
          .split(' ')
          .map((s) => s[0])
          .slice(0, 2)
          .join('')
      )}
    </span>
  )
}
export function KeyValue({ label, value }: { label: string; value: ReactNode }) {
  return (
    <dl className="pc-between">
      <dt>{label}</dt>
      <dd>{value}</dd>
    </dl>
  )
}
export function Divider() {
  return <hr className="pc-line" />
}
export function Switch({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (value: boolean) => void
}) {
  return (
    <button
      type="button"
      role="switch"
      className="pc-between pc-switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
    >
      {label}
      <span />
    </button>
  )
}
export function SegmentedControl({
  label,
  items,
  value,
  onChange,
  variant = 'segments',
}: {
  label: string
  items: string[]
  value: number
  onChange: (index: number) => void
  variant?: 'segments' | 'chips'
}) {
  return (
    <div className="pc-segments" data-variant={variant} role="group" aria-label={label}>
      {items.map((text, i) => (
        <button type="button" key={text} onClick={() => onChange(i)} aria-pressed={value === i}>
          {text}
        </button>
      ))}
    </div>
  )
}
export function ChoiceRow({
  label,
  icon,
  name,
  checked,
  onChange,
}: {
  label: string
  icon: IconName
  name: string
  checked: boolean
  onChange: () => void
}) {
  return (
    <label className="pc-choice">
      <Icon name={icon} />
      <span>{label}</span>
      <input type="radio" name={name} checked={checked} onChange={onChange} />
    </label>
  )
}
type Bound = { label: string; error?: string; value: string; update: (value: string) => void }
export function Select({
  label,
  error,
  value,
  update,
  items,
  icon,
}: { items: string[]; icon: IconName } & Bound) {
  return (
    <FormField label={label} error={error}>
      {(bind) => (
        <div className="bh-input pc-select">
          <Icon name={icon} />
          <select {...bind} value={value} onChange={(e) => update(e.target.value)}>
            {items.map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
          <Icon name="chevronDown" />
        </div>
      )}
    </FormField>
  )
}
export function TextArea({
  label,
  error,
  value,
  update,
  placeholder,
}: Bound & { placeholder?: string }) {
  return (
    <FormField label={label} error={error}>
      {(bind) => (
        <textarea
          {...bind}
          rows={3}
          className="bh-input pc-area"
          maxLength={1500}
          placeholder={placeholder}
          value={value}
          onChange={(e) => update(e.target.value)}
        />
      )}
    </FormField>
  )
}
export function SearchField({
  label,
  value,
  update,
  placeholder = 'Accesos, cobros, servicios…',
}: Bound & { placeholder?: string }) {
  return (
    <FormField label={label}>
      {(bind) => (
        <div className="pc-field">
          <Input
            {...bind}
            type="search"
            placeholder={placeholder}
            icon="search"
            value={value}
            onChange={(e) => update(e.target.value)}
          />
          {value && <IconButton icon="close" label="Borrar búsqueda" onClick={() => update('')} />}
        </div>
      )}
    </FormField>
  )
}
export function CodeInput({
  label = 'Código de seis dígitos',
  value,
  update,
  error,
}: Omit<Bound, 'label'> & { label?: string }) {
  return (
    <FormField label={label} error={error}>
      {(bind) => (
        <div className="pc-code">
          <input
            {...bind}
            value={value}
            inputMode="numeric"
            autoComplete="one-time-code"
            onChange={(e) => update(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          {Array.from({ length: 6 }, (_, i) => (
            <span aria-hidden key={i} data-next={Math.min(value.length, 5) === i}>
              {value[i] || ''}
            </span>
          ))}
        </div>
      )}
    </FormField>
  )
}
export function ActionMenu({
  label,
  items,
}: {
  label: string
  items: { title: string; icon: IconName; run: () => void }[]
}) {
  const theme = useTheme()
  return (
    <Menu.Root>
      <Menu.Trigger asChild>
        <button type="button" className="pc-trigger" aria-label={label}>
          <Icon name="ellipsis" />
        </button>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Content data-theme={theme} className="pc-pop" sideOffset={5}>
          {items.map((item) => (
            <Menu.Item className="pc-item" key={item.title} onSelect={item.run}>
              <Icon name={item.icon} />
              {item.title}
            </Menu.Item>
          ))}
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  )
}
export function FileRow({
  name,
  detail,
  onOpen,
  remove = false,
  icon = 'image',
}: {
  name: string
  detail: string
  onOpen: () => void
  remove?: boolean
  icon?: IconName
}) {
  return (
    <button
      className="pc-metric pc-file"
      type="button"
      onClick={onOpen}
      aria-label={(remove ? 'Quitar ' : 'Cambiar ') + name}
    >
      <Icon name={icon} tone="danger" />
      <span>
        <strong>{name}</strong>
        <small>{detail}</small>
      </span>
      <Icon name={remove ? 'close' : 'pencil'} />
    </button>
  )
}
export function Metric({
  icon,
  title,
  detail,
}: {
  icon: IconName
  title: string
  detail?: string
}) {
  return (
    <div className="pc-metric">
      <Icon name={icon} tone="link" />
      <span>
        <strong>{title}</strong>
        {detail && <small>{detail}</small>}
      </span>
    </div>
  )
}
export function Timeline({ steps }: { steps: [string, string][] }) {
  return (
    <ol className="pc-track">
      {steps.map(([title, note]) => (
        <li key={title}>
          <Icon name="check" tone="success" />
          <span>
            <strong>{title}</strong>
            <small>{note}</small>
          </span>
        </li>
      ))}
    </ol>
  )
}
export function Field({
  label,
  value,
  update,
  error,
  icon,
  hint,
  ...props
}: Bound & { hint?: string } & Omit<ComponentProps<typeof Input>, 'value' | 'onChange'>) {
  const [visible, set] = useState(false)
  const secret = props.type === 'password'
  return (
    <FormField label={label} error={error} hint={hint}>
      {(bind) => (
        <div className="pc-field">
          <Input
            {...bind}
            {...props}
            icon={icon}
            value={value}
            type={secret && visible ? 'text' : props.type}
            onChange={(e) => update(e.target.value)}
          />
          {secret && (
            <IconButton
              icon={visible ? 'eyeOff' : 'eye'}
              label={(visible ? 'Ocultar ' : 'Mostrar ') + label.toLowerCase()}
              pressed={visible}
              onClick={() => set(!visible)}
            />
          )}
        </div>
      )}
    </FormField>
  )
}
export function Notice({
  tone = 'plain',
  icon = 'info',
  children,
}: {
  tone?: 'plain' | 'info' | 'danger' | 'warning' | 'success'
  icon?: IconName
  children: ReactNode
}) {
  return (
    <div className="pc-note" data-tone={tone} role={tone === 'danger' ? 'alert' : 'status'}>
      <Icon name={icon} />
      <span>{children}</span>
    </div>
  )
}
export function Feedback({
  icon,
  title,
  children,
  tone = 'success',
  headingLevel = 3,
}: {
  icon: IconName
  title: string
  children: ReactNode
  tone?: 'success' | 'info' | 'plain' | 'warning'
  headingLevel?: 2 | 3
}) {
  const Heading = headingLevel === 2 ? 'h2' : 'h3'
  return (
    <div className="pc-feedback" role="status">
      <span data-tone={tone}>
        <Icon name={icon} size={32} />
      </span>
      <Heading>{title}</Heading>
      <p>{children}</p>
    </div>
  )
}
