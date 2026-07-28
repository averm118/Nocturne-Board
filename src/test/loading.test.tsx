import { describe, expect, it, vi } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

/**
 * The sandbox client resolves inside a single React flush, so the intermediate
 * loading state never gets painted — which makes the skeleton untestable
 * against it, even though it is very real against Supabase's network round
 * trips. Wrapping `loadBoard` in a delay reproduces those round trips.
 */
vi.mock('../lib/sandboxData', async () => {
  const actual =
    await vi.importActual<typeof import('../lib/sandboxData')>('../lib/sandboxData')

  return {
    createSandboxData: () => {
      const client = actual.createSandboxData()
      const load = client.loadBoard.bind(client)
      client.loadBoard = async () => {
        await new Promise((resolve) => setTimeout(resolve, 80))
        return load()
      }
      return client
    },
  }
})

const App = (await import('../App')).default

describe('loading states', () => {
  it('frames the shell around a column-shaped skeleton while the board fetches', async () => {
    const user = userEvent.setup()
    render(<App theme="dark" onToggleTheme={() => {}} onExit={() => {}} />)
    await user.click(await screen.findByRole('button', { name: /explore the board first/i }))

    // Guest session resolved, board still in flight: the chrome is already up.
    const skeleton = await screen.findByRole('main', { name: /loading board/i })
    expect(skeleton).toHaveAttribute('aria-busy', 'true')
    expect(within(skeleton).getAllByRole('heading', { level: 2 })).toHaveLength(4)
    expect(screen.getByRole('button', { name: /^new task$/i })).toBeInTheDocument()

    // Counts read as pending rather than as a confident, wrong zero.
    const pulse = screen.getByRole('region', { name: /board summary/i })
    expect(within(pulse).queryByText('0')).not.toBeInTheDocument()
    expect(within(pulse).getAllByText('—').length).toBeGreaterThan(0)

    // …and the skeleton gives way to the real board rather than lingering.
    await screen.findByRole('main', { name: /task board/i })
    expect(screen.queryByRole('main', { name: /loading board/i })).not.toBeInTheDocument()
    expect(within(pulse).getByText('9')).toBeInTheDocument()
  })
})
