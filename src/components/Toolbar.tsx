import { useCallback, useRef, useState } from 'react'
import { AvatarStack } from './Avatar'
import { DisplayMenu } from './DisplayMenu'
import { Popover } from './Popover'
import { IconChevronDown, IconCheck, IconPlus, IconSearch, IconX } from './Icons'
import type { Display } from '../hooks/useDisplay'
import { PRIORITIES, PRIORITY_LABEL } from '../lib/constants'
import type { Label, Member, Priority } from '../lib/types'

export interface Filters {
  query: string
  priorities: Priority[]
  assignees: string[]
  labels: string[]
  overdueOnly: boolean
}

export const NO_FILTERS: Filters = {
  query: '',
  priorities: [],
  assignees: [],
  labels: [],
  overdueOnly: false,
}

export const isFiltering = (f: Filters) =>
  f.query.trim() !== '' ||
  f.priorities.length > 0 ||
  f.assignees.length > 0 ||
  f.labels.length > 0 ||
  f.overdueOnly

const PRIORITY_TINT: Record<Priority, string> = {
  low: 'var(--pri-low)',
  normal: 'var(--pri-normal)',
  high: 'var(--pri-high)',
}

interface Props {
  filters: Filters
  setFilters: (next: Filters) => void
  members: Member[]
  labels: Label[]
  overdueCount: number
  searchRef: React.RefObject<HTMLInputElement | null>
  /** Drives the dense chrome — reaching for search means you are working. */
  onSearchFocus: (focused: boolean) => void
  display: Display
  onDisplayChange: (next: Partial<Display>) => void
  onNewTask: () => void
  onManageTeam: () => void
}

export function Toolbar({
  filters,
  setFilters,
  members,
  labels,
  overdueCount,
  searchRef,
  onSearchFocus,
  display,
  onDisplayChange,
  onNewTask,
  onManageTeam,
}: Props) {
  const active = isFiltering(filters)

  const toggle = <T,>(list: T[], value: T): T[] =>
    list.includes(value) ? list.filter((v) => v !== value) : [...list, value]

  return (
    <div className="toolbar">
      <div className="searchbox">
        <IconSearch size={15} />
        <input
          ref={searchRef}
          value={filters.query}
          placeholder="Filter tasks…"
          aria-label="Filter tasks by title"
          onChange={(e) => setFilters({ ...filters, query: e.target.value })}
          onFocus={() => onSearchFocus(true)}
          onBlur={() => onSearchFocus(false)}
          onKeyDown={(e) => {
            if (e.key === 'Escape') setFilters({ ...filters, query: '' })
          }}
        />
        {filters.query ? (
          <button
            className="searchbox__clear"
            onClick={() => setFilters({ ...filters, query: '' })}
            aria-label="Clear search"
          >
            <IconX size={13} />
          </button>
        ) : (
          <kbd>/</kbd>
        )}
      </div>

      <Dropdown
        label="Priority"
        count={filters.priorities.length}
        options={PRIORITIES.map((p) => ({
          id: p,
          name: PRIORITY_LABEL[p],
          tint: PRIORITY_TINT[p],
          active: filters.priorities.includes(p),
        }))}
        onToggle={(id) =>
          setFilters({ ...filters, priorities: toggle(filters.priorities, id as Priority) })
        }
      />

      <Dropdown
        label="Assignee"
        count={filters.assignees.length}
        emptyHint="No team members yet."
        options={members.map((m) => ({
          id: m.id,
          name: m.name,
          tint: m.color,
          active: filters.assignees.includes(m.id),
        }))}
        onToggle={(id) => setFilters({ ...filters, assignees: toggle(filters.assignees, id) })}
      />

      <Dropdown
        label="Label"
        count={filters.labels.length}
        emptyHint="No labels yet."
        options={labels.map((l) => ({
          id: l.id,
          name: l.name,
          tint: l.color,
          active: filters.labels.includes(l.id),
        }))}
        onToggle={(id) => setFilters({ ...filters, labels: toggle(filters.labels, id) })}
      />

      {overdueCount > 0 && (
        <button
          className="chip"
          aria-pressed={filters.overdueOnly}
          onClick={() => setFilters({ ...filters, overdueOnly: !filters.overdueOnly })}
          style={
            filters.overdueOnly
              ? undefined
              : ({ '--swatch': 'var(--danger)' } as React.CSSProperties)
          }
        >
          <span className="chip__swatch" style={{ '--swatch': 'var(--danger)' } as React.CSSProperties} />
          Overdue
          <span className="chip__count">{overdueCount}</span>
        </button>
      )}

      {active && (
        <button className="chip chip--reset" onClick={() => setFilters(NO_FILTERS)}>
          <IconX size={12} />
          Reset
        </button>
      )}

      <div className="toolbar__spacer" />

      <DisplayMenu display={display} onChange={onDisplayChange} />

      {members.length > 0 && (
        <button
          className="stack"
          onClick={onManageTeam}
          aria-label="Manage team members"
          title="Manage team"
        >
          <AvatarStack members={members} max={4} size="md" ring="var(--bg)" />
        </button>
      )}

      <button className="btn btn--primary" onClick={onNewTask}>
        <IconPlus size={15} />
        New task
      </button>
    </div>
  )
}

/* ── filter dropdown ──────────────────────────────────────────────────── */

interface Option {
  id: string
  name: string
  tint: string
  active: boolean
}

function Dropdown({
  label,
  count,
  options,
  onToggle,
  emptyHint,
}: {
  label: string
  count: number
  options: Option[]
  onToggle: (id: string) => void
  emptyHint?: string
}) {
  const [open, setOpen] = useState(false)
  const trigger = useRef<HTMLButtonElement>(null)
  const close = useCallback(() => setOpen(false), [])

  return (
    <>
      <button
        ref={trigger}
        className="chip"
        data-active={count > 0}
        aria-expanded={open}
        aria-haspopup="listbox"
        onClick={() => setOpen((o) => !o)}
      >
        {label}
        {count > 0 && <span className="chip__count">{count}</span>}
        <IconChevronDown size={13} style={{ opacity: 0.6 }} />
      </button>

      <Popover anchor={trigger} open={open} onClose={close} label={`Filter by ${label}`}>
        {options.length === 0 ? (
          <p className="pop__opt" style={{ color: 'var(--fg-4)' }}>
            {emptyHint ?? 'Nothing here yet.'}
          </p>
        ) : (
          options.map((o) => (
            <button
              key={o.id}
              className="pop__opt"
              role="option"
              aria-selected={o.active}
              onClick={() => onToggle(o.id)}
            >
              <span className="picker__dot" style={{ '--tint': o.tint } as React.CSSProperties} />
              {o.name}
              {o.active && <IconCheck size={14} />}
            </button>
          ))
        )}
      </Popover>
    </>
  )
}
