import { useEffect, useRef, useState } from 'react'
import { Distribution } from './Distribution'
import type { Status, Task } from '../lib/types'
import { daysUntil, pluralize } from '../lib/utils'

export interface Stats {
  total: number
  done: number
  inFlight: number
  overdue: number
  dueToday: number
  percent: number
}

export function computeStats(tasks: Task[]): Stats {
  let done = 0
  let inFlight = 0
  let overdue = 0
  let dueToday = 0

  for (const t of tasks) {
    if (t.status === 'done') {
      done++
      continue
    }
    if (t.status === 'in_progress' || t.status === 'in_review') inFlight++
    if (t.due_date) {
      const n = daysUntil(t.due_date)
      if (n < 0) overdue++
      else if (n === 0) dueToday++
    }
  }

  return {
    total: tasks.length,
    done,
    inFlight,
    overdue,
    dueToday,
    percent: tasks.length ? Math.round((done / tasks.length) * 100) : 0,
  }
}

/** A sentence, not a stat block — the board should greet you in plain English. */
function brief(s: Stats): React.ReactNode {
  if (s.total === 0) {
    return <>An empty board. Press N — or hit the plus on any column — to write the first line.</>
  }

  const parts: React.ReactNode[] = [
    <>
      <b>{s.total}</b> {s.total === 1 ? 'task' : 'tasks'} on the board
    </>,
  ]
  if (s.inFlight > 0) parts.push(<><b>{s.inFlight}</b> in flight</>)
  if (s.done > 0) parts.push(<><b>{s.done}</b> shipped</>)

  const tail =
    s.overdue > 0 ? (
      <>
        {' '}
        <b style={{ color: 'var(--danger)' }}>{pluralize(s.overdue, 'task')}</b>{' '}
        {s.overdue === 1 ? 'is' : 'are'} past due.
      </>
    ) : s.dueToday > 0 ? (
      <>
        {' '}
        <b>{pluralize(s.dueToday, 'task')}</b> {s.dueToday === 1 ? 'lands' : 'land'} today.
      </>
    ) : s.total === s.done ? (
      <> Everything is done. Take the afternoon.</>
    ) : (
      <> Nothing overdue.</>
    )

  return (
    <>
      {parts.map((p, i) => (
        <span key={i}>
          {i > 0 && ', '}
          {p}
        </span>
      ))}
      .{tail}
    </>
  )
}

/** Counts up on mount so the numbers feel alive rather than stamped on. */
function Counter({ value }: { value: number }) {
  const [shown, setShown] = useState(value)
  const previous = useRef(value)

  useEffect(() => {
    const from = previous.current
    previous.current = value
    if (from === value) return

    const distance = Math.abs(value - from)
    const duration = Math.min(520, 140 + distance * 45)
    const start = performance.now()
    let frame = 0

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - t, 3)
      setShown(Math.round(from + (value - from) * eased))
      if (t < 1) frame = requestAnimationFrame(tick)
    }

    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [value])

  return <>{shown}</>
}

interface Props {
  stats: Stats
  mode: 'supabase' | 'sandbox'
  sessionTag: string
  /** While the board is still fetching, show placeholders — a row of zeroes
   *  would read as a real (and wrong) answer. */
  loading?: boolean
  tasks: Task[]
  onJump: (status: Status) => void
  canJump: boolean
}

/** One statistic: a numeral that counts up, or a placeholder while loading. */
function Stat({
  value,
  label,
  tone,
  unit,
  loading,
}: {
  value: number
  label: string
  tone?: 'good' | 'alert'
  unit?: string
  loading?: boolean
}) {
  return (
    <div className="pulse__stat">
      <span className="pulse__value" data-tone={loading ? undefined : tone}>
        {loading ? <span className="pulse__pending">—</span> : <Counter value={value} />}
        {unit && !loading && <small>{unit}</small>}
      </span>
      <span className="pulse__label">{label}</span>
    </div>
  )
}

/**
 * Two states in one header.
 *
 * At rest this is the editorial masthead. The moment you are actually working
 * — filtering, searching, regrouping — the shell flips `data-dense` and the
 * eyebrow, the sentence and four of the five statistics fold away, handing
 * about 135px back to the columns. Every fold is a `1fr → 0fr` grid track, so
 * nothing here carries a hard-coded height that could drift out of step with
 * the type scale.
 */
export function Masthead({
  stats,
  mode,
  sessionTag,
  loading = false,
  tasks,
  onJump,
  canJump,
}: Props) {
  return (
    <header className="masthead">
      <div className="masthead__id">
        <div className="masthead__fold">
          <div>
            <span className="masthead__eyebrow mono">
              <i className="live-dot" data-mode={mode} aria-hidden="true" />
              {mode === 'supabase' ? 'Guest session' : 'Local sandbox'}
              {!loading && (
                <>
                  {' · '}
                  <b>{sessionTag}</b>
                </>
              )}
            </span>
          </div>
        </div>

        <h1 className="masthead__title">
          Nocturne <em>Board</em>
        </h1>

        <div className="masthead__fold">
          <div>
            {loading ? (
              <p className="masthead__sub">
                <span
                  className="skeleton"
                  style={{ display: 'block', height: 12, width: '30ch' }}
                />
              </p>
            ) : (
              <p className="masthead__sub">{brief(stats)}</p>
            )}
          </div>
        </div>
      </div>

      {!loading && <Distribution tasks={tasks} onJump={onJump} canJump={canJump} />}

      <section className="pulse" aria-label="Board summary">
        <div className="pulse__row">
          {/* Folds sideways on the same principle: `1fr → 0fr` on a column
              track, leaving the completion figure as the one survivor. */}
          <div className="pulse__fold">
            <div>
              <div className="pulse__group">
                <Stat value={stats.total} label="Total" loading={loading} />

                <div className="pulse__divider" aria-hidden="true" />

                <Stat value={stats.inFlight} label="In flight" loading={loading} />
                <Stat
                  value={stats.done}
                  label="Shipped"
                  tone={stats.done > 0 ? 'good' : undefined}
                  loading={loading}
                />
                <Stat
                  value={stats.overdue}
                  label="Overdue"
                  tone={stats.overdue > 0 ? 'alert' : undefined}
                  loading={loading}
                />

                <div className="pulse__divider" aria-hidden="true" />
              </div>
            </div>
          </div>

          <Stat value={stats.percent} label="Complete" unit="%" loading={loading} />
        </div>

        <div
          className="pulse__meter"
          role="progressbar"
          aria-valuenow={loading ? undefined : stats.percent}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-busy={loading || undefined}
          aria-label="Percent complete"
        >
          <i style={{ width: loading ? 0 : `${stats.percent}%` }} />
        </div>
      </section>
    </header>
  )
}
