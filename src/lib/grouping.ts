import { COLUMNS, PRIORITY_LABEL } from './constants'
import type { GroupBy } from '../hooks/useDisplay'
import type { Member, Priority, Task } from './types'
import { daysUntil } from './utils'

/**
 * A column, whatever the board is currently grouped by.
 *
 * `ColumnDef` describes the four fixed status columns; this describes any
 * column the Display menu can conjure — one per priority, per teammate, per
 * due-date bucket. The board renders these and knows nothing about which
 * dimension produced them.
 */
export interface GroupDef {
  id: string
  title: string
  /** One-line brief under the title. */
  brief: string
  /** Copy for the column when it holds nothing. */
  empty: string
  /** A complete CSS colour — `var(--token)` for built-ins, a hex for members. */
  accent: string
  /**
   * False where the column is derived rather than stored. You cannot drag a
   * task into "Later": that would mean inventing a date nobody chose.
   */
  droppable: boolean
}

const UNASSIGNED = 'unassigned'
const NO_DATE = 'no-date'

const PRIORITY_ORDER: Priority[] = ['high', 'normal', 'low']

const PRIORITY_ACCENT: Record<Priority, string> = {
  high: 'var(--pri-high)',
  normal: 'var(--pri-normal)',
  low: 'var(--pri-low)',
}

const DUE_BUCKETS: GroupDef[] = [
  {
    id: 'past',
    title: 'Past due',
    brief: 'The date has already gone',
    empty: 'Nothing has slipped.',
    accent: 'var(--danger)',
    droppable: false,
  },
  {
    id: 'today',
    title: 'Today',
    brief: 'Lands before the day is out',
    empty: 'Nothing due today.',
    accent: 'var(--col-progress)',
    droppable: false,
  },
  {
    id: 'week',
    title: 'This week',
    brief: 'Within the next seven days',
    empty: 'The week ahead is clear.',
    accent: 'var(--col-review)',
    droppable: false,
  },
  {
    id: 'later',
    title: 'Later',
    brief: 'More than a week out',
    empty: 'Nothing scheduled that far ahead.',
    accent: 'var(--col-done)',
    droppable: false,
  },
  {
    id: NO_DATE,
    title: 'No date',
    brief: 'Undated work',
    empty: 'Everything has a date on it.',
    accent: 'var(--col-todo)',
    droppable: false,
  },
]

/**
 * Which column a task belongs to.
 *
 * A task with several assignees sits under the first of them rather than
 * appearing in every column at once — one card, one place, so a drag still has
 * an unambiguous meaning.
 *
 * Due buckets are read straight off the date with no exception for Done. "Past
 * due" is a statement about the date, not a complaint about the task, and one
 * rule with no exceptions is far easier to trust than four.
 */
export function groupKey(task: Task, groupBy: GroupBy): string {
  switch (groupBy) {
    case 'status':
      return task.status
    case 'priority':
      return task.priority
    case 'assignee':
      return task.assignee_ids[0] ?? UNASSIGNED
    case 'due': {
      if (!task.due_date) return NO_DATE
      const n = daysUntil(task.due_date)
      if (n < 0) return 'past'
      if (n === 0) return 'today'
      return n <= 7 ? 'week' : 'later'
    }
  }
}

export function buildGroups(groupBy: GroupBy, members: Member[]): GroupDef[] {
  switch (groupBy) {
    case 'status':
      return COLUMNS.map((c) => ({
        id: c.id,
        title: c.title,
        brief: c.brief,
        empty: c.empty,
        accent: `var(${c.accent})`,
        droppable: true,
      }))

    case 'priority':
      return PRIORITY_ORDER.map((p) => ({
        id: p,
        title: PRIORITY_LABEL[p],
        brief:
          p === 'high'
            ? 'Needs attention first'
            : p === 'normal'
              ? 'The steady middle'
              : 'Whenever there is room',
        empty: `Nothing at ${PRIORITY_LABEL[p].toLowerCase()} priority.`,
        accent: PRIORITY_ACCENT[p],
        droppable: true,
      }))

    case 'assignee':
      return [
        ...members.map((m) => {
          const first = m.name.split(' ')[0]
          return {
            id: m.id,
            title: m.name,
            brief: m.role ?? 'On the team',
            // The seeded board calls its owner "You", and "Nothing on You's
            // plate" is not a sentence anyone would write.
            empty:
              first.toLowerCase() === 'you'
                ? 'Nothing on your plate.'
                : `Nothing on ${first}'s plate.`,
            accent: m.color,
            droppable: true,
          }
        }),
        {
          id: UNASSIGNED,
          title: 'Unassigned',
          brief: 'Waiting for someone to claim it',
          empty: 'Everything has an owner.',
          accent: 'var(--fg-4)',
          droppable: true,
        },
      ]

    case 'due':
      return DUE_BUCKETS
  }
}

/** What a drop onto `groupId` should change about the task. */
export function dropPatch(
  groupBy: GroupBy,
  groupId: string,
): { priority?: Priority; assignee_ids?: string[] } | null {
  switch (groupBy) {
    case 'priority':
      return { priority: groupId as Priority }
    case 'assignee':
      return { assignee_ids: groupId === UNASSIGNED ? [] : [groupId] }
    default:
      return null
  }
}
