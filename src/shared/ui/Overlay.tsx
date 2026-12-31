'use client'
import * as Dialog from '@radix-ui/react-dialog'
import {
  createContext,
  useContext,
  useLayoutEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react'
import { IconButton } from './IconButton'
import { ReducedMotionContext } from './MotionPreference'
import { VisualPreferenceContext, visualPreferenceClasses } from './VisualPreference'
import { useTheme } from './ThemeScope'
export const OverlaySuspended = createContext(false)
export type OverlayProps = {
  title: string
  description?: string
  open: boolean
  onDismiss: () => void
  children: ReactNode
  footer?: ReactNode
  busy?: boolean
  initialFocus?: RefObject<HTMLElement | null>
  returnFocus?: RefObject<HTMLElement | null>
  className?: string
  veilClassName?: string
  focusTitleOnChange?: boolean
}
export function Overlay({
  title,
  description,
  open,
  onDismiss,
  children,
  footer,
  busy = false,
  initialFocus,
  returnFocus,
  className = '',
  veilClassName = '',
  focusTitleOnChange = false,
}: OverlayProps) {
  const theme = useTheme()
  const suspended = useContext(OverlaySuspended)
  const reducedMotion = useContext(ReducedMotionContext)
  const visualPreferences = useContext(VisualPreferenceContext)
  const visualClasses = visualPreferenceClasses(visualPreferences)
  const opener = useRef<HTMLElement | null>(null)
  const content = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const openedAt = useRef(0)
  const previousTitle = useRef(title)
  useLayoutEffect(() => {
    if (open && !suspended) {
      openedAt.current = performance.now()
      const active = document.activeElement
      if (active instanceof HTMLElement && !content.current?.contains(active)) {
        opener.current = active
        ;(initialFocus?.current ?? heading.current)?.focus({ preventScroll: true })
      }
    }
  }, [open, suspended, initialFocus])
  useLayoutEffect(() => {
    if (open && !suspended && focusTitleOnChange && previousTitle.current !== title)
      heading.current?.focus({ preventScroll: true })
    previousTitle.current = title
  }, [title, open, suspended, focusTitleOnChange])
  return (
    <Dialog.Root
      open={open && !suspended}
      onOpenChange={(value) => {
        if (!value && open && !suspended && !busy) onDismiss()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay
          className={`bh-veil ${veilClassName}${reducedMotion ? ' bh-reduced-motion' : ''} ${visualClasses}`}
          data-theme={theme}
        />
        <Dialog.Content
          ref={content}
          data-theme={theme}
          className={`bh-overlay ${className}${reducedMotion ? ' bh-reduced-motion' : ''} ${visualClasses}`}
          aria-busy={busy}
          {...(!description ? { 'aria-describedby': undefined } : {})}
          onPointerDownOutside={(event) => {
            if (event.detail.originalEvent.timeStamp < openedAt.current) event.preventDefault()
          }}
          onOpenAutoFocus={(event) => {
            const active = document.activeElement
            if (active instanceof HTMLElement && !content.current?.contains(active))
              opener.current = active
            event.preventDefault()
            ;(initialFocus?.current ?? heading.current)?.focus()
          }}
          onCloseAutoFocus={(event) => {
            const target = returnFocus?.current ?? opener.current
            const active = document.activeElement
            if (
              active instanceof HTMLElement &&
              active !== document.body &&
              active !== document.documentElement &&
              active.isConnected &&
              (active.tabIndex >= 0 || active.closest('[role="dialog"][data-state="open"]')) &&
              active !== target &&
              !content.current?.contains(active)
            ) {
              event.preventDefault()
              return
            }
            if (target?.isConnected) {
              event.preventDefault()
              target.focus({ preventScroll: true })
            }
          }}
        >
          <div className="bh-overlay-head">
            <Dialog.Title ref={heading} tabIndex={-1}>
              {title}
            </Dialog.Title>
            <Dialog.Close asChild>
              <IconButton label="Cerrar" icon="close" variant="disc" disabled={busy} />
            </Dialog.Close>
            {description && <Dialog.Description>{description}</Dialog.Description>}
          </div>
          <div className="bh-overlay-body">{children}</div>
          {footer && <div className="bh-overlay-foot">{footer}</div>}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
