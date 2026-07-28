import { COLUMNS } from '../lib/constants'
import type { Status, Task } from '../lib/types'

interface Props {
  tasks: Task[]
  /** Scroll a column into view and flash it. */
  onJump: (status: Status) => void
  /** False when the board is grouped by something else — there is no status
   *  column to jump to, and a control that does nothing is worse than none. */
  canJump: boolean
}

/**
 * The board's shape, as one bar.
 *
 * This lives in the gap the masthead used to waste between the wordmark and
 * the stat cluster. Segment widths are plain `flex-grow`, so a task moving
 * columns animates the bar for free — no counter, no keyframes.
 */
export function Distribution({ tasks, onJump, canJump }: Props) {
  const counts = COLUMNS.map((col) => ({
    col,
    n: tasks.reduce((sum, t) => sum + (t.status === col.id ? 1 : 0), 0),
  }))

  if (tasks.length === 0) {
    return (
      <div className="dist dist--empty" aria-hidden="true">
        <span className="dist__track" />
      </div>
    )
  }

  return (
    <div className="dist" role="group" aria-label="How the board is distributed">
      {counts.map(({ col, n }) => (
        // Zero-width segments would still paint their border and read as a
        // sliver of a column that holds nothing.
        n > 0 && (
          <Seg
            key={col.id}
            as={canJump ? 'button' : 'div'}
            className="dist__seg"
            style={{ flexGrow: n, '--col': `var(${col.accent})` } as React.CSSProperties}
            onClick={canJump ? () => onJump(col.id) : undefined}
            aria-label={
              canJump
                ? `${n} ${n === 1 ? 'task' : 'tasks'} in ${col.title}. Jump to the column.`
                : `${n} ${n === 1 ? 'task' : 'tasks'} in ${col.title}.`
            }
          >
            {/* The name rides inside the segment so the bar explains itself
                without a hover; narrow shares clip it away and keep the
                count, and the tooltip covers what got clipped. */}
            <span className="dist__name" aria-hidden="true">
              {col.title}
            </span>
            <span className="dist__n">{n}</span>
            <span className="dist__tip" aria-hidden="true">
              {col.title} · {n}
            </span>
          </Seg>
        )
      ))}
    </div>
  )
}

/** A segment is a button only where clicking it can actually go somewhere. */
function Seg({
  as: Tag,
  ...rest
}: { as: 'button' | 'div' } & React.HTMLAttributes<HTMLElement>) {
  return <Tag {...rest} />
}
