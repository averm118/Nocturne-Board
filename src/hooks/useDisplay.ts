import { useCallback, useEffect, useState } from 'react'
import { STORAGE_KEYS } from '../lib/constants'

export type GroupBy = 'status' | 'priority' | 'assignee' | 'due'
export type SortBy = 'manual' | 'priority' | 'due' | 'created'
export type Density = 'comfortable' | 'compact'

export interface CardFields {
  description: boolean
  labels: boolean
  due: boolean
  assignees: boolean
  comments: boolean
}

export interface Display {
  groupBy: GroupBy
  /** Keyed by column id. Absent means manual — Trello sorts per list, and so
   *  does this: the sort you want on Done is rarely the one you want on To Do. */
  sort: Record<string, SortBy>
  density: Density
  fields: CardFields
  collapsed: string[]
}

export const DEFAULT_DISPLAY: Display = {
  groupBy: 'status',
  sort: {},
  density: 'comfortable',
  fields: { description: true, labels: true, due: true, assignees: true, comments: true },
  collapsed: [],
}

export const SORT_LABEL: Record<SortBy, string> = {
  manual: 'Manual',
  priority: 'Priority',
  due: 'Due date',
  created: 'Newest first',
}

/**
 * How the board is *shown* — never what it contains.
 *
 * Everything here is a view overlay stored in the browser, not in the
 * database. Sorting a column by due date does not renumber a single
 * `position`, so the manual order you arranged is still underneath and comes
 * straight back when you set the column to Manual again.
 */
function read(): Display {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.display)
    if (!raw) return DEFAULT_DISPLAY
    const saved = JSON.parse(raw) as Partial<Display>
    // Merged field by field: a display saved by an older build is missing
    // whatever has been added since, and a half-populated object would render
    // an undefined density onto the board.
    return {
      ...DEFAULT_DISPLAY,
      ...saved,
      sort: { ...DEFAULT_DISPLAY.sort, ...(saved.sort ?? {}) },
      fields: { ...DEFAULT_DISPLAY.fields, ...(saved.fields ?? {}) },
      collapsed: Array.isArray(saved.collapsed) ? saved.collapsed : [],
    }
  } catch {
    return DEFAULT_DISPLAY
  }
}

export function useDisplay() {
  const [display, setDisplay] = useState<Display>(read)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.display, JSON.stringify(display))
    } catch {
      // A private window with storage disabled still gets a working board;
      // it just forgets the view between visits.
    }
  }, [display])

  const patch = useCallback(
    (next: Partial<Display>) => setDisplay((d) => ({ ...d, ...next })),
    [],
  )

  const toggleCollapsed = useCallback((id: string) => {
    setDisplay((d) => ({
      ...d,
      collapsed: d.collapsed.includes(id)
        ? d.collapsed.filter((x) => x !== id)
        : [...d.collapsed, id],
    }))
  }, [])

  const setSort = useCallback((columnId: string, sort: SortBy) => {
    setDisplay((d) => ({ ...d, sort: { ...d.sort, [columnId]: sort } }))
  }, [])

  const reset = useCallback(() => setDisplay(DEFAULT_DISPLAY), [])

  return { display, patch, toggleCollapsed, setSort, reset }
}
