import { useLayoutEffect } from 'react'
import App from './App'
import { Landing } from './landing/Landing'
import { useRoute } from './hooks/useRoute'
import { useTheme } from './hooks/useTheme'

/**
 * Owns the two things both screens share: which view is up, and the theme.
 * Keeping `useTheme` here means the landing page and the board can never
 * disagree about it.
 */
export default function Root() {
  const { route, navigate } = useRoute()
  const { theme, toggle } = useTheme()

  // The board owns its own scrolling regions and must not scroll the page;
  // the landing page is a long document and must. Set before paint so neither
  // view ever flashes with the wrong overflow.
  useLayoutEffect(() => {
    document.body.dataset.view = route
  }, [route])

  if (route === 'board') {
    return <App theme={theme} onToggleTheme={toggle} onExit={() => navigate('landing')} />
  }

  return (
    <Landing theme={theme} onToggleTheme={toggle} onOpenBoard={() => navigate('board')} />
  )
}
