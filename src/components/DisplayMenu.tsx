import { useCallback, useRef, useState } from 'react'
import { Popover } from './Popover'
import { IconCheck, IconChevronDown, IconSettings } from './Icons'
import {
  DEFAULT_DISPLAY,
  type CardFields,
  type Density,
  type Display,
  type GroupBy,
} from '../hooks/useDisplay'

const GROUPS: { id: GroupBy; label: string; hint: string }[] = [
  { id: 'status', label: 'Status', hint: 'The four columns' },
  { id: 'priority', label: 'Priority', hint: 'High, Normal, Low' },
  { id: 'assignee', label: 'Assignee', hint: 'One column per person' },
  { id: 'due', label: 'Due date', hint: 'Read-only buckets' },
]

const DENSITIES: { id: Density; label: string }[] = [
  { id: 'comfortable', label: 'Comfortable' },
  { id: 'compact', label: 'Compact' },
]

const FIELDS: { id: keyof CardFields; label: string }[] = [
  { id: 'labels', label: 'Labels' },
  { id: 'description', label: 'Description' },
  { id: 'due', label: 'Due date' },
  { id: 'assignees', label: 'Assignees' },
  { id: 'comments', label: 'Comment count' },
]

interface Props {
  display: Display
  onChange: (next: Partial<Display>) => void
}

/**
 * Linear's Display popover, in this board's clothes: what the columns *are*,
 * how tight the cards sit, and which rows a card is allowed to show. All of it
 * is view state in localStorage — none of it edits a task.
 */
export function DisplayMenu({ display, onChange }: Props) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])

  const changed =
    display.groupBy !== DEFAULT_DISPLAY.groupBy ||
    display.density !== DEFAULT_DISPLAY.density ||
    FIELDS.some((f) => display.fields[f.id] !== DEFAULT_DISPLAY.fields[f.id])

  return (
    <>
      <button
        ref={trigger}
        className="chip"
        data-active={changed}
        aria-expanded={open}
        aria-haspopup="menu"
        onClick={() => setOpen((o) => !o)}
      >
        <IconSettings size={14} />
        Display
        <IconChevronDown size={13} style={{ opacity: 0.6 }} />
      </button>

      <Popover
        anchor={trigger}
        open={open}
        onClose={close}
        align="start"
        className="pop__menu pop__menu--wide"
        label="Display options"
        role="menu"
      >
        <p className="pop__head">Group by</p>
        {GROUPS.map((g) => (
          <button
            key={g.id}
            className="pop__opt"
            role="menuitemradio"
            aria-checked={display.groupBy === g.id}
            onClick={() => onChange({ groupBy: g.id })}
          >
            {g.label}
            <small className="pop__hint">{g.hint}</small>
            {display.groupBy === g.id && <IconCheck size={14} />}
          </button>
        ))}

        <div className="pop__rule" role="separator" />
        <p className="pop__head">Density</p>
        <div className="segmented segmented--sm" role="group" aria-label="Card density">
          {DENSITIES.map((d) => (
            <button
              key={d.id}
              type="button"
              className="segmented__item"
              aria-pressed={display.density === d.id}
              onClick={() => onChange({ density: d.id })}
            >
              {d.label}
            </button>
          ))}
        </div>

        <div className="pop__rule" role="separator" />
        <p className="pop__head">Show on cards</p>
        {FIELDS.map((f) => (
          <button
            key={f.id}
            className="pop__opt"
            role="menuitemcheckbox"
            aria-checked={display.fields[f.id]}
            onClick={() => onChange({ fields: { ...display.fields, [f.id]: !display.fields[f.id] } })}
          >
            {f.label}
            {display.fields[f.id] && <IconCheck size={14} />}
          </button>
        ))}

        {changed && (
          <>
            <div className="pop__rule" role="separator" />
            <button
              className="pop__opt"
              onClick={() => {
                // Collapsed columns and per-column sorts are deliberately kept:
                // this resets how the board looks, not what you have folded away.
                onChange({
                  groupBy: DEFAULT_DISPLAY.groupBy,
                  density: DEFAULT_DISPLAY.density,
                  fields: DEFAULT_DISPLAY.fields,
                })
                close()
              }}
            >
              Reset display
            </button>
          </>
        )}
      </Popover>
    </>
  )
}
