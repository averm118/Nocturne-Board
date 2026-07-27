import type { Priority, Task } from './types'

export const cx = (...parts: Array<string | false | null | undefined>) =>
  parts.filter(Boolean).join(' ')

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `id-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`

/* ── dates ──────────────────────────────────────────────────────────────── */

const DAY = 86_400_000

/** Local-midnight `YYYY-MM-DD`, avoiding the UTC shift `toISOString()` causes. */
export function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export const today = () => isoDate(new Date())

export function addDays(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return isoDate(d)
}

/** Whole days from today to `date`. Negative = overdue. */
export function daysUntil(date: string): number {
  const [y, m, d] = date.split('-').map(Number)
  const target = new Date(y, m - 1, d).setHours(0, 0, 0, 0)
  const now = new Date().setHours(0, 0, 0, 0)
  return Math.round((target - now) / DAY)
}

export type DueTone = 'overdue' | 'today' | 'soon' | 'later'

export function dueTone(date: string): DueTone {
  const n = daysUntil(date)
  if (n < 0) return 'overdue'
  if (n === 0) return 'today'
  if (n <= 3) return 'soon'
  return 'later'
}

export function formatDue(date: string): string {
  const n = daysUntil(date)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  if (n === -1) return 'Yesterday'
  if (n < 0) return `${Math.abs(n)}d overdue`
  if (n <= 6) return `In ${n}d`
  const [y, m, d] = date.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  const sameYear = dt.getFullYear() === new Date().getFullYear()
  return dt.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    ...(sameYear ? {} : { year: 'numeric' }),
  })
}

export function relativeTime(iso: string): string {
  const then = new Date(iso).getTime()
  const secs = Math.round((Date.now() - then) / 1000)
  if (secs < 45) return 'just now'
  const mins = Math.round(secs / 60)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  if (days < 7) return `${days}d ago`
  if (days < 35) return `${Math.round(days / 7)}w ago`
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

export function fullTime(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/* ── people ─────────────────────────────────────────────────────────────── */

export function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean)
  if (words.length === 0) return '?'
  if (words.length === 1) return words[0].slice(0, 2).toUpperCase()
  return (words[0][0] + words[words.length - 1][0]).toUpperCase()
}

/* ── ordering ───────────────────────────────────────────────────────────── */

const GAP = 1000

/**
 * Sparse float ordering. Returns the position a card should take when it lands
 * at `index` inside `column`, so a re-order is a single-row update.
 */
export function positionFor(column: Task[], index: number): number {
  const before = column[index - 1]
  const after = column[index]
  if (!before && !after) return GAP
  if (!before) return after.position - GAP
  if (!after) return before.position + GAP
  return (before.position + after.position) / 2
}

export const byPosition = (a: Task, b: Task) =>
  a.position - b.position || a.created_at.localeCompare(b.created_at)

export const PRIORITY_RANK: Record<Priority, number> = { high: 0, normal: 1, low: 2 }

/* ── misc ───────────────────────────────────────────────────────────────── */

export function pluralize(n: number, one: string, many = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`
}

export function truncate(s: string, max: number): string {
  return s.length <= max ? s : `${s.slice(0, max - 1).trimEnd()}…`
}

/** Fold a string into a stable index — used to pick a colour deterministically. */
export function hashIndex(s: string, buckets: number): number {
  let h = 0
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0
  return Math.abs(h) % buckets
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
