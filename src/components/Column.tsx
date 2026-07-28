import { useCallback, useRef, useState } from 'react'
import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { TaskCard } from './TaskCard'
import { ColumnTail } from './ColumnTail'
import { Popover } from './Popover'
import {
  IconCheck,
  IconChevronRight,
  IconInbox,
  IconMore,
  IconPlus,
  IconSearch,
} from './Icons'
import type { CardApi } from './CardActions'
import { SORT_LABEL, type CardFields, type SortBy } from '../hooks/useDisplay'
import type { GroupDef } from '../lib/grouping'
import type { Label, Member, Status, Task } from '../lib/types'

const SORTS: SortBy[] = ['manual', 'priority', 'due', 'created']

interface Props {
  def: GroupDef
  index: number
  tasks: Task[]
  /** False when the board is grouped by something a drop cannot set. */
  dragEnabled: boolean
  /** False off the status board — see Board for why. */
  canAdd: boolean
  /** Count before filtering, so the header can say "3 of 7". */
  totalCount: number
  filtered: boolean
  /** True when a dragged card would land here on release. */
  isDropTarget: boolean
  /** Briefly lit after a jump from the distribution bar. */
  isFlashing?: boolean
  /** Briefly bloomed after a card lands here. */
  justLanded?: boolean
  collapsed: boolean
  sort: SortBy
  fields: CardFields
  members: Member[]
  cardApi: CardApi
  /** Ids of tasks that have just reached Done. */
  celebrating: Set<string>
  memberById: Map<string, Member>
  labelById: Map<string, Label>
  commentCounts: Map<string, number>
  onOpen: (id: string) => void
  onAdd: (status: Status, title?: string) => void
  onQuickAdd: (status: Status, title: string) => Promise<unknown>
  onClearFilters: () => void
  onToggleCollapsed: (id: string) => void
  onSetSort: (id: string, sort: SortBy) => void
}

export function Column({
  def,
  index,
  tasks,
  dragEnabled,
  canAdd,
  totalCount,
  filtered,
  isDropTarget,
  isFlashing,
  justLanded,
  collapsed,
  sort,
  fields,
  members,
  cardApi,
  celebrating,
  memberById,
  labelById,
  commentCounts,
  onOpen,
  onAdd,
  onQuickAdd,
  onClearFilters,
  onToggleCollapsed,
  onSetSort,
}: Props) {
  // The droppable hugs the card list rather than the whole column, so
  // collision detection stays accurate when a column is nearly empty.
  //
  // `isOver` only fires when the collision resolves to the column itself —
  // which, in a column that already holds cards, it almost never does. The
  // authoritative signal is the board's own resolved drop target, so the
  // highlight follows where the card will actually land.
  const { setNodeRef } = useDroppable({
    id: `col:${def.id}`,
    data: { type: 'column', status: def.id },
  })

  const [menuOpen, setMenuOpen] = useState(false)
  const menuTrigger = useRef<HTMLButtonElement>(null)
  const closeMenu = useCallback(() => setMenuOpen(false), [])

  const ids = tasks.map((t) => t.id)
  const hiddenByFilter = filtered && tasks.length === 0 && totalCount > 0

  if (collapsed) {
    return (
      <section
        className="column column--collapsed"
        data-col={def.id}
        data-over={isDropTarget || undefined}
        data-flash={isFlashing || undefined}
        data-landed={justLanded || undefined}
        style={{ '--col': def.accent, '--i': index } as React.CSSProperties}
        aria-label={`${def.title}, ${tasks.length} tasks, collapsed`}
      >
        {/* The droppable ref moves onto whatever is actually on screen — a
            hidden card list has a zero rect and would never win a collision,
            so a collapsed column could not be dropped into at all. */}
        <button
          ref={setNodeRef}
          className="column__strip"
          onClick={() => onToggleCollapsed(def.id)}
          aria-label={`Expand ${def.title}`}
          title={`Expand ${def.title}`}
        >
          <IconChevronRight size={15} />
          <span className="column__dot" aria-hidden="true" />
          <span className="column__vtitle">{def.title}</span>
          <span className="column__count">
            <b>{String(tasks.length).padStart(2, '0')}</b>
          </span>
        </button>
      </section>
    )
  }

  return (
    <section
      className="column"
      data-col={def.id}
      data-over={isDropTarget || undefined}
      data-flash={isFlashing || undefined}
      data-landed={justLanded || undefined}
      style={{ '--col': def.accent, '--i': index } as React.CSSProperties}
      aria-label={`${def.title}, ${tasks.length} tasks`}
    >
      <header className="column__head">
        <div className="column__top">
          <span className="column__dot" aria-hidden="true" />
          <h2 className="column__title">{def.title}</h2>
          <span className="column__count">
            <b>{String(tasks.length).padStart(2, '0')}</b>
            {filtered && totalCount !== tasks.length && `/${totalCount}`}
          </span>

          <button
            ref={menuTrigger}
            className="column__menu"
            aria-expanded={menuOpen}
            aria-haspopup="menu"
            data-active={sort !== 'manual' || undefined}
            onClick={() => setMenuOpen((o) => !o)}
            aria-label={`Options for ${def.title}`}
            title={`Options for ${def.title}`}
          >
            <IconMore size={15} />
          </button>

          {canAdd && (
            <button
              className="column__add"
              onClick={() => onAdd(def.id as Status)}
              aria-label={`Add a task to ${def.title}`}
              title={`Add to ${def.title}`}
            >
              <IconPlus size={15} />
            </button>
          )}
        </div>
        <p className="column__brief">{def.brief}</p>
        <span className="column__rule" aria-hidden="true" />
      </header>

      <Popover
        anchor={menuTrigger}
        open={menuOpen}
        onClose={closeMenu}
        align="end"
        label={`Options for ${def.title}`}
        role="menu"
      >
        <button
          className="pop__opt"
          onClick={() => {
            closeMenu()
            onToggleCollapsed(def.id)
          }}
        >
          Collapse column
        </button>

        <div className="pop__rule" role="separator" />
        <p className="pop__head">Sort this column</p>

        {SORTS.map((s) => (
          <button
            key={s}
            className="pop__opt"
            role="menuitemradio"
            aria-checked={sort === s}
            onClick={() => {
              onSetSort(def.id, s)
              closeMenu()
            }}
          >
            {SORT_LABEL[s]}
            {sort === s && <IconCheck size={14} />}
          </button>
        ))}
      </Popover>

      <div className="column__scroll" ref={setNodeRef}>
        {/* Sorting is a view overlay, so reordering by hand inside it would be
            a move you cannot see. Say so rather than letting a drag no-op. */}
        {sort !== 'manual' && (
          <p className="column__sorted">
            Sorted by {SORT_LABEL[sort].toLowerCase()}
            {dragEnabled ? ' — drag between columns still moves tasks.' : '.'}
          </p>
        )}

        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {tasks.map((task, i) => (
            <TaskCard
              key={task.id}
              task={task}
              index={i}
              fields={fields}
              dragEnabled={dragEnabled}
              celebrate={celebrating.has(task.id)}
              allMembers={members}
              api={cardApi}
              members={task.assignee_ids
                .map((id) => memberById.get(id))
                .filter((m): m is Member => !!m)}
              labels={task.label_ids.map((id) => labelById.get(id)).filter((l): l is Label => !!l)}
              commentCount={commentCounts.get(task.id) ?? 0}
              onOpen={onOpen}
            />
          ))}
        </SortableContext>

        {tasks.length === 0 ? (
          hiddenByFilter ? (
            <div className="column__empty column__empty--filtered">
              <IconSearch size={22} />
              <p>
                {totalCount} {totalCount === 1 ? 'task is' : 'tasks are'} hidden by your filters.
              </p>
              <button onClick={onClearFilters}>Clear filters</button>
            </div>
          ) : (
            <div className="column__empty">
              <IconInbox size={26} />
              <p>{def.empty}</p>
              {canAdd && <button onClick={() => onAdd(def.id as Status)}>Add a task</button>}
            </div>
          )
        ) : (
          canAdd && (
            // Only once there are cards — an empty column already says its
            // piece, and stacking two invitations says it twice.
            <ColumnTail
              status={def.id as Status}
              title={def.title}
              onQuickAdd={onQuickAdd}
              onExpand={onAdd}
            />
          )
        )}
      </div>
    </section>
  )
}
