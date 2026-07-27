import { useState } from 'react'
import { Overlay, ModalHead } from './Modal'
import { Avatar } from './Avatar'
import { IconPlus, IconTrash } from './Icons'
import { SWATCHES } from '../lib/constants'
import type { Label, Member, Task } from '../lib/types'
import { pluralize } from '../lib/utils'

export type ManageTab = 'team' | 'labels'

interface Props {
  tab: ManageTab
  members: Member[]
  labels: Label[]
  tasks: Task[]
  onClose: () => void
  onAddMember: (name: string, role: string | null, color: string) => void
  onRemoveMember: (id: string) => void
  onAddLabel: (name: string, color: string) => void
  onRemoveLabel: (id: string) => void
}

export function ManagePanel({
  tab: initialTab,
  members,
  labels,
  tasks,
  onClose,
  onAddMember,
  onRemoveMember,
  onAddLabel,
  onRemoveLabel,
}: Props) {
  const [tab, setTab] = useState<ManageTab>(initialTab)
  const [name, setName] = useState('')
  const [role, setRole] = useState('')
  const [color, setColor] = useState<string>(SWATCHES[0])

  const reset = () => {
    setName('')
    setRole('')
    setColor(SWATCHES[Math.floor(Math.random() * SWATCHES.length)])
  }

  const submit = () => {
    const trimmed = name.trim()
    if (!trimmed) return
    if (tab === 'team') onAddMember(trimmed, role.trim() || null, color)
    else onAddLabel(trimmed, color)
    reset()
  }

  const switchTab = (next: ManageTab) => {
    setTab(next)
    reset()
  }

  const usage = (predicate: (t: Task) => boolean) => tasks.filter(predicate).length

  return (
    <Overlay className="modal" onClose={onClose} labelledBy="manage-title">
      <ModalHead
        id="manage-title"
        title="Your"
        accent={tab === 'team' ? 'team' : 'labels'}
        onClose={onClose}
        aside={
          <div className="tabs" role="tablist" style={{ marginLeft: 'auto' }}>
            <button role="tab" aria-selected={tab === 'team'} onClick={() => switchTab('team')}>
              Team
            </button>
            <button role="tab" aria-selected={tab === 'labels'} onClick={() => switchTab('labels')}>
              Labels
            </button>
          </div>
        }
      />

      <div className="modal__body">
        <div className="field">
          <span className="field__label">
            {tab === 'team' ? 'Add a team member' : 'Create a label'}
          </span>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="input"
              data-autofocus
              style={{ flex: '2 1 160px' }}
              value={name}
              maxLength={tab === 'team' ? 60 : 40}
              placeholder={tab === 'team' ? 'Name' : 'Label name'}
              onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && submit()}
            />
            {tab === 'team' && (
              <input
                className="input"
                style={{ flex: '1 1 120px' }}
                value={role}
                maxLength={60}
                placeholder="Role (optional)"
                onChange={(e) => setRole(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && submit()}
              />
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 4 }}>
            <div className="swatches" role="group" aria-label="Colour">
              {SWATCHES.map((s) => (
                <button
                  key={s}
                  aria-pressed={color === s}
                  aria-label={`Colour ${s}`}
                  style={{ '--tint': s } as React.CSSProperties}
                  onClick={() => setColor(s)}
                />
              ))}
            </div>
            <button
              className="btn btn--primary btn--sm"
              style={{ marginLeft: 'auto' }}
              disabled={!name.trim()}
              onClick={submit}
            >
              <IconPlus size={14} />
              Add
            </button>
          </div>
        </div>

        <div className="section-rule">
          <span>{tab === 'team' ? 'Members' : 'Labels'}</span>
          <b>{tab === 'team' ? members.length : labels.length}</b>
        </div>

        {tab === 'team' ? (
          <div className="roster">
            {members.length === 0 && (
              <p className="picker__empty">
                No team members yet. Add one above and they become assignable on every card.
              </p>
            )}
            {members.map((m) => {
              const count = usage((t) => t.assignee_ids.includes(m.id))
              return (
                <div className="roster__row" key={m.id}>
                  <Avatar member={m} size="lg" ring="var(--elev-2)" />
                  <div style={{ minWidth: 0 }}>
                    <div className="roster__name">{m.name}</div>
                    {m.role && <div className="roster__role">{m.role}</div>}
                  </div>
                  <span className="roster__count">{pluralize(count, 'task')}</span>
                  <button
                    className="btn btn--ghost btn--icon btn--sm btn--danger"
                    onClick={() => onRemoveMember(m.id)}
                    aria-label={`Remove ${m.name}`}
                    title={`Remove ${m.name}`}
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="roster">
            {labels.length === 0 && (
              <p className="picker__empty">
                No labels yet. Create one above to start filtering the board by theme.
              </p>
            )}
            {labels.map((l) => {
              const count = usage((t) => t.label_ids.includes(l.id))
              return (
                <div className="roster__row" key={l.id}>
                  <span
                    className="picker__dot"
                    style={{ '--tint': l.color, width: 14, height: 14 } as React.CSSProperties}
                  />
                  <div className="roster__name">{l.name}</div>
                  <span className="roster__count">{pluralize(count, 'task')}</span>
                  <button
                    className="btn btn--ghost btn--icon btn--sm btn--danger"
                    onClick={() => onRemoveLabel(l.id)}
                    aria-label={`Delete ${l.name}`}
                    title={`Delete ${l.name}`}
                  >
                    <IconTrash size={14} />
                  </button>
                </div>
              )
            })}
          </div>
        )}
      </div>

      <footer className="modal__foot">
        <span className="modal__hint">
          {tab === 'team'
            ? 'Members live only on your board — they are not invited users.'
            : 'Deleting a label removes it from every task.'}
        </span>
        <button className="btn" onClick={onClose}>
          Done
        </button>
      </footer>
    </Overlay>
  )
}
