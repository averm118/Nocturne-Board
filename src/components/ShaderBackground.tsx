import { useEffect, useState } from 'react'
import { Dithering } from '@paper-design/shaders-react'
import type { Theme } from '../hooks/useTheme'

/**
 * The two-colour dither field the whole interface floats on.
 *
 * Dark  — hot pink ink on true black.
 * Light — electric blue ink on near-white.
 *
 * It sits at the very bottom of the stack, never takes pointer events, and is
 * covered by a veil so the pattern reads as texture rather than as noise
 * competing with the tasks.
 */

const PALETTE: Record<Theme, { back: string; front: string }> = {
  dark: { back: 'hsl(0, 0%, 0%)', front: 'hsl(320, 100%, 70%)' },
  light: { back: 'hsl(0, 0%, 95%)', front: 'hsl(220, 100%, 70%)' },
}

/** WebGL is not guaranteed — old GPUs, blocked contexts, and jsdom all lack it. */
function useWebGL(): boolean {
  const [supported, setSupported] = useState(false)

  useEffect(() => {
    try {
      const canvas = document.createElement('canvas')
      setSupported(Boolean(canvas.getContext('webgl2') ?? canvas.getContext('webgl')))
    } catch {
      setSupported(false)
    }
  }, [])

  return supported
}

function usePrefersReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false)

  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return
    const query = window.matchMedia('(prefers-reduced-motion: reduce)')
    setReduced(query.matches)

    const onChange = (e: MediaQueryListEvent) => setReduced(e.matches)
    query.addEventListener('change', onChange)
    return () => query.removeEventListener('change', onChange)
  }, [])

  return reduced
}

export function ShaderBackground({ theme }: { theme: Theme }) {
  const webgl = useWebGL()
  const reducedMotion = usePrefersReducedMotion()
  const { back, front } = PALETTE[theme]

  return (
    <div className="backdrop" aria-hidden="true">
      {webgl && (
        <Dithering
          className="backdrop__shader"
          colorBack={back}
          colorFront={front}
          shape="warp"
          type="4x4"
          size={2}
          scale={0.9}
          rotation={0}
          offsetX={0}
          offsetY={0}
          // Barely moving. The field should breathe, not distract.
          speed={reducedMotion ? 0 : 0.1}
          // Caps the render at ~1080p worth of fragments, so a 4K display
          // doesn't pay 4× the shader cost for a background.
          maxPixelCount={2_100_000}
        />
      )}

      {/* Falls back to a static gradient in the same two colours. */}
      {!webgl && <div className="backdrop__fallback" />}

      <div className="backdrop__veil" />
    </div>
  )
}
