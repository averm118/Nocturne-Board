import { useCallback, useMemo, useRef, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  defaultDropAnimationSideEffects,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { Column } from './Column'
import { TaskFace } from './TaskCard'
import { COLUMNS, STATUS_LABEL } from '../lib/constants'
import type { Label, Member, Status, Task } from '../lib/types'
import { byPosition } from '../lib/utils'

type Grouped = Record<Status, Task[]>

interface DropTarget {
  status: Status
  /** Index in the target column *with the dragged card removed*. */
  index: number
}

interface Props {
  tasks: Task[]
  allTasks: Task[]
  filtered: boolean
  memberById: Map<string, Member>
  labelById: Map<string, Label>
  commentCounts: Map<string, number>
  onOpen: (id: string) => void
  onAdd: (status: Status) => void
  onClearFilters: () => void
  onMove: (id: string, status: Status, index: number) => void
  onInteracting: (value: boolean) => void
}

const emptyGroups = (): Grouped => ({ todo: [], in_progress: [], in_review: [], done: [] })

function group(tasks: Task[]): Grouped {
  const out = emptyGroups()
  for (const t of tasks) out[t.status]?.push(t)
  for (const key of Object.keys(out) as Status[]) out[key].sort(byPosition)
  return out
}

const dropAnimation: DropAnimation = {
  duration: 220,
  easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
  sideEffects: defaultDropAnimationSideEffects({
    styles: { active: { opacity: '0' } },
  }),
}

export function Board({
  tasks,
  allTasks,
  filtered,
  memberById,
  labelById,
  commentCounts,
  onOpen,
  onAdd,
  onClearFilters,
  onMove,
  onInteracting,
}: Props) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [target, setTarget] = useState<DropTarget | null>(null)

  // Read inside handlers without re-binding them on every render.
  const targetRef = useRef<DropTarget | null>(null)
  targetRef.current = target

  const sensors = useSensors(
    // A few pixels of slop keeps "click to open" and "drag to move" distinct.
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }),
    useSensor(KeyboardSensor, {
      coordinateGetter: sortableKeyboardCoordinates,
      // Enter stays free for opening a card; Space picks up and drops.
      keyboardCodes: { start: ['Space'], cancel: ['Escape'], end: ['Space'] },
    }),
  )

  const base = useMemo(() => group(tasks), [tasks])
  const totals = useMemo(() => {
    const counts = emptyGroups()
    for (const t of allTasks) counts[t.status]?.push(t)
    return counts
  }, [allTasks])

  const activeTask = activeId ? tasks.find((t) => t.id === activeId) ?? null : null

  /** `base`, with the dragged card lifted out and re-inserted at the live
   *  drop target — this is what makes the gap follow the pointer. */
  const columns = useMemo(() => {
    if (!activeTask || !target) return base

    const next = emptyGroups()
    for (const key of Object.keys(base) as Status[]) {
      next[key] = base[key].filter((t) => t.id !== activeTask.id)
    }
    const list = next[target.status]
    list.splice(Math.max(0, Math.min(target.index, list.length)), 0, activeTask)
    return next
  }, [base, activeTask, target])

  const handleStart = useCallback(
    (event: DragStartEvent) => {
      const id = String(event.active.id)
      setActiveId(id)
      const task = tasks.find((t) => t.id === id)
      if (task) {
        const list = base[task.status]
        setTarget({ status: task.status, index: list.findIndex((t) => t.id === id) })
      }
      onInteracting(true)
      document.body.classList.add('is-dragging')
    },
    [base, tasks, onInteracting],
  )

  const handleOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event
      if (!over) return

      const overId = String(over.id)
      const activeIdStr = String(active.id)

      // Dropped onto the column's empty area → append.
      if (overId.startsWith('col:')) {
        const status = overId.slice(4) as Status
        const list = base[status].filter((t) => t.id !== activeIdStr)
        setTarget({ status, index: list.length })
        return
      }

      const overTask = tasks.find((t) => t.id === overId)
      if (!overTask || overTask.id === activeIdStr) return

      const status = overTask.status
      const without = base[status].filter((t) => t.id !== activeIdStr)
      const overIndex = without.findIndex((t) => t.id === overId)
      if (overIndex === -1) return

      // Insert above or below the hovered card depending on which half of it
      // the dragged card's centre currently sits in.
      const dragged = active.rect.current.translated
      const below =
        dragged !== null && dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2

      setTarget({ status, index: below ? overIndex + 1 : overIndex })
    },
    [base, tasks],
  )

  const finish = useCallback(() => {
    setActiveId(null)
    setTarget(null)
    onInteracting(false)
    document.body.classList.remove('is-dragging')
  }, [onInteracting])

  const handleEnd = useCallback(
    (event: DragEndEvent) => {
      const id = String(event.active.id)
      const dropped = targetRef.current
      finish()
      if (dropped) onMove(id, dropped.status, dropped.index)
    },
    [finish, onMove],
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleStart}
      onDragOver={handleOver}
      onDragEnd={handleEnd}
      onDragCancel={finish}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${active.data.current?.title ?? 'task'}.`,
          onDragOver: () =>
            targetRef.current
              ? `Now over ${STATUS_LABEL[targetRef.current.status]}, position ${
                  targetRef.current.index + 1
                }.`
              : undefined,
          onDragEnd: () =>
            targetRef.current
              ? `Dropped in ${STATUS_LABEL[targetRef.current.status]}.`
              : 'Drop cancelled.',
          onDragCancel: () => 'Move cancelled.',
        },
      }}
    >
      <main className="board" aria-label="Task board">
        {COLUMNS.map((def, i) => (
          <Column
            key={def.id}
            def={def}
            index={i}
            tasks={columns[def.id]}
            totalCount={totals[def.id].length}
            filtered={filtered}
            isDropTarget={activeId !== null && target?.status === def.id}
            memberById={memberById}
            labelById={labelById}
            commentCounts={commentCounts}
            onOpen={onOpen}
            onAdd={onAdd}
            onClearFilters={onClearFilters}
          />
        ))}
      </main>

      <DragOverlay dropAnimation={dropAnimation} zIndex={50}>
        {activeTask && (
          <article
            className="card card--overlay"
            data-priority={activeTask.priority}
            data-status={activeTask.status}
          >
            <TaskFace
              task={activeTask}
              overlay
              members={activeTask.assignee_ids
                .map((id) => memberById.get(id))
                .filter((m): m is Member => !!m)}
              labels={activeTask.label_ids
                .map((id) => labelById.get(id))
                .filter((l): l is Label => !!l)}
              commentCount={commentCounts.get(activeTask.id) ?? 0}
            />
          </article>
        )}
      </DragOverlay>
    </DndContext>
  )
}
