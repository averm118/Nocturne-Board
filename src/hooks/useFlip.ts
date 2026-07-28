import { useCallback, useLayoutEffect, useRef } from 'react'

const DURATION = 320
const EASING = 'cubic-bezier(0.22, 1, 0.36, 1)'

/**
 * Slide elements from where they were to where they now are.
 *
 * Two deliberate choices:
 *
 * 1. **Web Animations, not inline styles.** `element.animate()` runs beside
 *    the style attribute rather than through it, so a React re-render midway
 *    cannot wipe the transform out from under the animation — and dnd-kit owns
 *    `style.transform` on exactly these elements.
 * 2. **`prefers-reduced-motion` is checked here in JavaScript.** The global
 *    `!important` override in base.css only reaches CSS transitions and
 *    animations; WAAPI would sail straight past it.
 *
 * Elements opt in with `data-flip="<stable id>"`.
 */
export function useFlip(
  scope: React.RefObject<HTMLElement | null>,
  /** Changes whenever the arrangement should animate. */
  signature: string,
  enabled: boolean,
) {
  const previous = useRef(new Map<string, DOMRect>())

  /** Forget where everything was, so the next pass animates nothing. */
  const reset = useCallback(() => previous.current.clear(), [])

  useLayoutEffect(() => {
    const root = scope.current
    if (!root) return

    const reduced =
      typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches

    const next = new Map<string, DOMRect>()
    for (const el of root.querySelectorAll<HTMLElement>('[data-flip]')) {
      const id = el.dataset.flip
      if (!id) continue

      const rect = el.getBoundingClientRect()
      next.set(id, rect)

      if (!enabled || reduced || typeof el.animate !== 'function') continue

      const before = previous.current.get(id)
      if (!before) continue

      const dx = before.left - rect.left
      const dy = before.top - rect.top
      // Sub-pixel drift from a reflow is not a move worth animating.
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1) continue

      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'translate(0, 0)' }],
        { duration: DURATION, easing: EASING },
      )
    }
    previous.current = next
  }, [scope, signature, enabled])

  return reset
}
