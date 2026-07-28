import { useState } from 'react'
import { Overlay, ModalHead } from './Modal'
import { Avatar } from './Avatar'
import { IconEnter, IconPlus } from './Icons'
import { COLUMNS, PRIORITIES, PRIORITY_LABEL } from '../lib/constants'
import type { Label, Member, Priority, Status, TaskDraft } from '../lib/types'
import { addDays, today } from '../lib/utils'

const PRIORITY_TINT: Record<Priority, string> = {
  low: 'var(--pri-low)',
  normal: 'var(--pri-normal)',
  high: 'var(--pri-high)',
}

interface Props {
  status: Status
  /** Carried over when the column tail hands off a half-typed task. */
  initialTitle?: string
  members: Member[]
  labels: Label[]
  onClose: () => void
  onCreate: (draft: TaskDraft) => Promise<unknown>
}

export function Composer({ status, initialTitle, members, labels, onClose, onCreate }: Props) {
  const [title, setTitle] = useState(initialTitle ?? '')
  const [description, setDescription] = useState('')
  const [column, setColumn] = useState<Status>(status)
  const [priority, setPriority] = useState<Priority>('normal')
  const [due, setDue] = useState('')
  const [assignees, setAssignees] = useState<string[]>([])
  const [tags, setTags] = useState<string[]>([])
  const [saving, setSaving] = useState(false)

  const canSave = title.trim().length > 0 && !saving

  const toggle = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id]

  async function submit() {
    if (!canSave) return
    setSaving(true)
    const created = await onCreate({
      title: title.trim(),
      description: description.trim() || null,
      status: column,
      priority,
      due_date: due || null,
      assignee_ids: assignees,
      label_ids: tags,
    })
    setSaving(false)
    if (created) onClose()
  }

  return (
    <Overlay className="modal" onClose={onClose} labelledBy="composer-title">
      <ModalHead id="composer-title" title="New" accent="task" onClose={onClose} />

      <div className="modal__body">
        <div className="field">
          <label className="field__label" htmlFor="c-title">
            Title
          </label>
          <input
            id="c-title"
            className="input"
            data-autofocus
            value={title}
            maxLength={200}
            placeholder="What needs to happen?"
            onChange={(e) => setTitle(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void submit()
            }}
          />
        </div>

        <div className="field">
          <label className="field__label" htmlFor="c-desc">
            Notes <span style={{ color: 'var(--fg-4)' }}>· optional</span>
          </label>
          <textarea
            id="c-desc"
            className="textarea"
            value={description}
            maxLength={4000}
            placeholder="Context, acceptance criteria, links…"
            onChange={(e) => setDescription(e.target.value)}
          />
        </div>

        <div className="field">
          <span className="field__label">Column</span>
          <div className="segmented" role="group" aria-label="Column">
            {COLUMNS.map((c) => (
              <button
                key={c.id}
                type="button"
                className="segmented__item"
                aria-pressed={column === c.id}
                onClick={() => setColumn(c.id)}
              >
                <span
                  className="chip__swatch"
                  style={{ '--swatch': `var(${c.accent})` } as React.CSSProperties}
                />
                {c.title}
              </button>
            ))}
          </div>
        </div>

        <div className="grid-2">
          <div className="field">
            <span className="field__label">Priority</span>
            <div className="pri-pick" role="group" aria-label="Priority">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  type="button"
                  aria-pressed={priority === p}
                  onClick={() => setPriority(p)}
                  style={{ '--tint': PRIORITY_TINT[p] } as React.CSSProperties}
                >
                  <i aria-hidden="true" />
                  {PRIORITY_LABEL[p]}
                </button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="field__label" htmlFor="c-due">
              Due date
            </label>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
              <input
                id="c-due"
                className="input"
                type="date"
                value={due}
                style={{ flex: '1 1 100%' }}
                onChange={(e) => setDue(e.target.value)}
              />
              <button type="button" className="btn btn--sm" onClick={() => setDue(today())}>
                Today
              </button>
              <button type="button" className="btn btn--sm" onClick={() => setDue(addDays(7))}>
                Next week
              </button>
              {due && (
                <button type="button" className="btn btn--sm btn--ghost" onClick={() => setDue('')}>
                  Clear
                </button>
              )}
            </div>
          </div>
        </div>

        <div className="field">
          <span className="field__label">Assignees</span>
          {members.length === 0 ? (
            <p className="picker__empty">No team members yet — add some from the rail.</p>
          ) : (
            <div className="picker">
              {members.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="picker__item"
                  aria-pressed={assignees.includes(m.id)}
                  style={{ '--tint': m.color } as React.CSSProperties}
                  onClick={() => setAssignees((a) => toggle(a, m.id))}
                >
                  <Avatar member={m} size="sm" ring="transparent" />
                  {m.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="field">
          <span className="field__label">Labels</span>
          {labels.length === 0 ? (
            <p className="picker__empty">No labels yet — create some from the rail.</p>
          ) : (
            <div className="picker">
              {labels.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className="picker__item"
                  aria-pressed={tags.includes(l.id)}
                  style={{ '--tint': l.color } as React.CSSProperties}
                  onClick={() => setTags((t) => toggle(t, l.id))}
                >
                  <span className="picker__dot" />
                  {l.name}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      <footer className="modal__foot">
        <span className="modal__hint">
          <kbd>⌘</kbd>
          <kbd>
            <IconEnter size={10} />
          </kbd>
          to create
        </span>
        <button className="btn btn--ghost" onClick={onClose}>
          Cancel
        </button>
        <button className="btn btn--primary" disabled={!canSave} onClick={() => void submit()}>
          <IconPlus size={15} />
          {saving ? 'Creating…' : 'Create task'}
        </button>
      </footer>
    </Overlay>
  )
}
