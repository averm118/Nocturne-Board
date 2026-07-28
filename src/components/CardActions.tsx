import { useCallback, useRef, useState } from 'react'
import { Avatar } from './Avatar'
import { Popover } from './Popover'
import { IconArrowRight, IconCheck, IconFlag, IconPencil, IconUsers } from './Icons'
import { NEXT_STATUS, PRIORITIES, PRIORITY_LABEL, STATUS_LABEL } from '../lib/constants'
import type { Member, Priority, Task } from '../lib/types'

const PRIORITY_TINT: Record<Priority, string> = {
  low: 'var(--pri-low)',
  normal: 'var(--pri-normal)',
  high: 'var(--pri-high)',
}

export interface CardApi {
  advance: (task: Task) => void
  complete: (task: Task) => void
  setPriority: (id: string, priority: Priority) => void
  setAssignees: (id: string, ids: string[]) => void
  rename: (id: string, title: string) => void
}

interface Props {
  task: Task
  members: Member[]
  api: CardApi
  onRenameStart: () => void
}

/**
 * The cluster that appears when you point at a card.
 *
 * Everything here has to stop its own events. The card spreads dnd-kit's
 * listeners onto the <article> and opens the detail panel on click, so an
 * un-stopped press on any of these both starts a drag and opens a dialog over
 * the thing you were trying to edit. `onPointerDown` is the one that matters
 * for the drag — dnd-kit never sees a click.
 */
function stop(e: React.SyntheticEvent) {
  e.stopPropagation()
}

export function CardActions({ task, members, api, onRenameStart }: Props) {
  const [menu, setMenu] = useState<'none' | 'priority' | 'assign'>('none')
  const priorityRef = useRef<HTMLButtonElement>(null)
  const assignRef = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setMenu('none'), [])

  const next = NEXT_STATUS[task.status]

  return (
    // Kept visible while a menu is open: the pointer has left the card to
    // reach the menu, and a cluster that vanished underneath it would take
    // its own anchor off screen.
    <div className="card__actions" data-open={menu !== 'none' || undefined} onClick={stop}>
      <button
        className="card__act"
        onPointerDown={stop}
        onClick={(e) => {
          stop(e)
          onRenameStart()
        }}
        aria-label={`Rename ${task.title}`}
        title="Rename"
      >
        <IconPencil size={14} />
      </button>

      <button
        ref={priorityRef}
        className="card__act"
        aria-expanded={menu === 'priority'}
        aria-haspopup="listbox"
        onPointerDown={stop}
        onClick={(e) => {
          stop(e)
          setMenu((m) => (m === 'priority' ? 'none' : 'priority'))
        }}
        aria-label={`Priority of ${task.title}, currently ${PRIORITY_LABEL[task.priority]}`}
        title={`Priority · ${PRIORITY_LABEL[task.priority]}`}
      >
        <IconFlag size={14} style={{ color: PRIORITY_TINT[task.priority] }} />
      </button>

      <button
        ref={assignRef}
        className="card__act"
        aria-expanded={menu === 'assign'}
        aria-haspopup="listbox"
        onPointerDown={stop}
        onClick={(e) => {
          stop(e)
          setMenu((m) => (m === 'assign' ? 'none' : 'assign'))
        }}
        aria-label={`Assignees of ${task.title}`}
        title="Assign"
      >
        <IconUsers size={14} />
      </button>

      {next && (
        <button
          className="card__act"
          onPointerDown={stop}
          onClick={(e) => {
            stop(e)
            api.advance(task)
          }}
          aria-label={`Move ${task.title} to ${STATUS_LABEL[next]}`}
          title={`Move to ${STATUS_LABEL[next]}`}
        >
          <IconArrowRight size={14} />
        </button>
      )}

      <Popover
        anchor={priorityRef}
        open={menu === 'priority'}
        onClose={close}
        align="end"
        label="Set priority"
      >
        {PRIORITIES.map((p) => (
          <button
            key={p}
            className="pop__opt"
            role="option"
            aria-selected={task.priority === p}
            onClick={() => {
              api.setPriority(task.id, p)
              close()
            }}
          >
            <span className="picker__dot" style={{ '--tint': PRIORITY_TINT[p] } as React.CSSProperties} />
            {PRIORITY_LABEL[p]}
            {task.priority === p && <IconCheck size={14} />}
          </button>
        ))}
      </Popover>

      <Popover
        anchor={assignRef}
        open={menu === 'assign'}
        onClose={close}
        align="end"
        label="Assign this task"
      >
        {members.length === 0 ? (
          <p className="pop__opt" style={{ color: 'var(--fg-4)' }}>
            No team members yet.
          </p>
        ) : (
          members.map((m) => {
            const on = task.assignee_ids.includes(m.id)
            return (
              <button
                key={m.id}
                className="pop__opt"
                role="option"
                aria-selected={on}
                onClick={() =>
                  api.setAssignees(
                    task.id,
                    on
                      ? task.assignee_ids.filter((id) => id !== m.id)
                      : [...task.assignee_ids, m.id],
                  )
                }
              >
                <Avatar member={m} size="sm" ring="transparent" />
                {m.name}
                {on && <IconCheck size={14} />}
              </button>
            )
          })
        )}
      </Popover>
    </div>
  )
}
