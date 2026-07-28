import { memo, useEffect, useRef, useState } from 'react'
import { useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { AvatarStack } from './Avatar'
import { CardActions, type CardApi } from './CardActions'
import { IconCalendar, IconCheck, IconMessage } from './Icons'
import type { CardFields } from '../hooks/useDisplay'
import type { Label, Member, Task } from '../lib/types'
import { cx, dueTone, formatDue, truncate } from '../lib/utils'

interface FaceProps {
  task: Task
  members: Member[]
  labels: Label[]
  commentCount?: number
  overlay?: boolean
  /** Which rows the Display menu is letting through. */
  fields?: CardFields
  /** Absent on the drag overlay, where the ring is decoration, not a control. */
  onComplete?: (task: Task) => void
}

const ALL_FIELDS: CardFields = {
  description: true,
  labels: true,
  due: true,
  assignees: true,
  comments: true,
}

/** The card's visual surface, shared by the in-column card and the drag overlay. */
export const TaskFace = memo(function TaskFace({
  task,
  members,
  labels,
  commentCount = 0,
  overlay,
  fields = ALL_FIELDS,
  onComplete,
}: FaceProps) {
  const isDone = task.status === 'done'
  const showDue = fields.due && task.due_date
  const showComments = fields.comments && commentCount > 0
  const showAvatars = fields.assignees && members.length > 0

  return (
    <>
      <span className="card__spine" aria-hidden="true" />

      {fields.labels && labels.length > 0 && (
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

      <div className="card__line">
        {onComplete && !isDone ? (
          <button
            className="card__ring"
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              e.stopPropagation()
              onComplete(task)
            }}
            aria-label={`Mark ${task.title} done`}
            title="Mark done"
          >
            <IconCheck size={11} />
          </button>
        ) : (
          // Done cards keep the mark but lose the button: un-completing is a
          // drag or the status picker, which avoids inventing a "where did
          // this come from" rule the board cannot actually know.
          <span className="card__ring" data-done={isDone || undefined} aria-hidden="true">
            <IconCheck size={11} />
          </span>
        )}
        <h3 className="card__title">{task.title}</h3>
      </div>

      {fields.description && task.description && !overlay && (
        <p className="card__desc">{task.description}</p>
      )}

      {/* An empty footer still costs its gap — drop it when every row inside
          has been switched off. */}
      {(showDue || showComments || showAvatars) && (
        <footer className="card__foot">
          {showDue && (
            <span className="due" data-tone={isDone ? 'later' : dueTone(task.due_date!)}>
              <IconCalendar size={11} />
              {formatDue(task.due_date!)}
            </span>
          )}

          {showComments && (
            <span className="card__meta" title={`${commentCount} comments`}>
              <IconMessage size={11} />
              {commentCount}
            </span>
          )}

          {showAvatars && (
            <div className="card__avatars">
              <AvatarStack members={members} max={3} size="sm" ring="var(--elev-3)" />
            </div>
          )}
        </footer>
      )}
    </>
  )
})

interface CardProps extends FaceProps {
  index: number
  /** Every member on the board, for the assign menu. */
  allMembers: Member[]
  /** False when the current grouping has nothing a drop could set. */
  dragEnabled: boolean
  /** Tracked by the board, not here — completing a card moves it to another
   *  column, which unmounts this component and would lose the transition. */
  celebrate?: boolean
  api: CardApi
  onOpen: (id: string) => void
}

/**
 * Spread order in the JSX below is deliberate: dnd-kit's listeners land first
 * so our `onKeyDown` wraps rather than replaces them. dnd-kit owns Space
 * (pick up / drop); Enter is left free to open the task.
 */
export function TaskCard({
  task,
  members,
  labels,
  commentCount,
  index,
  fields,
  allMembers,
  dragEnabled,
  celebrate,
  api,
  onOpen,
}: CardProps) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: task.id,
    data: { type: 'task', status: task.status },
  })

  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState(task.title)
  const inputRef = useRef<HTMLTextAreaElement>(null)


  useEffect(() => {
    if (renaming) {
      setDraft(task.title)
      // A frame late so the textarea exists before we reach for it.
      requestAnimationFrame(() => {
        inputRef.current?.focus()
        inputRef.current?.select()
      })
    }
  }, [renaming, task.title])

  function commit() {
    const value = draft.trim()
    setRenaming(false)
    if (value && value !== task.title) api.rename(task.id, value)
  }

  /* While renaming the card gives up its drag listeners entirely. Spreading
     them onto an element that contains a focused textarea means every press of
     the space bar tries to pick the card up instead of typing a space.

     Grouped by due date there is nothing a drop could write, so the card is
     not draggable at all rather than snapping back from a silent no-op. */
  const draggable = dragEnabled && !renaming
  const dragProps = draggable ? { ...attributes, ...listeners } : {}

  return (
    <article
      ref={setNodeRef}
      className={cx('card', isDragging && 'card--ghost')}
      data-priority={task.priority}
      data-status={task.status}
      data-renaming={renaming || undefined}
      data-static={!dragEnabled || undefined}
      data-celebrate={celebrate || undefined}
      data-flip={task.id}
      style={
        {
          transform: CSS.Translate.toString(transform),
          transition,
          '--i': index,
        } as React.CSSProperties
      }
      onClick={() => {
        if (!renaming) onOpen(task.id)
      }}
      {...dragProps}
      onKeyDown={(event) => {
        if (renaming) return
        listeners?.onKeyDown?.(event)
        if (event.key === 'Enter' && !event.defaultPrevented) {
          event.preventDefault()
          onOpen(task.id)
        }
      }}
      aria-label={
        draggable
          ? `${task.title}. Priority ${task.priority}. Enter to open, space to pick up.`
          : `${task.title}. Priority ${task.priority}. Enter to open.`
      }
    >
      {renaming ? (
        <textarea
          ref={inputRef}
          className="card__rename"
          value={draft}
          rows={2}
          maxLength={200}
          aria-label={`Rename ${task.title}`}
          onClick={(e) => e.stopPropagation()}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commit}
          onKeyDown={(e) => {
            e.stopPropagation()
            if (e.key === 'Enter' && !e.shiftKey) {
              e.preventDefault()
              commit()
            } else if (e.key === 'Escape') {
              e.preventDefault()
              setRenaming(false)
            }
          }}
        />
      ) : (
        <CardActions
          task={task}
          members={allMembers}
          api={api}
          onRenameStart={() => setRenaming(true)}
        />
      )}

      <TaskFace
        task={task}
        members={members}
        labels={labels}
        commentCount={commentCount}
        fields={fields}
        onComplete={api.complete}
      />
    </article>
  )
}
