import { useDroppable } from '@dnd-kit/core'
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable'
import { TaskCard } from './TaskCard'
import { IconInbox, IconPlus, IconSearch } from './Icons'
import type { ColumnDef } from '../lib/constants'
import type { Label, Member, Task } from '../lib/types'

interface Props {
  def: ColumnDef
  index: number
  tasks: Task[]
  /** Count before filtering, so the header can say "3 of 7". */
  totalCount: number
  filtered: boolean
  /** True when a dragged card would land here on release. */
  isDropTarget: boolean
  memberById: Map<string, Member>
  labelById: Map<string, Label>
  commentCounts: Map<string, number>
  onOpen: (id: string) => void
  onAdd: (status: ColumnDef['id']) => void
  onClearFilters: () => void
}

export function Column({
  def,
  index,
  tasks,
  totalCount,
  filtered,
  isDropTarget,
  memberById,
  labelById,
  commentCounts,
  onOpen,
  onAdd,
  onClearFilters,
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

  const ids = tasks.map((t) => t.id)
  const hiddenByFilter = filtered && tasks.length === 0 && totalCount > 0

  return (
    <section
      className="column"
      data-over={isDropTarget || undefined}
      style={
        {
          '--accent': `var(${def.accent})`,
          '--i': index,
        } as React.CSSProperties
      }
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
            className="column__add"
            onClick={() => onAdd(def.id)}
            aria-label={`Add a task to ${def.title}`}
            title={`Add to ${def.title}`}
          >
            <IconPlus size={15} />
          </button>
        </div>
        <p className="column__brief">{def.brief}</p>
        <span className="column__rule" aria-hidden="true" />
      </header>

      <div className="column__scroll" ref={setNodeRef}>
        <SortableContext items={ids} strategy={verticalListSortingStrategy}>
          {tasks.map((task, i) => (
            <TaskCard
              key={task.id}
              task={task}
              index={i}
              members={task.assignee_ids
                .map((id) => memberById.get(id))
                .filter((m): m is Member => !!m)}
              labels={task.label_ids.map((id) => labelById.get(id)).filter((l): l is Label => !!l)}
              commentCount={commentCounts.get(task.id) ?? 0}
              onOpen={onOpen}
            />
          ))}
        </SortableContext>

        {tasks.length === 0 &&
          (hiddenByFilter ? (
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
              <button onClick={() => onAdd(def.id)}>Add a task</button>
            </div>
          ))}
      </div>
    </section>
  )
}
