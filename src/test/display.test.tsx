import { describe, expect, it, beforeEach } from 'vitest'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import App from '../App'
import { STORAGE_KEYS } from '../lib/constants'

/**
 * The Display menu, the column menu and the card action cluster — everything
 * that changes how the board is arranged or lets you edit without opening a
 * dialog. All of it runs against the sandbox client, same as app.test.tsx.
 */

async function openBoard() {
  const user = userEvent.setup()
  render(<App theme="dark" onToggleTheme={() => {}} onExit={() => {}} />)
  await user.click(await screen.findByRole('button', { name: /explore the board first/i }))
  await screen.findByRole('main', { name: /task board/i })
  return user
}

const board = () => screen.getByRole('main', { name: /task board/i })
const columnTitles = () =>
  within(board())
    .getAllByRole('heading', { level: 2 })
    .map((h) => h.textContent)

async function openDisplay(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole('button', { name: /^display$/i }))
  return screen.getByRole('menu', { name: /display options/i })
}

beforeEach(() => {
  // The view is persisted, so one test's grouping would otherwise leak
  // into the next.
  localStorage.removeItem(STORAGE_KEYS.display)
  localStorage.removeItem(STORAGE_KEYS.sandbox)
})

describe('display options', () => {
  it('regroups the board by priority and back', async () => {
    const user = await openBoard()
    expect(columnTitles()).toEqual(['To Do', 'In Progress', 'In Review', 'Done'])

    const menu = await openDisplay(user)
    await user.click(within(menu).getByRole('menuitemradio', { name: /priority/i }))

    await waitFor(() => expect(columnTitles()).toEqual(['High', 'Normal', 'Low']))

    await user.click(within(menu).getByRole('menuitemradio', { name: /status/i }))
    await waitFor(() =>
      expect(columnTitles()).toEqual(['To Do', 'In Progress', 'In Review', 'Done']),
    )
  })

  it('builds a column per teammate, plus one for nobody', async () => {
    const user = await openBoard()
    const menu = await openDisplay(user)
    await user.click(within(menu).getByRole('menuitemradio', { name: /assignee/i }))

    await waitFor(() => expect(columnTitles()).toContain('Unassigned'))
    expect(columnTitles()).toContain('Nadia Ruiz')
  })

  it('drops the add affordances when the columns are not statuses', async () => {
    const user = await openBoard()
    expect(screen.getAllByRole('button', { name: /add a task to the end of/i }).length).toBeGreaterThan(0)

    const menu = await openDisplay(user)
    await user.click(within(menu).getByRole('menuitemradio', { name: /due date/i }))

    // "Add to High" would have to invent a status; better to not offer it.
    await waitFor(() => expect(columnTitles()).toContain('Past due'))
    expect(screen.queryByRole('button', { name: /add a task to the end of/i })).toBeNull()
    expect(screen.queryByRole('button', { name: /^add a task to /i })).toBeNull()
  })

  it('hides a card row when its field is switched off', async () => {
    const user = await openBoard()
    expect(screen.getByText(/each column deserves its own line of copy/i)).toBeInTheDocument()

    const menu = await openDisplay(user)
    await user.click(within(menu).getByRole('menuitemcheckbox', { name: /description/i }))

    await waitFor(() =>
      expect(screen.queryByText(/each column deserves its own line of copy/i)).toBeNull(),
    )
    // The title is untouched — this hides a row, it does not edit the task.
    expect(screen.getByText('Empty states for every board column')).toBeInTheDocument()
  })

  it('remembers the view across a remount', async () => {
    const user = userEvent.setup()
    const first = render(<App theme="dark" onToggleTheme={() => {}} onExit={() => {}} />)
    await user.click(await screen.findByRole('button', { name: /explore the board first/i }))
    await screen.findByRole('main', { name: /task board/i })

    const menu = await openDisplay(user)
    await user.click(within(menu).getByRole('menuitemradio', { name: /priority/i }))
    await waitFor(() => expect(columnTitles()).toEqual(['High', 'Normal', 'Low']))

    // A fresh mount reads the view back out of localStorage rather than
    // dropping the user on the default board.
    first.unmount()
    const again = userEvent.setup()
    render(<App theme="dark" onToggleTheme={() => {}} onExit={() => {}} />)
    await again.click(await screen.findByRole('button', { name: /explore the board first/i }))
    await screen.findByRole('main', { name: /task board/i })

    expect(columnTitles()).toEqual(['High', 'Normal', 'Low'])
  })
})

describe('column menu', () => {
  it('collapses a column and lets it back out', async () => {
    const user = await openBoard()

    await user.click(screen.getByRole('button', { name: /options for To Do/i }))
    await user.click(await screen.findByRole('button', { name: /collapse column/i }))

    const strip = await screen.findByRole('button', { name: /expand To Do/i })
    expect(screen.getByRole('region', { name: /^To Do, .*collapsed/i })).toBeInTheDocument()

    await user.click(strip)
    await waitFor(() =>
      expect(screen.queryByRole('button', { name: /expand To Do/i })).toBeNull(),
    )
  })

  it('sorts a column by due date without touching the stored order', async () => {
    const user = await openBoard()

    await user.click(screen.getByRole('button', { name: /options for To Do/i }))
    await user.click(await screen.findByRole('menuitemradio', { name: /due date/i }))

    const todo = screen.getByRole('region', { name: /^To Do,/ })
    expect(within(todo).getByText(/sorted by due date/i)).toBeInTheDocument()

    // Back to Manual and the notice goes with it.
    await user.click(screen.getByRole('button', { name: /options for To Do/i }))
    await user.click(await screen.findByRole('menuitemradio', { name: /manual/i }))
    await waitFor(() => expect(within(todo).queryByText(/sorted by/i)).toBeNull())
  })
})

describe('card actions', () => {
  it('advances a task to the next column without opening a dialog', async () => {
    const user = await openBoard()

    const card = screen.getByText('Draft the Q3 roadmap one-pager').closest('.card')!
    await user.click(within(card as HTMLElement).getByRole('button', { name: /move .* to In Progress/i }))

    const inProgress = await screen.findByRole('region', { name: /^In Progress,/ })
    await waitFor(() =>
      expect(within(inProgress).getByText('Draft the Q3 roadmap one-pager')).toBeInTheDocument(),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('sets priority from the card and leaves the panel closed', async () => {
    const user = await openBoard()

    const card = screen.getByText('Draft the Q3 roadmap one-pager').closest('.card')!
    await user.click(within(card as HTMLElement).getByRole('button', { name: /priority of/i }))

    const menu = await screen.findByRole('listbox', { name: /set priority/i })
    await user.click(within(menu).getByRole('option', { name: /high/i }))

    await waitFor(() =>
      expect(
        screen.getByText('Draft the Q3 roadmap one-pager').closest('.card'),
      ).toHaveAttribute('data-priority', 'high'),
    )
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('renames in place, and Escape throws the edit away', async () => {
    const user = await openBoard()

    const card = () => screen.getByText(/roadmap/i).closest('.card') as HTMLElement
    await user.click(within(card()).getByRole('button', { name: /rename/i }))

    const field = await screen.findByRole('textbox', { name: /rename/i })
    await user.clear(field)
    await user.type(field, 'Q3 roadmap, one page{Escape}')

    await waitFor(() => expect(screen.queryByRole('textbox', { name: /rename/i })).toBeNull())
    expect(screen.getByText('Draft the Q3 roadmap one-pager')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('renames in place and keeps the new title on Enter', async () => {
    const user = await openBoard()

    const card = screen.getByText('Draft the Q3 roadmap one-pager').closest('.card') as HTMLElement
    await user.click(within(card).getByRole('button', { name: /rename/i }))

    const field = await screen.findByRole('textbox', { name: /rename/i })
    await user.clear(field)
    await user.type(field, 'Q3 roadmap, one page{Enter}')

    expect(await screen.findByText('Q3 roadmap, one page')).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('completes a task from the ring on the card', async () => {
    const user = await openBoard()

    const card = screen.getByText('Draft the Q3 roadmap one-pager').closest('.card') as HTMLElement
    await user.click(within(card).getByRole('button', { name: /mark .* done/i }))

    const done = await screen.findByRole('region', { name: /^Done,/ })
    await waitFor(() =>
      expect(within(done).getByText('Draft the Q3 roadmap one-pager')).toBeInTheDocument(),
    )
    // Nothing to un-tick: completed cards show the mark, not the button.
    expect(within(done).queryByRole('button', { name: /mark .* done/i })).toBeNull()
  })
})

describe('dense chrome', () => {
  it('folds the masthead while filtering and unfolds when cleared', async () => {
    const user = await openBoard()
    const shell = board().closest('.shell')!
    expect(shell.hasAttribute('data-dense')).toBe(false)

    await user.type(screen.getByLabelText(/filter tasks by title/i), 'roadmap')
    await waitFor(() => expect(shell.hasAttribute('data-dense')).toBe(true))

    await user.click(screen.getByRole('button', { name: /reset/i }))
    await waitFor(() => expect(shell.hasAttribute('data-dense')).toBe(false))
  })
})
