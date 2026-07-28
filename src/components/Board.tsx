import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  closestCorners,
  defaultDropAnimationSideEffects,
  pointerWithin,
  useSensor,
  useSensors,
  type CollisionDetection,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type DropAnimation,
} from '@dnd-kit/core'
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable'
import { Column } from './Column'
import { TaskFace } from './TaskCard'
import type { CardApi } from './CardActions'
import { PRIORITIES } from '../lib/constants'
import { buildGroups, groupKey, type GroupDef } from '../lib/grouping'
import type { Display, GroupBy, SortBy } from '../hooks/useDisplay'
import { useFlip } from '../hooks/useFlip'
import type { Label, Member, Status, Task } from '../lib/types'
import { byPosition, daysUntil } from '../lib/utils'

type Grouped = Record<string, Task[]>

interface DropTarget {
  /** A `GroupDef.id` — a status, a priority, a member id, a due bucket. */
  groupId: string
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
  onAdd: (status: Status, title?: string) => void
  onQuickAdd: (status: Status, title: string) => Promise<unknown>
  onClearFilters: () => void
  /** `groupId` is whatever the board is grouped by — App decides what it means. */
  onMove: (id: string, groupId: string, index: number) => void
  onInteracting: (value: boolean) => void
  /** Briefly lit after a jump from the distribution bar. */
  flashColumn?: Status | null
  display: Display
  onToggleCollapsed: (id: string) => void
  onSetSort: (id: string, sort: SortBy) => void
  members: Member[]
  cardApi: CardApi
}

const emptyGroups = (groups: GroupDef[]): Grouped =>
  Object.fromEntries(groups.map((g) => [g.id, [] as Task[]]))

/**
 * View-only orderings. None of these touch `position`, so the hand-arranged
 * order is still in the database and comes straight back on Manual.
 */
const COMPARE: Record<Exclude<SortBy, 'manual'>, (a: Task, b: Task) => number> = {
  // Highest first; ties fall back to the manual order rather than to whatever
  // order the array happened to arrive in.
  priority: (a, b) =>
    PRIORITIES.indexOf(b.priority) - PRIORITIES.indexOf(a.priority) || byPosition(a, b),
  // Soonest first. Undated tasks sink rather than sorting as the epoch.
  due: (a, b) => {
    if (!a.due_date && !b.due_date) return byPosition(a, b)
    if (!a.due_date) return 1
    if (!b.due_date) return -1
    return daysUntil(a.due_date) - daysUntil(b.due_date)
  },
  created: (a, b) => b.created_at.localeCompare(a.created_at),
}

function group(
  tasks: Task[],
  groups: GroupDef[],
  groupBy: GroupBy,
  sort: Display['sort'],
): Grouped {
  const out = emptyGroups(groups)
  // `?.push` matters: a task assigned to a member who has since been removed
  // has a group key with no column, and must not crash the board.
  for (const t of tasks) out[groupKey(t, groupBy)]?.push(t)
  for (const key of Object.keys(out)) {
    const mode = sort[key] ?? 'manual'
    out[key].sort(mode === 'manual' ? byPosition : COMPARE[mode])
  }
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
  onQuickAdd,
  onClearFilters,
  onMove,
  onInteracting,
  flashColumn,
  display,
  onToggleCollapsed,
  onSetSort,
  members,
  cardApi,
}: Props) {
  const [activeId, setActiveId] = useState<string | null>(null)
  const [target, setTarget] = useState<DropTarget | null>(null)
  /** The column a card has just landed in, lit for a beat. */
  const [landed, setLanded] = useState<string | null>(null)
  const landedTimer = useRef<number>(0)
  const boardRef = useRef<HTMLElement>(null)

  // Read inside handlers without re-binding them on every render.
  const targetRef = useRef<DropTarget | null>(null)
  targetRef.current = target

  useEffect(() => () => window.clearTimeout(landedTimer.current), [])

  /* Reaching Done, marked wherever it happened from — a drag, the advance
     arrow, or the ring. Tracked here rather than in the card because finishing
     a task moves it to another column, and the card component that knew its
     old status is unmounted before it could notice. */
  const seenStatus = useRef(new Map<string, Status>())
  const celebrateTimers = useRef<number[]>([])
  const [celebrating, setCelebrating] = useState<Set<string>>(new Set())

  useEffect(() => {
    const timers = celebrateTimers.current
    return () => timers.forEach(window.clearTimeout)
  }, [])

  useEffect(() => {
    const finished: string[] = []
    const seen = seenStatus.current
    const live = new Set<string>()

    for (const t of allTasks) {
      live.add(t.id)
      const before = seen.get(t.id)
      // `before === undefined` is the first paint, not a transition.
      if (before !== undefined && before !== 'done' && t.status === 'done') finished.push(t.id)
      seen.set(t.id, t.status)
    }
    for (const id of seen.keys()) if (!live.has(id)) seen.delete(id)
    if (finished.length === 0) return

    setCelebrating((s) => new Set([...s, ...finished]))

    // Deliberately not this effect's cleanup: a write settling produces a new
    // `allTasks` a moment later, which would re-run the effect, cancel the
    // pending timer, then find no transition to schedule a fresh one — and the
    // sweep would hang on the card for good.
    celebrateTimers.current.push(
      window.setTimeout(() => {
        setCelebrating((s) => {
          const next = new Set(s)
          for (const id of finished) next.delete(id)
          return next
        })
      }, 760),
    )
  }, [allTasks])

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

  /**
   * `closestCorners` measures from the dragged card's corners, and the dragged
   * card is six times wider than a collapsed 54px strip — so its corners sit
   * closer to the neighbouring column's cards than to the strip the pointer is
   * actually over, and a collapsed column can never be dropped into.
   *
   * Where the pointer is settles it, but only for the strips: everywhere else
   * corner distance is still the better answer, because it is what makes the
   * gap follow a card that is half-overlapping two others.
   */
  const collisionDetection = useCallback<CollisionDetection>(
    (args) => {
      if (display.collapsed.length > 0) {
        const strips = new Set(display.collapsed.map((id) => `col:${id}`))
        const onStrip = pointerWithin(args).filter((c) => strips.has(String(c.id)))
        if (onStrip.length > 0) return onStrip
      }
      return closestCorners(args)
    },
    [display.collapsed],
  )

  const groups = useMemo(
    () => buildGroups(display.groupBy, members),
    [display.groupBy, members],
  )
  const titleOf = useMemo(
    () => new Map(groups.map((g) => [g.id, g.title])),
    [groups],
  )
  /** Due buckets are read off a date, so there is nothing a drop could set. */
  const dragEnabled = groups.some((g) => g.droppable)

  const base = useMemo(
    () => group(tasks, groups, display.groupBy, display.sort),
    [tasks, groups, display.groupBy, display.sort],
  )
  const totals = useMemo(() => {
    const counts = emptyGroups(groups)
    for (const t of allTasks) counts[groupKey(t, display.groupBy)]?.push(t)
    return counts
  }, [allTasks, groups, display.groupBy])

  const activeTask = activeId ? tasks.find((t) => t.id === activeId) ?? null : null

  /* Filtering, regrouping and re-sorting all rearrange the same cards. Keyed
     on where every card currently sits, so any of those slides rather than
     cutting — and held off entirely mid-drag, where dnd-kit is already moving
     these elements itself. */
  const arrangement = useMemo(
    () => groups.map((g) => `${g.id}:${(base[g.id] ?? []).map((t) => t.id).join('.')}`).join('|'),
    [groups, base],
  )
  const resetFlip = useFlip(boardRef, arrangement, activeId === null)

  /** `base`, with the dragged card lifted out and re-inserted at the live
   *  drop target — this is what makes the gap follow the pointer. */
  const columns = useMemo(() => {
    if (!activeTask || !target) return base

    const next = emptyGroups(groups)
    for (const key of Object.keys(base)) {
      next[key] = base[key].filter((t) => t.id !== activeTask.id)
    }
    const list = next[target.groupId]
    if (!list) return base
    list.splice(Math.max(0, Math.min(target.index, list.length)), 0, activeTask)
    return next
  }, [base, groups, activeTask, target])

  const handleStart = useCallback(
    (event: DragStartEvent) => {
      const id = String(event.active.id)
      setActiveId(id)
      const task = tasks.find((t) => t.id === id)
      if (task) {
        const groupId = groupKey(task, display.groupBy)
        const list = base[groupId] ?? []
        setTarget({ groupId, index: list.findIndex((t) => t.id === id) })
      }
      onInteracting(true)
      document.body.classList.add('is-dragging')
    },
    [base, tasks, display.groupBy, onInteracting],
  )

  const handleOver = useCallback(
    (event: DragOverEvent) => {
      const { active, over } = event
      if (!over) return

      const overId = String(over.id)
      const activeIdStr = String(active.id)

      // Dropped onto the column's empty area → append.
      if (overId.startsWith('col:')) {
        const groupId = overId.slice(4)
        const list = (base[groupId] ?? []).filter((t) => t.id !== activeIdStr)
        setTarget({ groupId, index: list.length })
        return
      }

      const overTask = tasks.find((t) => t.id === overId)
      if (!overTask || overTask.id === activeIdStr) return

      const groupId = groupKey(overTask, display.groupBy)
      const without = (base[groupId] ?? []).filter((t) => t.id !== activeIdStr)
      const overIndex = without.findIndex((t) => t.id === overId)
      if (overIndex === -1) return

      // Insert above or below the hovered card depending on which half of it
      // the dragged card's centre currently sits in.
      const dragged = active.rect.current.translated
      const below =
        dragged !== null && dragged.top + dragged.height / 2 > over.rect.top + over.rect.height / 2

      setTarget({ groupId, index: below ? overIndex + 1 : overIndex })
    },
    [base, tasks, display.groupBy],
  )

  const finish = useCallback(() => {
    setActiveId(null)
    setTarget(null)
    onInteracting(false)
    document.body.classList.remove('is-dragging')
    // dnd-kit already flies the overlay to the drop point. Without forgetting
    // the pre-drop rects, FLIP would animate the real card along the same path
    // straight afterwards and the move would appear to happen twice.
    resetFlip()
  }, [onInteracting, resetFlip])

  const handleEnd = useCallback(
    (event: DragEndEvent) => {
      const id = String(event.active.id)
      const dropped = targetRef.current
      finish()
      if (!dropped) return

      onMove(id, dropped.groupId, dropped.index)
      setLanded(dropped.groupId)
      window.clearTimeout(landedTimer.current)
      landedTimer.current = window.setTimeout(() => setLanded(null), 700)
    },
    [finish, onMove],
  )

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={collisionDetection}
      onDragStart={handleStart}
      onDragOver={handleOver}
      onDragEnd={handleEnd}
      onDragCancel={finish}
      accessibility={{
        announcements: {
          onDragStart: ({ active }) => `Picked up ${active.data.current?.title ?? 'task'}.`,
          onDragOver: () =>
            targetRef.current
              ? `Now over ${titleOf.get(targetRef.current.groupId) ?? 'a column'}, position ${
                  targetRef.current.index + 1
                }.`
              : undefined,
          onDragEnd: () =>
            targetRef.current
              ? `Dropped in ${titleOf.get(targetRef.current.groupId) ?? 'a column'}.`
              : 'Drop cancelled.',
          onDragCancel: () => 'Move cancelled.',
        },
      }}
    >
      <main ref={boardRef} className="board" data-density={display.density} aria-label="Task board">
        {groups.map((def, i) => (
          <Column
            key={def.id}
            def={def}
            index={i}
            tasks={columns[def.id] ?? []}
            totalCount={(totals[def.id] ?? []).length}
            filtered={filtered}
            dragEnabled={dragEnabled}
            /* Adding is only offered on the status board: "add to High" would
               have to guess a status, and guessing is worse than not offering. */
            canAdd={display.groupBy === 'status'}
            isDropTarget={activeId !== null && target?.groupId === def.id}
            isFlashing={flashColumn === def.id}
            justLanded={landed === def.id}
            collapsed={display.collapsed.includes(def.id)}
            sort={display.sort[def.id] ?? 'manual'}
            fields={display.fields}
            members={members}
            cardApi={cardApi}
            celebrating={celebrating}
            onToggleCollapsed={onToggleCollapsed}
            onSetSort={onSetSort}
            memberById={memberById}
            labelById={labelById}
            commentCounts={commentCounts}
            onOpen={onOpen}
            onAdd={onAdd}
            onQuickAdd={onQuickAdd}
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
              fields={display.fields}
            />
          </article>
        )}
      </DragOverlay>
    </DndContext>
  )
}
