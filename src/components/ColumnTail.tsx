import { useEffect, useRef, useState } from 'react'
import { IconPlus } from './Icons'
import type { Status } from '../lib/types'

interface Props {
  status: Status
  /** The column's display name, for the accessible label. */
  title: string
  /** Resolves to the new task, or to a falsy value if the write failed. */
  onQuickAdd: (status: Status, title: string) => Promise<unknown>
  /** Escape hatch to the full composer, carrying whatever has been typed. */
  onExpand: (status: Status, title: string) => void
}

/**
 * The unclaimed space beneath the last card.
 *
 * A column runs the full height of the board because it is a drop target, so
 * on a tall display two thirds of it can be empty glass with nothing to say.
 * This gives that region a job: it grows to absorb whatever the cards leave
 * behind, and it is the one place you can add a task without looking away from
 * the column you are already reading.
 */
export function ColumnTail({ status, title, onQuickAdd, onExpand }: Props) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState('')
  const [saving, setSaving] = useState(false)
  const inputRef = useRef<HTMLTextAreaElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const close = () => {
    setOpen(false)
    setDraft('')
  }

  async function submit() {
    const value = draft.trim()
    if (!value || saving) return

    setSaving(true)
    const created = await onQuickAdd(status, value)
    setSaving(false)
    if (!created) return

    // Stay open: adding tasks is usually a burst, not a single act. The new
    // card lands above the draft, which pushes it down out of view in a full
    // column — so follow it back.
    setDraft('')
    requestAnimationFrame(() => {
      rootRef.current?.scrollIntoView({ block: 'nearest' })
      inputRef.current?.focus()
    })
  }

  if (!open) {
    return (
      <button
        className="tail"
        onClick={() => setOpen(true)}
        // Distinct from the column header's `+`, which opens the full
        // composer — two controls in one column may not answer to one name.
        aria-label={`Add a task to the end of ${title}`}
        title={`Add to ${title}`}
      >
        <span className="tail__cue">
          <IconPlus size={14} />
          Add task
        </span>
      </button>
    )
  }

  return (
    <div className="tail tail--open" ref={rootRef}>
      {/* Shaped like the card it is about to become, in the column's own hue. */}
      <div className="tail__draft">
        <textarea
          ref={inputRef}
          className="tail__input"
          value={draft}
          rows={2}
          maxLength={200}
          placeholder="What needs to happen?"
          aria-label={`New task in ${title}`}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              void submit()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              // Keep this from reaching the board's global Escape handler.
              e.stopPropagation()
              close()
            }
          }}
        />

        <div className="tail__row">
          <button
            className="btn btn--sm btn--primary"
            disabled={!draft.trim() || saving}
            onClick={() => void submit()}
          >
            {saving ? 'Adding…' : 'Add'}
          </button>
          <button
            className="btn btn--sm btn--ghost"
            title="Open the full composer"
            onClick={() => {
              const carried = draft.trim()
              close()
              onExpand(status, carried)
            }}
          >
            Details
          </button>
          <button className="btn btn--sm btn--ghost tail__cancel" onClick={close}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}
