import type { Priority, Status } from './types'

export interface ColumnDef {
  id: Status
  title: string
  /** One-line brief shown under the column title. */
  brief: string
  /** Copy for the column when it holds nothing. */
  empty: string
  /** CSS custom-property name carrying this column's accent hue. */
  accent: string
}

export const COLUMNS: ColumnDef[] = [
  {
    id: 'todo',
    title: 'To Do',
    brief: 'Queued & unclaimed',
    empty: 'Nothing queued. A quiet backlog is a rare luxury.',
    accent: '--col-todo',
  },
  {
    id: 'in_progress',
    title: 'In Progress',
    brief: 'Actively moving',
    empty: 'No work in flight. Pull something across.',
    accent: '--col-progress',
  },
  {
    id: 'in_review',
    title: 'In Review',
    brief: 'Awaiting a second pair of eyes',
    empty: 'Nothing waiting on review.',
    accent: '--col-review',
  },
  {
    id: 'done',
    title: 'Done',
    brief: 'Shipped this cycle',
    empty: 'Nothing shipped yet. Today is still young.',
    accent: '--col-done',
  },
]

export const STATUS_LABEL: Record<Status, string> = {
  todo: 'To Do',
  in_progress: 'In Progress',
  in_review: 'In Review',
  done: 'Done',
}

/** One step to the right. `null` on Done — there is nowhere further to go. */
export const NEXT_STATUS: Record<Status, Status | null> = {
  todo: 'in_progress',
  in_progress: 'in_review',
  in_review: 'done',
  done: null,
}

export const PRIORITY_LABEL: Record<Priority, string> = {
  low: 'Low',
  normal: 'Normal',
  high: 'High',
}

export const PRIORITIES: Priority[] = ['low', 'normal', 'high']

/** Palette offered when creating a member or a label. */
export const SWATCHES = [
  '#FF6A3D',
  '#EFB661',
  '#3ECF8E',
  '#8B92F6',
  '#F2789F',
  '#5BC8E8',
  '#C9A227',
  '#9AA3B2',
] as const

export const STORAGE_KEYS = {
  theme: 'nocturne.theme',
  sandbox: 'nocturne.sandbox.v1',
  seeded: 'nocturne.seeded',
  display: 'nocturne.display.v1',
} as const
