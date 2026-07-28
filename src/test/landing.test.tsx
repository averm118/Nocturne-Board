import { beforeEach, describe, expect, it } from 'vitest'
import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Root from '../Root'

beforeEach(() => {
  window.history.replaceState(null, '', '/')
})

describe('landing page', () => {
  it('is what you get at the root path', async () => {
    render(<Root />)

    expect(
      screen.getByRole('heading', { level: 1, name: /the board your team actually opens/i }),
    ).toBeInTheDocument()

    // All seven advanced features are pitched, not just a couple.
    const rail = screen.getByRole('heading', { name: /seven things a board should do/i })
    expect(rail).toBeInTheDocument()
    for (const name of [
      'Team & assignees',
      'Comments',
      'Activity log',
      'Labels',
      'Due dates',
      'Search & ⌘K',
      'Board summary',
    ]) {
      expect(screen.getByRole('heading', { level: 3, name })).toBeInTheDocument()
    }

    // The document scrolls; the board's `overflow: hidden` must not leak here.
    expect(document.body.dataset.view).toBe('landing')
  })

  it('opens the board and updates the URL', async () => {
    const user = userEvent.setup()
    render(<Root />)

    await user.click(screen.getAllByRole('button', { name: /open the board/i })[0])

    // The board takes over, and the landing hero is gone.
    expect(await screen.findByRole('button', { name: /explore the board first/i })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 1, name: /actually opens/i })).not.toBeInTheDocument()
    expect(window.location.pathname).toBe('/board')
    expect(document.body.dataset.view).toBe('board')
  })

  it('boots straight into the board on a /board deep link', async () => {
    window.history.replaceState(null, '', '/board')
    render(<Root />)

    expect(await screen.findByRole('button', { name: /explore the board first/i })).toBeInTheDocument()
    expect(document.body.dataset.view).toBe('board')
  })

  it('expands one accordion item at a time', async () => {
    const user = userEvent.setup()
    render(<Root />)

    const first = screen.getByRole('button', { name: /drag that feels like drag/i })
    const second = screen.getByRole('button', { name: /a board on first paint/i })

    expect(first).toHaveAttribute('aria-expanded', 'true')
    expect(second).toHaveAttribute('aria-expanded', 'false')

    await user.click(second)
    expect(second).toHaveAttribute('aria-expanded', 'true')
    expect(first).toHaveAttribute('aria-expanded', 'false')
  })

  it('switches the tabbed section between product areas', async () => {
    const user = userEvent.setup()
    render(<Root />)

    const tabs = screen.getByRole('tablist', { name: /product areas/i })
    const palette = within(tabs).getByRole('tab', { name: /command palette/i })

    expect(within(tabs).getByRole('tab', { name: /the board/i })).toHaveAttribute(
      'aria-selected',
      'true',
    )

    await user.click(palette)
    expect(palette).toHaveAttribute('aria-selected', 'true')
    expect(screen.getByRole('heading', { name: /anywhere, in two keystrokes/i })).toBeInTheDocument()
  })
})
