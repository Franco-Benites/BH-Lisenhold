'use client'
import { useEffect, useRef, useState } from 'react'
import * as Dropdown from '@radix-ui/react-dropdown-menu'
import {
  IconButton,
  Icon,
  Overlay,
  ThemeScope,
  Button,
  Surface,
  type IconName,
} from '../../shared/ui'
import type { Theme } from '../../shared/tokens/semantic'
import { catalog, groups, photos, type Item } from './catalog'
import { defaults, Listing, RegisterSample, TaskSample } from './Examples'
import { Library } from './Library'

function clean(text: string) {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
}
function Menu({ active, go }: { active: string; go: (k: string) => void }) {
  const [query, setQuery] = useState('')
  const ref = useRef<HTMLInputElement>(null)
  useEffect(() => {
    const jump = (e: KeyboardEvent) => {
      if (
        e.key === '/' &&
        ref.current?.offsetWidth &&
        !(e.target instanceof HTMLInputElement) &&
        !document.querySelector('[role=dialog]')
      ) {
        e.preventDefault()
        ref.current.focus()
      }
    }
    window.addEventListener('keydown', jump)
    return () => window.removeEventListener('keydown', jump)
  }, [])
  const filtered = groups.map(([name, items]) => ({
    name,
    items: items.filter((i) => clean(i.join(' ')).includes(clean(query.trim()))),
  }))
  return (
    <nav aria-label="Biblioteca de diseño">
      <div className="quick">
        <Icon name="search" size={16} />
        <input
          ref={ref}
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Buscar en la biblioteca"
          placeholder="Buscar..."
        />
        <kbd>/</kbd>
      </div>
      {filtered.every((g) => !g.items.length) && (
        <p role="status" className="mt-4">
          Sin resultados
        </p>
      )}
      {filtered.map(
        ({ name, items }) =>
          !!items.length && (
            <section key={name}>
              <h2>
                {name}
                {name === 'Componentes' && <span>{items.length}</span>}
              </h2>
              {items.map(([id, label, icon]) => (
                <button
                  type="button"
                  key={id}
                  aria-current={id === active ? 'page' : undefined}
                  onClick={() => go(id)}
                >
                  <Icon name={icon} />
                  {label}
                </button>
              ))}
            </section>
          ),
      )}
    </nav>
  )
}
function Switch({
  value,
  onChange,
  label,
}: {
  value: boolean
  onChange: () => void
  label: string
}) {
  return (
    <button type="button" role="switch" aria-checked={value} onClick={onChange} className="toggle">
      {label}
      <span />
    </button>
  )
}
const modes = [
  ['auto', 'monitor', 'Escritorio'],
  ['phone', 'smartphone', 'Móvil'],
] as const
const labels: Record<string, string> = {
  A305: 'Valida el nombre y la dirección. Borra uno de los valores para ver el error.',
  I404: 'Edita el importe y cambia el ancho sin cerrar el diálogo.',
  A803: 'Prueba un importe divisible entre cinco y otro con un céntimo de diferencia.',
}
export function Studio() {
  const [active, setActive] = useState('V401')
  const [panel, show] = useState<'library' | 'options' | null>(null)
  const [theme, setTheme] = useState<Theme>('light')
  const [sample, skin] = useState<Theme>('dark')
  const [options, update] = useState(defaults)
  const [mode, resize] = useState('auto')
  const [expanded, expand] = useState(false)
  const [version, bump] = useState(0)
  const title = useRef<HTMLHeadingElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const full = useRef<HTMLButtonElement>(null)
  const [id, name, icon, detail] = catalog.find((row) => row[0] === active) as Item
  const section = groups.find((g) => g[1].some((r) => r[0] === id))![0]
  const go = (next: string) => {
    setActive(next)
    show(null)
    expand(false)
    skin(next === 'V401' ? 'dark' : theme)
    update(defaults)
    bump((v) => v + 1)
    requestAnimationFrame(() => {
      title.current?.focus({ preventScroll: true })
      stage.current?.scrollTo(0, 0)
      window.scrollTo(0, 0)
    })
  }
  useEffect(() => {
    const hash = window.location.hash.slice(1)
    if (catalog.some((i) => i[0] === hash)) {
      setActive(hash)
      skin(hash === 'V401' ? 'dark' : 'light')
    }
    try {
      const prefer = localStorage.getItem('bh-studio')
      if (prefer === 'light' || prefer === 'dark') setTheme(prefer)
    } catch {
      /* El almacenamiento es opcional. */
    }
  }, [])
  useEffect(() => {
    if (!expanded) return
    const close = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('[role=dialog],[role=menu]')) {
        expand(false)
        full.current?.focus()
      }
    }
    window.addEventListener('keydown', close)
    return () => window.removeEventListener('keydown', close)
  }, [expanded])
  const changePhoto = (photo: number) => update((prev) => ({ ...prev, photo }))
  const settings = (
    <div className="settings">
      <div className="settings-title">
        <Icon name="slidersHorizontal" size={20} />
        <h2>Propiedades</h2>
      </div>
      <h3>Tema del ejemplo</h3>
      <div className="modegroup">
        {(['light', 'dark'] as const).map((t) => (
          <button key={t} type="button" aria-pressed={sample === t} onClick={() => skin(t)}>
            <Icon name={t} size={16} />
            {t === 'light' ? 'Claro' : 'Oscuro'}
          </button>
        ))}
      </div>
      {id === 'V401' ? (
        <>
          <h3>Ambiente</h3>
          <Dropdown.Root>
            <Dropdown.Trigger className="dropdown-trigger">
              <Icon name="image" />
              {photos[options.photo][1]}
              <Icon name="chevronDown" size={16} />
            </Dropdown.Trigger>
            <Dropdown.Portal>
              <Dropdown.Content data-theme={theme} className="studio-dropdown" sideOffset={4}>
                {photos.map(([file, label], index) => (
                  <Dropdown.Item key={file} onSelect={() => changePhoto(index)}>
                    {label}
                    {options.photo === index && <Icon name="check" size={16} />}
                  </Dropdown.Item>
                ))}
              </Dropdown.Content>
            </Dropdown.Portal>
          </Dropdown.Root>
          <div className="toggles">
            {(
              [
                ['available', 'Disponible'],
                ['details', 'Características'],
                ['price', 'Mostrar precio'],
              ] as const
            ).map(([key, label]) => (
              <Switch
                key={key}
                label={label}
                value={options[key]}
                onChange={() => update((prev) => ({ ...prev, [key]: !prev[key] }))}
              />
            ))}
          </div>
        </>
      ) : (
        <p>{labels[id] ?? detail}</p>
      )}
      <button
        type="button"
        className="reset"
        onClick={() => {
          skin(id === 'V401' ? 'dark' : theme)
          resize('auto')
          update(defaults)
          bump((v) => v + 1)
        }}
      >
        <Icon name="reset" size={16} />
        Restablecer
      </button>
    </div>
  )
  const storyUrl = process.env.NEXT_PUBLIC_STORYBOOK_URL ?? 'http://127.0.0.1:6006/'
  const toggleTheme = () => {
    const t = theme === 'light' ? 'dark' : 'light'
    setTheme(t)
    try {
      localStorage.setItem('bh-studio', t)
    } catch {
      /* Solo para esta visita. */
    }
  }
  const themeButton = (
    <IconButton
      icon={theme === 'light' ? 'dark' : 'light'}
      label={theme === 'light' ? 'Usar interfaz oscura' : 'Usar interfaz clara'}
      onClick={toggleTheme}
    />
  )
  return (
    <ThemeScope theme={theme} className="studio">
      <a href="#preview" className="skip">
        Ir al ejemplo
      </a>
      <header className="mast" hidden={expanded}>
        <div className="brand">
          <svg width="40" height="26" viewBox="0 0 50 28" aria-hidden="true">
            <path
              d="M3 21 18 6 33 21 M26 14 36 4 48 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="4.7"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          BH-Lisenhold
        </div>
        <span className="brand-sub">Sistema de diseño</span>
        <div className="tools">
          {themeButton}
          {storyUrl && (
            <a href={storyUrl} className="book" target="_blank" rel="noreferrer">
              <Icon name="storybook" size={16} />
              Storybook
              <Icon name="arrowUpRight" size={16} />
            </a>
          )}
        </div>
      </header>
      <div className={'studio-body' + (expanded ? ' expanded' : '')}>
        <aside className="sidebar">
          <Menu active={id} go={go} />
        </aside>
        <main id="preview" className="preview" tabIndex={-1} ref={stage}>
          <div className="heading">
            <div>
              <div className="crumb">
                {section}
                <Icon name="chevronRight" size={16} />
                {section === 'Ejemplos' ? detail : id}
              </div>
              <h1 ref={title} tabIndex={-1}>
                {name}
              </h1>
            </div>
            <div className="tools">
              <div className="devices">
                {modes.map(([key, glyph, label]) => (
                  <IconButton
                    key={key}
                    label={label}
                    icon={glyph}
                    pressed={mode === key}
                    onClick={() => resize(key)}
                  />
                ))}
              </div>
              <IconButton
                ref={full}
                label={expanded ? 'Salir de pantalla completa' : 'Ampliar vista previa'}
                icon={expanded ? 'shrink' : 'expand'}
                onClick={() => expand(!expanded)}
              />
            </div>
          </div>
          <div className="canvas" data-mobile={mode === 'phone'}>
            <ThemeScope theme={sample} className="sample">
              <div key={active + version} className="showcase">
                {id === 'V401' ? (
                  <Listing options={options} changePhoto={changePhoto} />
                ) : id === 'A305' ? (
                  <RegisterSample />
                ) : id === 'I404' || id === 'A803' ? (
                  <TaskSample water={id === 'A803'} />
                ) : (
                  <Surface className="library-sample" padding={24} elevation={1}>
                    <Library id={id} />
                  </Surface>
                )}
              </div>
            </ThemeScope>
          </div>
          <div className="caption">
            <span>
              <Icon name={icon} size={16} />
              {id} · {detail}
            </span>
            <span>Vista interactiva</span>
          </div>
        </main>
        <aside className="inspector">{settings}</aside>
      </div>
      {!expanded && (
        <nav className="mobile-nav" aria-label="Herramientas">
          <button type="button" className="library-btn" onClick={() => show('library')}>
            <Icon name="layoutGrid" />
            Biblioteca
          </button>
          <button type="button" onClick={() => show('options')}>
            <Icon name="slidersHorizontal" />
            Propiedades
          </button>
        </nav>
      )}
      <Overlay
        title={panel === 'library' ? 'Biblioteca' : 'Ajustes del ejemplo'}
        open={!!panel}
        onDismiss={() => show(null)}
      >
        {panel === 'library' ? <Menu active={id} go={go} /> : settings}
      </Overlay>
    </ThemeScope>
  )
}
