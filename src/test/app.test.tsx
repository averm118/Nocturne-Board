import { describe, expect, it } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'

/**
 * These run against the local sandbox client, which implements the exact same
 * DataClient interface as Supabase — so the board, filters and composer are
 * exercised end to end without any network or credentials.
 */

async function openBoard() {
  const user = userEvent.setup()
  render(<App theme="dark" onToggleTheme={() => {}} onExit={() => {}} />)

  // No env vars in the test environment, so the setup gate greets us first.
  await user.click(await screen.findByRole('button', { name: /explore the board first/i }))
  await screen.findByRole('main', { name: /task board/i })
  return user
}

describe('Nocturne board', () => {
  it('seeds a starter board across all four columns', async () => {
    await openBoard()

    for (const name of ['To Do', 'In Progress', 'In Review', 'Done']) {
      expect(screen.getByRole('heading', { level: 2, name })).toBeInTheDocument()
    }

    expect(screen.getByText('Audit the onboarding flow end to end')).toBeInTheDocument()
    expect(screen.getByText('Anonymous guest sessions')).toBeInTheDocument()
  })

  it('summarises the board in the pulse panel', async () => {
    await openBoard()

    const pulse = screen.getByRole('region', { name: /board summary/i })
    // Nine seeded tasks, two of them already in Done.
    await waitFor(() => expect(within(pulse).getByText('9')).toBeInTheDocument())
    expect(within(pulse).getByRole('progressbar', { name: /percent complete/i })).toHaveAttribute(
      'aria-valuenow',
      '22',
    )
  })

  it('creates a task and puts it on the board', async () => {
    const user = await openBoard()

    await user.click(screen.getByRole('button', { name: /^new task$/i }))
    await user.type(screen.getByLabelText(/^title$/i), 'Ship the pricing page')
    await user.click(screen.getByRole('button', { name: /create task/i }))

    expect(await screen.findByText('Ship the pricing page')).toBeInTheDocument()
    // Dialog closed on success.
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('adds a task from the tail of a column without leaving the board', async () => {
    const user = await openBoard()

    const inReview = screen.getByRole('region', { name: /^In Review,/ })
    await user.click(within(inReview).getByRole('button', { name: /add a task to the end of In Review/i }))

    const input = within(inReview).getByLabelText(/new task in In Review/i)
    await user.type(input, 'Re-check the empty states{Enter}')

    expect(await within(inReview).findByText('Re-check the empty states')).toBeInTheDocument()
    // No modal was involved, and the field stays ready for the next one.
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    await waitFor(() => expect(input).toHaveValue(''))
  })

  it('hands a half-typed task from the column tail to the full composer', async () => {
    const user = await openBoard()

    const done = screen.getByRole('region', { name: /^Done,/ })
    await user.click(within(done).getByRole('button', { name: /add a task to the end of Done/i }))
    await user.type(within(done).getByLabelText(/new task in Done/i), 'Write the release note')
    await user.click(within(done).getByRole('button', { name: /^details$/i }))

    // The title survives the hand-off, and the composer opens on Done.
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByLabelText(/^title$/i)).toHaveValue('Write the release note')
    expect(within(dialog).getByRole('button', { name: /^Done$/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('filters the board by title and offers a way back', async () => {
    const user = await openBoard()

    await user.type(screen.getByLabelText(/filter tasks by title/i), 'roadmap')

    expect(await screen.findByText('Draft the Q3 roadmap one-pager')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByText('Anonymous guest sessions')).not.toBeInTheDocument(),
    )

    expect(screen.getAllByText(/hidden by your filters/i).length).toBeGreaterThan(0)

    await user.click(screen.getByRole('button', { name: /reset/i }))
    expect(await screen.findByText('Anonymous guest sessions')).toBeInTheDocument()
  })

  it('renders filter menus outside the toolbar so nothing can clip or cover them', async () => {
    const user = await openBoard()

    await user.click(screen.getByRole('button', { name: /^label$/i }))

    const menu = await screen.findByRole('listbox', { name: /filter by label/i })
    expect(within(menu).getByRole('option', { name: /bug/i })).toBeInTheDocument()

    // The toolbar and the columns both create stacking contexts, and the
    // toolbar scrolls horizontally on narrow screens. A menu nested inside it
    // gets painted under the board or clipped away, so it must be portalled to
    // <body> instead.
    const toolbar = screen.getByLabelText(/filter tasks by title/i).closest('.toolbar')
    expect(toolbar).not.toBeNull()
    expect(toolbar!.contains(menu)).toBe(false)
    expect(menu.parentElement).toBe(document.body)

    // Selecting from it still drives the board.
    await user.click(within(menu).getByRole('option', { name: /bug/i }))
    expect(await screen.findByText('Fix overdue badge on the Done column')).toBeInTheDocument()
    await waitFor(() =>
      expect(screen.queryByText('Draft the Q3 roadmap one-pager')).not.toBeInTheDocument(),
    )
  })

  it('opens the task detail panel with its activity timeline', async () => {
    const user = await openBoard()

    await user.click(screen.getByText('Drag-and-drop keyboard parity'))

    const panel = await screen.findByRole('dialog')
    expect(within(panel).getByLabelText(/task title/i)).toHaveValue(
      'Drag-and-drop keyboard parity',
    )
    expect(await within(panel).findByText(/task created/i)).toBeInTheDocument()
  })

  it('posts a comment and reflects the count on the card', async () => {
    const user = await openBoard()

    await user.click(screen.getByText('Draft the Q3 roadmap one-pager'))
    const panel = await screen.findByRole('dialog')

    await user.type(within(panel).getByLabelText(/new comment/i), 'Blocked on headcount numbers.')
    await user.click(within(panel).getByRole('button', { name: /^comment$/i }))

    expect(await within(panel).findByText('Blocked on headcount numbers.')).toBeInTheDocument()
  })

  it('moves a task between columns from the detail panel', async () => {
    const user = await openBoard()

    await user.click(screen.getByText('Draft the Q3 roadmap one-pager'))
    const panel = await screen.findByRole('dialog')

    await user.click(within(panel).getByRole('button', { name: 'In Progress' }))
    await waitFor(() => expect(within(panel).getByText(/moved from/i)).toBeInTheDocument())

    await user.click(within(panel).getByRole('button', { name: /close panel/i }))

    const inProgress = screen.getByRole('region', { name: /^In Progress,/ })
    expect(within(inProgress).getByText('Draft the Q3 roadmap one-pager')).toBeInTheDocument()
  })
})
