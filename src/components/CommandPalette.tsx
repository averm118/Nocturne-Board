import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Overlay } from './Modal'
import {
  IconArrowRight,
  IconBoard,
  IconEnter,
  IconMoon,
  IconPlus,
  IconSearch,
  IconSun,
  IconTag,
  IconUsers,
} from './Icons'
import { COLUMNS, STATUS_LABEL } from '../lib/constants'
import type { Status, Task } from '../lib/types'
import { truncate } from '../lib/utils'

export interface Command {
  id: string
  group: string
  label: string
  hint?: string
  icon: ReactNode
  tint?: string
  run: () => void
}

interface Props {
  tasks: Task[]
  theme: 'dark' | 'light'
  onClose: () => void
  onOpenTask: (id: string) => void
  onNewTask: (status: Status) => void
  onManage: (tab: 'team' | 'labels') => void
  onToggleTheme: () => void
}

const STATUS_TINT: Record<Status, string> = {
  todo: 'var(--col-todo)',
  in_progress: 'var(--col-progress)',
  in_review: 'var(--col-review)',
  done: 'var(--col-done)',
}

export function CommandPalette({
  tasks,
  theme,
  onClose,
  onOpenTask,
  onNewTask,
  onManage,
  onToggleTheme,
}: Props) {
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const listRef = useRef<HTMLDivElement>(null)

  const commands = useMemo<Command[]>(() => {
    const actions: Command[] = [
      {
        id: 'new',
        group: 'Actions',
        label: 'New task',
        hint: 'N',
        icon: <IconPlus size={14} />,
        tint: 'var(--accent)',
        run: () => onNewTask('todo'),
      },
      ...COLUMNS.map((c) => ({
        id: `new:${c.id}`,
        group: 'Actions',
        label: `New task in ${c.title}`,
        icon: <IconBoard size={14} />,
        tint: `var(${c.accent})`,
        run: () => onNewTask(c.id),
      })),
      {
        id: 'team',
        group: 'Actions',
        label: 'Manage team members',
        icon: <IconUsers size={14} />,
        tint: 'var(--col-review)',
        run: () => onManage('team'),
      },
      {
        id: 'labels',
        group: 'Actions',
        label: 'Manage labels',
        icon: <IconTag size={14} />,
        tint: 'var(--col-done)',
        run: () => onManage('labels'),
      },
      {
        id: 'theme',
        group: 'Actions',
        label: theme === 'dark' ? 'Switch to light' : 'Switch to dark',
        hint: 'T',
        icon: theme === 'dark' ? <IconSun size={14} /> : <IconMoon size={14} />,
        tint: 'var(--col-progress)',
        run: onToggleTheme,
      },
    ]

    const q = query.trim().toLowerCase()

    const taskCommands: Command[] = tasks
      .filter((t) => !q || t.title.toLowerCase().includes(q))
      .slice(0, q ? 12 : 6)
      .map((t) => ({
        id: `task:${t.id}`,
        group: 'Tasks',
        label: truncate(t.title, 62),
        hint: STATUS_LABEL[t.status],
        icon: <span className="palette__dot" />,
        tint: STATUS_TINT[t.status],
        run: () => onOpenTask(t.id),
      }))

    const matched = q
      ? actions.filter((a) => a.label.toLowerCase().includes(q))
      : actions.slice(0, 3)

    return [...taskCommands, ...matched]
  }, [query, tasks, theme, onNewTask, onManage, onOpenTask, onToggleTheme])

  useEffect(() => setCursor(0), [query])

  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>('[data-active="true"]')
      ?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  const pick = (index: number) => {
    const command = commands[index]
    if (!command) return
    onClose()
    command.run()
  }

  let lastGroup = ''

  return (
    <Overlay className="palette" onClose={onClose} labelledBy="palette-label">
      <span className="sr-only" id="palette-label">
        Search tasks and commands
      </span>

      <div className="palette__input">
        <IconSearch size={18} />
        <input
          data-autofocus
          value={query}
          placeholder="Search tasks, jump to actions…"
          aria-label="Search tasks and commands"
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setCursor((c) => Math.min(c + 1, commands.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setCursor((c) => Math.max(c - 1, 0))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              pick(cursor)
            }
          }}
        />
      </div>

      <div className="palette__list" ref={listRef} role="listbox">
        {commands.length === 0 && <p className="palette__none">Nothing matches “{query}”.</p>}

        {commands.map((c, i) => {
          const header = c.group !== lastGroup ? c.group : null
          lastGroup = c.group
          return (
            <div key={c.id}>
              {header && <div className="palette__group">{header}</div>}
              <button
                className="palette__row"
                data-active={i === cursor}
                role="option"
                aria-selected={i === cursor}
                onMouseEnter={() => setCursor(i)}
                onClick={() => pick(i)}
              >
                <span
                  className="palette__icon"
                  style={{ '--tint': c.tint ?? 'var(--fg-3)' } as React.CSSProperties}
                >
                  {c.icon}
                </span>
                <span className="palette__label">{c.label}</span>
                {c.hint && <span className="palette__hint">{c.hint}</span>}
                <IconArrowRight size={14} className="palette__go" />
              </button>
            </div>
          )
        })}
      </div>

      <footer className="palette__foot">
        <span>
          <kbd>↑</kbd>
          <kbd>↓</kbd> navigate
        </span>
        <span>
          <kbd>
            <IconEnter size={9} />
          </kbd>{' '}
          select
        </span>
        <span>
          <kbd>esc</kbd> close
        </span>
      </footer>
    </Overlay>
  )
}
