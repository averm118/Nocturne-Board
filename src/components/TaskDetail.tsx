import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Overlay } from './Modal'
import { Avatar } from './Avatar'
import {
  IconArrowRight,
  IconCalendar,
  IconCheck,
  IconCheckCircle,
  IconFlag,
  IconMessage,
  IconPlus,
  IconTag,
  IconTrash,
  IconUsers,
  IconX,
} from './Icons'
import { COLUMNS, PRIORITIES, PRIORITY_LABEL, STATUS_LABEL } from '../lib/constants'
import type {
  Activity,
  Comment,
  DataClient,
  Label,
  Member,
  Priority,
  Status,
  Task,
  TaskPatch,
} from '../lib/types'
import { addDays, dueTone, formatDue, fullTime, relativeTime, today } from '../lib/utils'

const PRIORITY_TINT: Record<Priority, string> = {
  low: 'var(--pri-low)',
  normal: 'var(--pri-normal)',
  high: 'var(--pri-high)',
}

const ACCENT: Record<Status, string> = {
  todo: 'var(--col-todo)',
  in_progress: 'var(--col-progress)',
  in_review: 'var(--col-review)',
  done: 'var(--col-done)',
}

interface Props {
  task: Task
  members: Member[]
  labels: Label[]
  memberById: Map<string, Member>
  labelById: Map<string, Label>
  client: DataClient
  onClose: () => void
  onPatch: (id: string, patch: TaskPatch) => void
  onDelete: (id: string) => void
  onCommentCount: (taskId: string, count: number) => void
}

export function TaskDetail({
  task,
  members,
  labels,
  memberById,
  labelById,
  client,
  onClose,
  onPatch,
  onDelete,
  onCommentCount,
}: Props) {
  const [comments, setComments] = useState<Comment[]>([])
  const [activity, setActivity] = useState<Activity[]>([])
  const [loading, setLoading] = useState(true)
  const [draftComment, setDraftComment] = useState('')
  const [posting, setPosting] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [title, setTitle] = useState(task.title)
  const [notes, setNotes] = useState(task.description ?? '')

  const titleRef = useRef<HTMLTextAreaElement>(null)

  // Adopt server-side edits (realtime, other tabs) unless the user is typing.
  useEffect(() => {
    if (document.activeElement !== titleRef.current) setTitle(task.title)
  }, [task.title])

  useLayoutEffect(() => {
    const el = titleRef.current
    if (!el) return
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  }, [title])

  const reload = useCallback(async () => {
    try {
      const thread = await client.loadThread(task.id)
      setComments(thread.comments)
      setActivity(thread.activity)
      onCommentCount(task.id, thread.comments.length)
    } catch {
      /* the panel still works without history */
    } finally {
      setLoading(false)
    }
  }, [client, task.id, onCommentCount])

  useEffect(() => {
    setLoading(true)
    void reload()
  }, [reload])

  const commitTitle = () => {
    const next = title.trim()
    if (!next || next === task.title) {
      setTitle(task.title)
      return
    }
    onPatch(task.id, { title: next })
    void reload()
  }

  const commitNotes = () => {
    const next = notes.trim()
    if (next === (task.description ?? '')) return
    onPatch(task.id, { description: next || null })
    void reload()
  }

  const patch = (p: TaskPatch) => {
    onPatch(task.id, p)
    // Give the write a beat to land before re-reading the timeline.
    window.setTimeout(() => void reload(), 260)
  }

  const toggleIn = (list: string[], id: string) =>
    list.includes(id) ? list.filter((x) => x !== id) : [...list, id]

  async function postComment() {
    const body = draftComment.trim()
    if (!body || posting) return
    setPosting(true)
    try {
      const me = members[0]?.id ?? null
      const comment = await client.addComment(task.id, body, me)
      setComments((c) => [...c, comment])
      onCommentCount(task.id, comments.length + 1)
      setDraftComment('')
      void reload()
    } finally {
      setPosting(false)
    }
  }

  const assignees = task.assignee_ids
    .map((id) => memberById.get(id))
    .filter((m): m is Member => !!m)
  const tags = task.label_ids.map((id) => labelById.get(id)).filter((l): l is Label => !!l)

  return (
    <Overlay className="panel" onClose={onClose} labelledBy="panel-title">
      <header className="panel__head" style={{ '--accent': ACCENT[task.status] } as React.CSSProperties}>
        <div className="panel__crumbs">
          <span className="panel__status">
            <i aria-hidden="true" />
            {STATUS_LABEL[task.status]}
          </span>
          <span className="panel__id">#{task.id.slice(0, 6)}</span>

          <div className="panel__actions">
            {confirmDelete ? (
              <>
                <button
                  className="btn btn--sm btn--danger"
                  onClick={() => {
                    onDelete(task.id)
                    onClose()
                  }}
                >
                  <IconTrash size={13} />
                  Delete for good
                </button>
                <button className="btn btn--sm btn--ghost" onClick={() => setConfirmDelete(false)}>
                  Keep
                </button>
              </>
            ) : (
              <button
                className="btn btn--ghost btn--icon btn--sm btn--danger"
                onClick={() => setConfirmDelete(true)}
                aria-label="Delete task"
                title="Delete task"
              >
                <IconTrash size={15} />
              </button>
            )}
            <button
              className="btn btn--ghost btn--icon btn--sm"
              onClick={onClose}
              aria-label="Close panel"
            >
              <IconX size={16} />
            </button>
          </div>
        </div>

        <textarea
          ref={titleRef}
          id="panel-title"
          className="panel__title"
          rows={1}
          value={title}
          maxLength={200}
          aria-label="Task title"
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitTitle}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault()
              e.currentTarget.blur()
            }
            if (e.key === 'Escape') {
              setTitle(task.title)
              e.currentTarget.blur()
            }
          }}
        />
      </header>

      <div className="panel__body">
        <div className="meta-grid">
          <span className="meta-grid__key">Status</span>
          <div className="meta-grid__val">
            <div className="status-pick" role="group" aria-label="Status">
              {COLUMNS.map((c) => (
                <button
                  key={c.id}
                  className="picker__item"
                  aria-pressed={task.status === c.id}
                  style={{ '--tint': `var(${c.accent})` } as React.CSSProperties}
                  onClick={() => task.status !== c.id && patch({ status: c.id })}
                >
                  <span className="picker__dot" />
                  {c.title}
                </button>
              ))}
            </div>
          </div>

          <span className="meta-grid__key">Priority</span>
          <div className="meta-grid__val">
            <div className="pri-pick">
              {PRIORITIES.map((p) => (
                <button
                  key={p}
                  aria-pressed={task.priority === p}
                  style={{ '--tint': PRIORITY_TINT[p] } as React.CSSProperties}
                  onClick={() => task.priority !== p && patch({ priority: p })}
                >
                  <i aria-hidden="true" />
                  {PRIORITY_LABEL[p]}
                </button>
              ))}
            </div>
          </div>

          <span className="meta-grid__key">Due</span>
          <div className="meta-grid__val" style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <input
              className="input"
              type="date"
              style={{ flex: '0 1 165px' }}
              value={task.due_date ?? ''}
              aria-label="Due date"
              onChange={(e) => patch({ due_date: e.target.value || null })}
            />
            {task.due_date ? (
              <>
                <span className="due" data-tone={task.status === 'done' ? 'later' : dueTone(task.due_date)}>
                  <IconCalendar size={11} />
                  {formatDue(task.due_date)}
                </span>
                <button
                  className="btn btn--sm btn--ghost"
                  onClick={() => patch({ due_date: null })}
                  aria-label="Clear due date"
                >
                  <IconX size={13} />
                </button>
              </>
            ) : (
              <>
                <button className="btn btn--sm" onClick={() => patch({ due_date: today() })}>
                  Today
                </button>
                <button className="btn btn--sm" onClick={() => patch({ due_date: addDays(7) })}>
                  Next week
                </button>
              </>
            )}
          </div>

          <span className="meta-grid__key">Assignees</span>
          <div className="meta-grid__val">
            <Picker
              icon={<IconUsers size={13} />}
              label="Assign"
              empty={assignees.length === 0}
              options={members.map((m) => ({
                id: m.id,
                name: m.name,
                tint: m.color,
                active: task.assignee_ids.includes(m.id),
                lead: <Avatar member={m} size="sm" ring="transparent" />,
              }))}
              onToggle={(id) => patch({ assignee_ids: toggleIn(task.assignee_ids, id) })}
              emptyHint="No team members yet."
            >
              {assignees.map((m) => (
                <button
                  key={m.id}
                  className="picker__item"
                  aria-pressed
                  style={{ '--tint': m.color } as React.CSSProperties}
                  onClick={() => patch({ assignee_ids: toggleIn(task.assignee_ids, m.id) })}
                  title={`Unassign ${m.name}`}
                >
                  <Avatar member={m} size="sm" ring="transparent" />
                  {m.name}
                </button>
              ))}
            </Picker>
          </div>

          <span className="meta-grid__key">Labels</span>
          <div className="meta-grid__val">
            <Picker
              icon={<IconTag size={13} />}
              label="Label"
              empty={tags.length === 0}
              options={labels.map((l) => ({
                id: l.id,
                name: l.name,
                tint: l.color,
                active: task.label_ids.includes(l.id),
                lead: <span className="picker__dot" style={{ '--tint': l.color } as React.CSSProperties} />,
              }))}
              onToggle={(id) => patch({ label_ids: toggleIn(task.label_ids, id) })}
              emptyHint="No labels yet."
            >
              {tags.map((l) => (
                <button
                  key={l.id}
                  className="tag"
                  style={{ '--tag': l.color } as React.CSSProperties}
                  onClick={() => patch({ label_ids: toggleIn(task.label_ids, l.id) })}
                  title={`Remove ${l.name}`}
                >
                  <i aria-hidden="true" />
                  {l.name}
                </button>
              ))}
            </Picker>
          </div>
        </div>

        <div>
          <div className="section-rule" style={{ marginBottom: 10 }}>
            <span>Notes</span>
          </div>
          <textarea
            className="notes"
            value={notes}
            maxLength={4000}
            placeholder="Add context, links, acceptance criteria…"
            aria-label="Task notes"
            onChange={(e) => setNotes(e.target.value)}
            onBlur={commitNotes}
          />
        </div>

        <div>
          <div className="section-rule" style={{ marginBottom: 12 }}>
            <span>Comments</span>
            <b>{comments.length}</b>
          </div>

          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div className="skeleton" style={{ height: 14, width: '55%' }} />
              <div className="skeleton" style={{ height: 14, width: '80%' }} />
            </div>
          ) : (
            <div className="thread">
              {comments.length === 0 && (
                <p style={{ fontSize: 'var(--step--1)', color: 'var(--fg-4)' }}>
                  No comments yet. Start the thread.
                </p>
              )}

              {comments.map((c, i) => {
                const author = c.author_id ? memberById.get(c.author_id) : undefined
                return (
                  <article key={c.id} className="comment" style={{ '--i': i } as React.CSSProperties}>
                    {author ? (
                      <Avatar member={author} size="md" ring="var(--elev-2)" />
                    ) : (
                      <span
                        className="avatar"
                        style={{ '--tint': 'var(--fg-4)', '--ring': 'var(--elev-2)' } as React.CSSProperties}
                      >
                        ?
                      </span>
                    )}
                    <div className="comment__body">
                      <div className="comment__meta">
                        <span className="comment__author">{author?.name ?? 'Guest'}</span>
                        <time className="comment__time" dateTime={c.created_at} title={fullTime(c.created_at)}>
                          {relativeTime(c.created_at)}
                        </time>
                      </div>
                      <p className="comment__text">{c.body}</p>
                    </div>
                  </article>
                )
              })}

              <div className="composer-row" style={{ marginTop: 4 }}>
                <IconMessage size={16} style={{ color: 'var(--fg-4)', marginTop: 10 }} />
                <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <textarea
                    className="textarea"
                    value={draftComment}
                    maxLength={2000}
                    placeholder="Leave a comment…  (⌘↵ to post)"
                    aria-label="New comment"
                    onChange={(e) => setDraftComment(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) void postComment()
                    }}
                  />
                  {draftComment.trim() && (
                    <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
                      <button className="btn btn--sm btn--ghost" onClick={() => setDraftComment('')}>
                        Discard
                      </button>
                      <button
                        className="btn btn--sm btn--primary"
                        disabled={posting}
                        onClick={() => void postComment()}
                      >
                        {posting ? 'Posting…' : 'Comment'}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>

        <div>
          <div className="section-rule" style={{ marginBottom: 12 }}>
            <span>Activity</span>
            <b>{activity.length}</b>
          </div>
          <Timeline entries={activity} memberById={memberById} labelById={labelById} createdAt={task.created_at} />
        </div>
      </div>
    </Overlay>
  )
}

/* ── inline multi-select popover ──────────────────────────────────────── */

interface Option {
  id: string
  name: string
  tint: string
  active: boolean
  lead: ReactNode
}

function Picker({
  icon,
  label,
  options,
  onToggle,
  children,
  empty,
  emptyHint,
}: {
  icon: ReactNode
  label: string
  options: Option[]
  onToggle: (id: string) => void
  children: ReactNode
  empty: boolean
  emptyHint: string
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e: MouseEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onDown)
    return () => document.removeEventListener('mousedown', onDown)
  }, [open])

  return (
    <div className="pop" ref={ref} style={{ display: 'flex', flexWrap: 'wrap', gap: 6, alignItems: 'center' }}>
      {children}
      <button
        className="add-btn"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="listbox"
      >
        {empty ? icon : <IconPlus size={12} />}
        {empty ? label : ''}
      </button>

      {open && (
        <div className="pop__menu" role="listbox">
          {options.length === 0 ? (
            <p className="pop__opt" style={{ color: 'var(--fg-4)' }}>
              {emptyHint}
            </p>
          ) : (
            options.map((o) => (
              <button
                key={o.id}
                className="pop__opt"
                role="option"
                aria-selected={o.active}
                aria-pressed={o.active}
                style={{ '--tint': o.tint } as React.CSSProperties}
                onClick={() => onToggle(o.id)}
              >
                {o.lead}
                {o.name}
                {o.active && <IconCheck size={14} />}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  )
}

/* ── activity timeline ────────────────────────────────────────────────── */

function Timeline({
  entries,
  memberById,
  labelById,
  createdAt,
}: {
  entries: Activity[]
  memberById: Map<string, Member>
  labelById: Map<string, Label>
  createdAt: string
}) {
  if (entries.length === 0) {
    return (
      <div className="tl">
        <span className="tl__dot" style={{ '--tint': 'var(--col-done)' } as React.CSSProperties}>
          <IconPlus size={11} />
        </span>
        <div>
          <p className="tl__text">
            <b>Task created</b>
          </p>
          <time className="tl__time" dateTime={createdAt}>
            {relativeTime(createdAt)}
          </time>
        </div>
      </div>
    )
  }

  return (
    <div className="timeline">
      {entries.map((a, i) => {
        const { icon, tint, text } = describe(a, memberById, labelById)
        return (
          <div key={a.id} className="tl" style={{ '--i': i, '--tint': tint } as React.CSSProperties}>
            <span className="tl__dot">{icon}</span>
            <div>
              <p className="tl__text">{text}</p>
              <time className="tl__time" dateTime={a.created_at} title={fullTime(a.created_at)}>
                {relativeTime(a.created_at)}
              </time>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function describe(
  a: Activity,
  memberById: Map<string, Member>,
  labelById: Map<string, Label>,
): { icon: ReactNode; tint: string; text: ReactNode } {
  const statusName = (v: string | null) => (v ? STATUS_LABEL[v as Status] ?? v : '—')
  const memberName = (v: string | null) => (v ? memberById.get(v)?.name ?? 'someone' : 'someone')
  const labelName = (v: string | null) => (v ? labelById.get(v)?.name ?? 'a label' : 'a label')

  switch (a.kind) {
    case 'created':
      return { icon: <IconPlus size={11} />, tint: 'var(--col-done)', text: <b>Task created</b> }
    case 'moved':
      return {
        icon: <IconArrowRight size={11} />,
        tint: 'var(--ember)',
        text: (
          <>
            Moved from <b>{statusName(a.from_value)}</b> to <b>{statusName(a.to_value)}</b>
          </>
        ),
      }
    case 'renamed':
      return {
        icon: <IconCheck size={11} />,
        tint: 'var(--col-review)',
        text: (
          <>
            Renamed to <b>{a.to_value}</b>
          </>
        ),
      }
    case 'described':
      return { icon: <IconCheck size={11} />, tint: 'var(--fg-3)', text: <>Notes updated</> }
    case 'priority':
      return {
        icon: <IconFlag size={11} />,
        tint: 'var(--pri-high)',
        text: (
          <>
            Priority set to <b>{PRIORITY_LABEL[a.to_value as Priority] ?? a.to_value}</b>
          </>
        ),
      }
    case 'due_date':
      return {
        icon: <IconCalendar size={11} />,
        tint: 'var(--col-progress)',
        text: a.to_value ? (
          <>
            Due <b>{formatDue(a.to_value)}</b>
          </>
        ) : (
          <>Due date cleared</>
        ),
      }
    case 'assigned':
      return {
        icon: <IconUsers size={11} />,
        tint: 'var(--col-review)',
        text: (
          <>
            Assigned <b>{memberName(a.to_value)}</b>
          </>
        ),
      }
    case 'unassigned':
      return {
        icon: <IconUsers size={11} />,
        tint: 'var(--fg-3)',
        text: (
          <>
            Unassigned <b>{memberName(a.to_value)}</b>
          </>
        ),
      }
    case 'labeled':
      return {
        icon: <IconTag size={11} />,
        tint: 'var(--col-done)',
        text: (
          <>
            Labelled <b>{labelName(a.to_value)}</b>
          </>
        ),
      }
    case 'unlabeled':
      return {
        icon: <IconTag size={11} />,
        tint: 'var(--fg-3)',
        text: (
          <>
            Removed label <b>{labelName(a.to_value)}</b>
          </>
        ),
      }
    case 'commented':
      return { icon: <IconMessage size={11} />, tint: 'var(--ember)', text: <>Comment added</> }
    default:
      return { icon: <IconCheckCircle size={11} />, tint: 'var(--fg-3)', text: <>Updated</> }
  }
}
