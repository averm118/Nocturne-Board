import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Board } from './components/Board'
import { BoardSkeleton } from './components/BoardSkeleton'
import type { CardApi } from './components/CardActions'
import { CommandPalette } from './components/CommandPalette'
import { Composer } from './components/Composer'
import { BootGate, ErrorGate, SetupGate } from './components/Gate'
import { ManagePanel, type ManageTab } from './components/ManagePanel'
import { Masthead, computeStats } from './components/Masthead'
import { Rail } from './components/Rail'
import { ShaderBackground } from './components/ShaderBackground'
import { TaskDetail } from './components/TaskDetail'
import { Toasts } from './components/Toasts'
import { Toolbar, NO_FILTERS, isFiltering, type Filters } from './components/Toolbar'
import { useBoard } from './hooks/useBoard'
import { useDisplay } from './hooks/useDisplay'
import type { Theme } from './hooks/useTheme'
import { NEXT_STATUS } from './lib/constants'
import { dropPatch } from './lib/grouping'
import { createSandboxData } from './lib/sandboxData'
import { createSupabaseData } from './lib/supabaseData'
import { hasSupabaseConfig } from './lib/supabaseClient'
import type { DataClient, Status, Task, TaskDraft } from './lib/types'
import { daysUntil, hashIndex } from './lib/utils'

type Dialog =
  | { kind: 'none' }
  | { kind: 'composer'; status: Status; title?: string }
  | { kind: 'manage'; tab: ManageTab }
  | { kind: 'palette' }

function matches(task: Task, f: Filters): boolean {
  if (f.priorities.length && !f.priorities.includes(task.priority)) return false
  if (f.assignees.length && !f.assignees.some((id) => task.assignee_ids.includes(id))) return false
  if (f.labels.length && !f.labels.some((id) => task.label_ids.includes(id))) return false
  if (f.overdueOnly && !(task.due_date && task.status !== 'done' && daysUntil(task.due_date) < 0)) {
    return false
  }

  const q = f.query.trim().toLowerCase()
  if (q) {
    const haystack = `${task.title} ${task.description ?? ''}`.toLowerCase()
    if (!haystack.includes(q)) return false
  }
  return true
}

interface AppProps {
  theme: Theme
  onToggleTheme: () => void
  /** Back to the landing page. */
  onExit: () => void
}

export default function App({ theme, onToggleTheme: toggleTheme, onExit }: AppProps) {
  // `null` = we have not chosen a backend yet (the setup gate is showing).
  const [client, setClient] = useState<DataClient | null>(() =>
    hasSupabaseConfig ? createSupabaseData() : null,
  )
  const enterSandbox = useCallback(() => setClient(createSandboxData()), [])

  const board = useBoard(client)
  const { tasks, members, labels, memberById, labelById, actions, setInteracting } = board
  const { display, patch: patchDisplay, toggleCollapsed, setSort } = useDisplay()

  const [filters, setFilters] = useState<Filters>(NO_FILTERS)
  const [dialog, setDialog] = useState<Dialog>({ kind: 'none' })
  const [openTaskId, setOpenTaskId] = useState<string | null>(null)
  const [commentCounts, setCommentCounts] = useState<Map<string, number>>(new Map())
  const [searchFocused, setSearchFocused] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [flashColumn, setFlashColumn] = useState<Status | null>(null)

  const searchRef = useRef<HTMLInputElement>(null)

  const filtering = isFiltering(filters)
  const visible = useMemo(
    () => (filtering ? tasks.filter((t) => matches(t, filters)) : tasks),
    [tasks, filters, filtering],
  )

  const stats = useMemo(() => computeStats(tasks), [tasks])
  const openTask = openTaskId ? tasks.find((t) => t.id === openTaskId) ?? null : null

  /* ── dense chrome ─────────────────────────────────────────────────────
     The masthead folds down while you are working and unfolds when you stop.

     It must never change *during* a drag: dnd-kit measures every droppable
     rect at drag start, and moving the columns 135px up mid-flight sends the
     card somewhere the pointer isn't. Blurring the search box is exactly that
     hazard — clicking a card blurs the input, which would otherwise unfold the
     header a frame before the drag activates. So the value is latched for the
     duration of the drag. */
  const denseNow = filtering || searchFocused || display.collapsed.length > 0
  const denseLatch = useRef(denseNow)
  if (!dragging) denseLatch.current = denseNow
  const dense = denseLatch.current

  const handleInteracting = useCallback(
    (value: boolean) => {
      setDragging(value)
      setInteracting(value)
    },
    [setInteracting],
  )

  /** Jump from a distribution segment to the column it stands for. */
  const jumpToColumn = useCallback((status: Status) => {
    document
      .querySelector(`.column[data-col='${status}']`)
      ?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' })
    setFlashColumn(status)
    window.setTimeout(() => setFlashColumn(null), 900)
  }, [])

  // A stable, human-readable handle for this guest session.
  const sessionTag = useMemo(() => {
    const seed = tasks[0]?.id ?? members[0]?.id ?? 'nocturne'
    return ['AL', 'BR', 'CE', 'DR', 'EM', 'FL', 'GR', 'HL'][hashIndex(seed, 8)] + hashIndex(seed, 90)
  }, [tasks, members])

  const noteCommentCount = useCallback((taskId: string, count: number) => {
    setCommentCounts((prev) => {
      if (prev.get(taskId) === count) return prev
      const next = new Map(prev)
      next.set(taskId, count)
      return next
    })
  }, [])

  const closeDialog = useCallback(() => setDialog({ kind: 'none' }), [])
  const openComposer = useCallback(
    (status: Status = 'todo', title?: string) => setDialog({ kind: 'composer', status, title }),
    [],
  )
  const openManage = useCallback((tab: ManageTab) => setDialog({ kind: 'manage', tab }), [])
  const openPalette = useCallback(() => setDialog({ kind: 'palette' }), [])

  /* ── global shortcuts ─────────────────────────────────────────────────── */

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement
      const typing =
        el instanceof HTMLElement &&
        (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setDialog((d) => (d.kind === 'palette' ? { kind: 'none' } : { kind: 'palette' }))
        return
      }

      if (typing || e.metaKey || e.ctrlKey || e.altKey) return

      if (e.key === '/') {
        e.preventDefault()
        searchRef.current?.focus()
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault()
        openComposer('todo')
      } else if (e.key.toLowerCase() === 't') {
        e.preventDefault()
        toggleTheme()
      } else if (e.key === 'Escape') {
        if (openTaskId) setOpenTaskId(null)
        else if (filtering) setFilters(NO_FILTERS)
      }
    }

    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [openComposer, toggleTheme, openTaskId, filtering])

  /* ── gates ────────────────────────────────────────────────────────────── */

  if (!client) return <SetupGate onSandbox={enterSandbox} />
  if (board.phase === 'auth') return <BootGate />
  if (board.phase === 'error') {
    return (
      <ErrorGate
        message={board.error?.message ?? 'Something went wrong.'}
        hint={board.error?.hint}
        onRetry={board.retry}
        onSandbox={enterSandbox}
      />
    )
  }

  const loading = board.phase === 'loading'

  /* ── board ────────────────────────────────────────────────────────────── */

  const createTask = async (draft: TaskDraft) => actions.createTask(draft)

  // The column tail only collects a title; everything else takes its default
  // and can be filled in from the card afterwards.
  const quickAdd = async (status: Status, title: string) => actions.createTask({ title, status })

  /**
   * A drop means whatever the current grouping says it means: reordering on
   * the status board, but re-prioritising or reassigning when the columns are
   * built from those instead. `diffToActivity` in useBoard turns each of these
   * into a timeline entry without being told about grouping at all.
   */
  const handleMove = (id: string, groupId: string, index: number) => {
    if (display.groupBy === 'status') {
      actions.moveTask(id, groupId as Status, index)
      return
    }
    const patch = dropPatch(display.groupBy, groupId)
    if (patch) void actions.updateTask(id, patch)
  }

  /** What the hover cluster on a card can do without opening anything. */
  const moveToEnd = (id: string, status: Status) => {
    // `moveTask` wants the index in the destination *without* this card, which
    // for an append is simply how many are already there.
    const count = tasks.filter((t) => t.status === status && t.id !== id).length
    actions.moveTask(id, status, count)
  }

  const cardApi: CardApi = {
    advance: (task) => {
      const next = NEXT_STATUS[task.status]
      if (next) moveToEnd(task.id, next)
    },
    complete: (task) => moveToEnd(task.id, 'done'),
    setPriority: (id, priority) => void actions.updateTask(id, { priority }),
    setAssignees: (id, assignee_ids) => void actions.updateTask(id, { assignee_ids }),
    rename: (id, title) => void actions.updateTask(id, { title }),
  }

  return (
    <div className="shell" data-dense={dense || undefined}>
      <ShaderBackground theme={theme} />

      <Rail
        theme={theme}
        sessionTag={sessionTag}
        onToggleTheme={toggleTheme}
        onSearch={openPalette}
        onManage={openManage}
        onExit={onExit}
      />

      <div className="stage">
        <Masthead
          stats={stats}
          mode={board.mode}
          sessionTag={sessionTag}
          loading={loading}
          tasks={tasks}
          onJump={jumpToColumn}
          canJump={display.groupBy === 'status'}
        />

        <Toolbar
          filters={filters}
          setFilters={setFilters}
          members={members}
          labels={labels}
          overdueCount={stats.overdue}
          searchRef={searchRef}
          onSearchFocus={setSearchFocused}
          display={display}
          onDisplayChange={patchDisplay}
          onNewTask={() => openComposer('todo')}
          onManageTeam={() => openManage('team')}
        />

        {loading ? (
          <BoardSkeleton />
        ) : (
          <Board
            tasks={visible}
            allTasks={tasks}
            filtered={filtering}
            memberById={memberById}
            labelById={labelById}
            commentCounts={commentCounts}
            onOpen={setOpenTaskId}
            onAdd={openComposer}
            onQuickAdd={quickAdd}
            onClearFilters={() => setFilters(NO_FILTERS)}
            onMove={handleMove}
            onInteracting={handleInteracting}
            flashColumn={flashColumn}
            display={display}
            onToggleCollapsed={toggleCollapsed}
            onSetSort={setSort}
            members={members}
            cardApi={cardApi}
          />
        )}
      </div>

      {dialog.kind === 'composer' && (
        <Composer
          status={dialog.status}
          initialTitle={dialog.title}
          members={members}
          labels={labels}
          onClose={closeDialog}
          onCreate={createTask}
        />
      )}

      {dialog.kind === 'manage' && (
        <ManagePanel
          tab={dialog.tab}
          members={members}
          labels={labels}
          tasks={tasks}
          onClose={closeDialog}
          onAddMember={actions.createMember}
          onRemoveMember={actions.deleteMember}
          onAddLabel={actions.createLabel}
          onRemoveLabel={actions.deleteLabel}
        />
      )}

      {dialog.kind === 'palette' && (
        <CommandPalette
          tasks={tasks}
          theme={theme}
          onClose={closeDialog}
          onOpenTask={setOpenTaskId}
          onNewTask={openComposer}
          onManage={openManage}
          onToggleTheme={toggleTheme}
        />
      )}

      {openTask && client && (
        <TaskDetail
          key={openTask.id}
          task={openTask}
          members={members}
          labels={labels}
          memberById={memberById}
          labelById={labelById}
          client={client}
          onClose={() => setOpenTaskId(null)}
          onPatch={actions.updateTask}
          onDelete={actions.deleteTask}
          onCommentCount={noteCommentCount}
        />
      )}

      <Toasts />
    </div>
  )
}
