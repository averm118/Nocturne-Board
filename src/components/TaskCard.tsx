import { memo } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AvatarStack } from './Avatar'
import { IconCalendar, IconMessage } from './Icons'
import type { Label, Member, Task } from '../lib/types'
import { cx, dueTone, formatDue, truncate } from '../lib/utils'

interface FaceProps {
  task: Task
  members: Member[]
  labels: Label[]
  commentCount?: number
  overlay?: boolean
}

/** The card's visual surface, shared by the in-column card and the drag overlay. */
export const TaskFace = memo(function TaskFace({
  task,
  members,
  labels,
  commentCount = 0,
  overlay,
}: FaceProps) {
  const isDone = task.status === 'done'

  return (
    <>
      <span className="card__spine" aria-hidden="true" />

      {labels.length > 0 && (
        <div className="card__labels">
          {labels.slice(0, 3).map((l) => (
            <span key={l.id} className="tag" style={{ '--tag': l.color } as React.CSSProperties}>
              <i aria-hidden="true" />
              {truncate(l.name, 14)}
            </span>
          ))}
          {labels.length > 3 && <span className="card__meta">+{labels.length - 3}</span>}
        </div>
      )}

      <h3 className="card__title">{task.title}</h3>

      {task.description && !overlay && <p className="card__desc">{task.description}</p>}

      <footer className="card__foot">
        {task.due_date && (
          <span className="due" data-tone={isDone ? 'later' : dueTone(task.due_date)}>
            <IconCalendar size={11} />
            {formatDue(task.due_date)}
          </span>
        )}

        {commentCount > 0 && (
          <span className="card__meta" title={`${commentCount} comments`}>
            <IconMessage size={11} />
            {commentCount}
          </span>
        )}

        <div className="card__avatars">
          <AvatarStack members={members} max={3} size="sm" ring="var(--elev-3)" />
        </div>
      </footer>
    </>
  )
})

interface CardProps extends FaceProps {
  index: number
  onOpen: (id: string) => void
}

/**
 * Spread order in the JSX below is deliberate: dnd-kit's listeners land first
 * so our `onKeyDown` wraps rather than replaces them. dnd-kit owns Space
 * (pick up / drop); Enter is left free to open the task.
 */
export function TaskCard({ task, members, labels, commentCount, index, onOpen }: CardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', status: task.status },
  })

  return (
    <article
      ref={setNodeRef}
      className={cx('card', isDragging && 'card--ghost')}
      data-priority={task.priority}
      data-status={task.status}
      style={
        {
          transform: CSS.Translate.toString(transform),
          transition,
          '--i': index,
        } as React.CSSProperties
      }
      onClick={() => onOpen(task.id)}
      {...attributes}
      {...listeners}
      onKeyDown={(event) => {
        listeners?.onKeyDown?.(event)
        if (event.key === 'Enter' && !event.defaultPrevented) {
          event.preventDefault()
          onOpen(task.id)
        }
      }}
      aria-label={`${task.title}. Priority ${task.priority}. Enter to open, space to pick up.`}
    >
      <TaskFace task={task} members={members} labels={labels} commentCount={commentCount} />
    </article>
  )
}
