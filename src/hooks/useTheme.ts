import { useCallback, useEffect, useState } from 'react'
import { STORAGE_KEYS } from '../lib/constants'

export type Theme = 'dark' | 'light'

const read = (): Theme =>
  (document.documentElement.dataset.theme as Theme | undefined) ?? 'dark'

/** Mirrors the pre-paint resolution done by the inline script in index.html. */
export function useTheme() {
  const [theme, setTheme] = useState<Theme>(read)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    try {
      localStorage.setItem(STORAGE_KEYS.theme, theme)
    } catch {
      /* private mode — the choice just won't survive a reload */
    }
  }, [theme])

  const toggle = useCallback(() => setTheme((t) => (t === 'dark' ? 'light' : 'dark')), [])

  return { theme, toggle }
}
