import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

/**
 * A menu anchored to a trigger but rendered at the document root.
 *
 * An in-place `position: absolute` menu cannot work here: the toolbar and the
 * columns both create stacking contexts (`backdrop-filter` does that), so a
 * z-index inside the toolbar can never climb above the board. The toolbar also
 * scrolls horizontally on narrow screens and the task panel scrolls
 * vertically — and `overflow` on either axis clips both. Portalling to
 * `document.body` with fixed coordinates escapes all three at once.
 */

const GAP = 6
const EDGE = 10
const MIN_HEIGHT = 150

interface Props {
  anchor: React.RefObject<HTMLElement | null>
  open: boolean
  onClose: () => void
  /** Which edge of the trigger the menu lines up with. */
  align?: 'start' | 'end'
  children: ReactNode
  className?: string
  label?: string
  /**
   * `listbox` for a set of choices you pick from, `menu` where the children are
   * `menuitem*` — a listbox holding menuitemradios is a contradiction screen
   * readers announce badly.
   */
  role?: 'listbox' | 'menu'
}

interface Placement {
  top: number
  left: number
  maxHeight: number
}

export function Popover({
  anchor,
  open,
  onClose,
  align = 'start',
  children,
  className = 'pop__menu',
  label,
  role = 'listbox',
}: Props) {
  const menuRef = useRef<HTMLDivElement>(null)
  const [placement, setPlacement] = useState<Placement | null>(null)

  const place = useCallback(() => {
    const trigger = anchor.current
    const menu = menuRef.current
    if (!trigger || !menu) return

    const rect = trigger.getBoundingClientRect()
    const { offsetHeight: height, offsetWidth: width } = menu

    const roomBelow = window.innerHeight - rect.bottom - GAP - EDGE
    const roomAbove = rect.top - GAP - EDGE
    // Flip up only when below genuinely can't hold the menu and above is better.
    const flip = roomBelow < Math.min(height, MIN_HEIGHT) && roomAbove > roomBelow

    const top = flip ? Math.max(EDGE, rect.top - GAP - height) : rect.bottom + GAP
    const left = Math.min(
      Math.max(EDGE, align === 'end' ? rect.right - width : rect.left),
      Math.max(EDGE, window.innerWidth - width - EDGE),
    )

    setPlacement({ top, left, maxHeight: Math.max(MIN_HEIGHT, flip ? roomAbove : roomBelow) })
  }, [anchor, align])

  // Measure before paint so the menu never shows up in the wrong spot first.
  useLayoutEffect(() => {
    if (!open) {
      setPlacement(null)
      return
    }
    place()
  }, [open, place])

  useEffect(() => {
    if (!open) return

    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node
      if (menuRef.current?.contains(target) || anchor.current?.contains(target)) return
      onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation()
        onClose()
      }
    }

    // `true` so the menu follows a trigger inside any scrolling ancestor.
    window.addEventListener('scroll', place, true)
    window.addEventListener('resize', place)
    document.addEventListener('mousedown', onPointerDown)
    // Capture on `window`, not `document`: the dialog's own Escape handler is a
    // document-capture listener registered earlier, and capture runs
    // window → document. Listening one level out lets Escape close just this
    // menu instead of tearing down the whole dialog behind it.
    window.addEventListener('keydown', onKey, true)

    return () => {
      window.removeEventListener('scroll', place, true)
      window.removeEventListener('resize', place)
      document.removeEventListener('mousedown', onPointerDown)
      window.removeEventListener('keydown', onKey, true)
    }
  }, [open, place, onClose, anchor])

  if (!open) return null

  return createPortal(
    <div
      ref={menuRef}
      className={className}
      role={role}
      aria-label={label}
      style={{
        top: placement?.top ?? 0,
        left: placement?.left ?? 0,
        maxHeight: placement?.maxHeight,
        visibility: placement ? 'visible' : 'hidden',
      }}
    >
      {children}
    </div>,
    document.body,
  )
}
