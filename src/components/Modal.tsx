import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { IconX } from './Icons'

const FOCUSABLE =
  'a[href],button:not([disabled]),textarea:not([disabled]),input:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])'

/**
 * Shared overlay behaviour for every dialog: escape to dismiss, focus moved in
 * on open and returned on close, and Tab kept inside the dialog.
 */
export function Overlay({
  onClose,
  children,
  className,
  labelledBy,
}: {
  onClose: () => void
  children: ReactNode
  className: string
  labelledBy?: string
}) {
  const ref = useRef<HTMLDivElement>(null)
  const restoreTo = useRef<HTMLElement | null>(null)

  useEffect(() => {
    restoreTo.current = document.activeElement as HTMLElement | null

    const first = ref.current?.querySelector<HTMLElement>('[data-autofocus]')
    ;(first ?? ref.current)?.focus({ preventScroll: true })

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
        return
      }
      if (e.key !== 'Tab' || !ref.current) return

      const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (el) => el.offsetParent !== null,
      )
      if (items.length === 0) return

      const edge = e.shiftKey ? items[0] : items[items.length - 1]
      if (document.activeElement === edge) {
        e.preventDefault()
        ;(e.shiftKey ? items[items.length - 1] : items[0]).focus()
      }
    }

    document.addEventListener('keydown', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      restoreTo.current?.focus?.({ preventScroll: true })
    }
  }, [onClose])

  return createPortal(
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <div
        ref={ref}
        className={className}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
      >
        {children}
      </div>
    </>,
    document.body,
  )
}

export function ModalHead({
  title,
  accent,
  onClose,
  id,
  aside,
}: {
  title: string
  accent?: string
  onClose: () => void
  id: string
  aside?: ReactNode
}) {
  return (
    <header className="modal__head">
      <h2 className="modal__title" id={id}>
        {title} {accent && <em>{accent}</em>}
      </h2>
      {aside}
      <button className="btn btn--ghost btn--icon btn--sm modal__close" onClick={onClose} aria-label="Close">
        <IconX size={16} />
      </button>
    </header>
  )
}
