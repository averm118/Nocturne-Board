import { useCallback, useEffect, useState } from 'react'

export type Route = 'landing' | 'board'

const read = (): Route =>
  window.location.pathname.replace(/\/+$/, '') === '/board' ? 'board' : 'landing'

/**
 * Two screens, no router dependency. Path-based rather than hash-based so the
 * URLs stay clean — which does mean the host needs an SPA rewrite; see
 * vercel.json / netlify.toml / public/_redirects.
 */
export function useRoute() {
  const [route, setRoute] = useState<Route>(read)

  useEffect(() => {
    const onPop = () => setRoute(read())
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  const navigate = useCallback((to: Route) => {
    const path = to === 'board' ? '/board' : '/'
    if (window.location.pathname !== path) window.history.pushState(null, '', path)
    setRoute(to)
    window.scrollTo({ top: 0 })
  }, [])

  return { route, navigate }
}
