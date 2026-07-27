import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { toast } from '../lib/toast'
import { DataError } from '../lib/supabaseData'
import type {
  ActivityKind,
  BoardSnapshot,
  DataClient,
  Status,
  Task,
  TaskDraft,
  TaskPatch,
} from '../lib/types'
import { byPosition, positionFor } from '../lib/utils'

/**
 * `auth` — establishing the guest session; there is nothing to frame yet.
 * `loading` — signed in, fetching the board; the shell renders around a skeleton.
 */
export type Phase = 'auth' | 'loading' | 'ready' | 'error'

export interface BoardError {
  message: string
  hint?: string
}

const EMPTY: BoardSnapshot = { tasks: [], members: [], labels: [] }

function toBoardError(e: unknown, fallback: string): BoardError {
  if (e instanceof DataError) return { message: e.message, hint: e.hint }
  if (e instanceof Error) return { message: fallback, hint: e.message }
  return { message: fallback }
}

/** Every field-level change a task edit can produce, as timeline entries. */
function diffToActivity(
  before: Task,
  patch: TaskPatch,
): Array<[ActivityKind, string | null, string | null]> {
  const out: Array<[ActivityKind, string | null, string | null]> = []

  if (patch.status !== undefined && patch.status !== before.status) {
    out.push(['moved', before.status, patch.status])
  }
  if (patch.title !== undefined && patch.title !== before.title) {
    out.push(['renamed', before.title, patch.title])
  }
  if (patch.description !== undefined && (patch.description ?? '') !== (before.description ?? '')) {
    out.push(['described', null, null])
  }
  if (patch.priority !== undefined && patch.priority !== before.priority) {
    out.push(['priority', before.priority, patch.priority])
  }
  if (patch.due_date !== undefined && (patch.due_date ?? '') !== (before.due_date ?? '')) {
    out.push(['due_date', before.due_date, patch.due_date ?? null])
  }
  if (patch.assignee_ids) {
    const now = new Set(patch.assignee_ids)
    const was = new Set(before.assignee_ids)
    for (const id of patch.assignee_ids) if (!was.has(id)) out.push(['assigned', null, id])
    for (const id of before.assignee_ids) if (!now.has(id)) out.push(['unassigned', null, id])
  }
  if (patch.label_ids) {
    const now = new Set(patch.label_ids)
    const was = new Set(before.label_ids)
    for (const id of patch.label_ids) if (!was.has(id)) out.push(['labeled', null, id])
    for (const id of before.label_ids) if (!now.has(id)) out.push(['unlabeled', null, id])
  }

  return out
}

export function useBoard(client: DataClient | null) {
  const [phase, setPhase] = useState<Phase>('auth')
  const [error, setError] = useState<BoardError | null>(null)
  const [snapshot, setSnapshot] = useState<BoardSnapshot>(EMPTY)

  /** Realtime echoes are ignored while a local write or a drag is in flight,
   *  otherwise a refetch can yank a card out from under the pointer. */
  const writesInFlight = useRef(0)
  const interacting = useRef(false)

  const refresh = useCallback(async () => {
    if (!client) return
    try {
      setSnapshot(await client.loadBoard())
    } catch (e) {
      setError(toBoardError(e, 'Could not refresh the board.'))
    }
  }, [client])

  /* ── boot ─────────────────────────────────────────────────────────────── */

  useEffect(() => {
    if (!client) return
    let cancelled = false

    ;(async () => {
      setPhase('auth')
      setError(null)
      try {
        await client.signIn()
        if (cancelled) return
        // Session in hand: frame the app and let the skeleton cover the fetch.
        setPhase('loading')
        await client.seed()
        const next = await client.loadBoard()
        if (cancelled) return
        setSnapshot(next)
        setPhase('ready')
      } catch (e) {
        if (cancelled) return
        setError(toBoardError(e, 'Could not open your board.'))
        setPhase('error')
      }
    })()

    return () => {
      cancelled = true
    }
  }, [client])

  /* ── realtime ─────────────────────────────────────────────────────────── */

  useEffect(() => {
    if (!client || phase !== 'ready') return
    let timer: number | undefined

    const unsubscribe = client.subscribe(() => {
      window.clearTimeout(timer)
      timer = window.setTimeout(() => {
        if (writesInFlight.current > 0 || interacting.current) return
        void refresh()
      }, 350)
    })

    return () => {
      window.clearTimeout(timer)
      unsubscribe()
    }
  }, [client, phase, refresh])

  const setInteracting = useCallback((value: boolean) => {
    interacting.current = value
  }, [])

  /* ── mutations ────────────────────────────────────────────────────────── */

  /** Applies `optimistic` immediately, runs `commit`, and rolls the board back
   *  to exactly what it was if the write fails. */
  const mutate = useCallback(
    async <T,>(
      optimistic: (s: BoardSnapshot) => BoardSnapshot,
      commit: () => Promise<T>,
      failure: string,
    ): Promise<T | null> => {
      let rollback: BoardSnapshot = EMPTY
      setSnapshot((s) => {
        rollback = s
        return optimistic(s)
      })

      writesInFlight.current += 1
      try {
        return await commit()
      } catch (e) {
        setSnapshot(rollback)
        const err = toBoardError(e, failure)
        toast.error(err.message, err.hint)
        return null
      } finally {
        writesInFlight.current -= 1
      }
    },
    [],
  )

  const createTask = useCallback(
    async (draft: TaskDraft): Promise<Task | null> => {
      if (!client) return null
      const status = draft.status ?? 'todo'
      const column = snapshot.tasks.filter((t) => t.status === status).sort(byPosition)
      const position = positionFor(column, column.length)

      writesInFlight.current += 1
      try {
        const task = await client.createTask(draft, position)
        setSnapshot((s) => ({ ...s, tasks: [...s.tasks, task] }))
        void client.log(task.id, 'created')
        return task
      } catch (e) {
        const err = toBoardError(e, 'Could not create that task.')
        toast.error(err.message, err.hint)
        return null
      } finally {
        writesInFlight.current -= 1
      }
    },
    [client, snapshot.tasks],
  )

  const updateTask = useCallback(
    async (id: string, patch: TaskPatch) => {
      if (!client) return
      const before = snapshot.tasks.find((t) => t.id === id)
      if (!before) return

      await mutate(
        (s) => ({
          ...s,
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        }),
        async () => {
          const saved = await client.updateTask(id, patch)
          setSnapshot((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? saved : t)) }))
          for (const [kind, from, to] of diffToActivity(before, patch)) {
            void client.log(id, kind, from, to)
          }
        },
        'Could not save that change.',
      )
    },
    [client, mutate, snapshot.tasks],
  )

  /** Drop handler: re-status and re-order in one optimistic write. */
  const moveTask = useCallback(
    async (id: string, toStatus: Status, toIndex: number) => {
      if (!client) return
      const before = snapshot.tasks.find((t) => t.id === id)
      if (!before) return

      const column = snapshot.tasks
        .filter((t) => t.status === toStatus && t.id !== id)
        .sort(byPosition)
      const index = Math.max(0, Math.min(toIndex, column.length))
      const position = positionFor(column, index)

      if (before.status === toStatus && before.position === position) return

      const patch: TaskPatch = { status: toStatus, position }

      await mutate(
        (s) => ({
          ...s,
          tasks: s.tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        }),
        async () => {
          const saved = await client.updateTask(id, patch)
          setSnapshot((s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === id ? saved : t)) }))
          if (before.status !== toStatus) void client.log(id, 'moved', before.status, toStatus)
        },
        'Could not move that task.',
      )
    },
    [client, mutate, snapshot.tasks],
  )

  const deleteTask = useCallback(
    async (id: string) => {
      if (!client) return
      await mutate(
        (s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== id) }),
        () => client.deleteTask(id),
        'Could not delete that task.',
      )
    },
    [client, mutate],
  )

  const createMember = useCallback(
    async (name: string, role: string | null, color: string) => {
      if (!client) return
      try {
        const member = await client.createMember(name, role, color)
        setSnapshot((s) => ({ ...s, members: [...s.members, member] }))
      } catch (e) {
        const err = toBoardError(e, 'Could not add that team member.')
        toast.error(err.message, err.hint)
      }
    },
    [client],
  )

  const deleteMember = useCallback(
    async (id: string) => {
      if (!client) return
      await mutate(
        (s) => ({
          ...s,
          members: s.members.filter((m) => m.id !== id),
          tasks: s.tasks.map((t) => ({
            ...t,
            assignee_ids: t.assignee_ids.filter((a) => a !== id),
          })),
        }),
        () => client.deleteMember(id),
        'Could not remove that team member.',
      )
    },
    [client, mutate],
  )

  const createLabel = useCallback(
    async (name: string, color: string) => {
      if (!client) return
      try {
        const label = await client.createLabel(name, color)
        setSnapshot((s) => ({ ...s, labels: [...s.labels, label] }))
      } catch (e) {
        const err = toBoardError(e, 'Could not create that label.')
        toast.error(err.message, err.hint)
      }
    },
    [client],
  )

  const deleteLabel = useCallback(
    async (id: string) => {
      if (!client) return
      await mutate(
        (s) => ({
          ...s,
          labels: s.labels.filter((l) => l.id !== id),
          tasks: s.tasks.map((t) => ({ ...t, label_ids: t.label_ids.filter((l) => l !== id) })),
        }),
        () => client.deleteLabel(id),
        'Could not delete that label.',
      )
    },
    [client, mutate],
  )

  const retry = useCallback(() => {
    if (!client) return
    setPhase('auth')
    setError(null)
    ;(async () => {
      try {
        await client.signIn()
        setPhase('loading')
        await client.seed()
        setSnapshot(await client.loadBoard())
        setPhase('ready')
      } catch (e) {
        setError(toBoardError(e, 'Could not open your board.'))
        setPhase('error')
      }
    })()
  }, [client])

  const memberById = useMemo(
    () => new Map(snapshot.members.map((m) => [m.id, m])),
    [snapshot.members],
  )
  const labelById = useMemo(() => new Map(snapshot.labels.map((l) => [l.id, l])), [snapshot.labels])

  return {
    phase,
    error,
    mode: client?.kind ?? 'sandbox',
    tasks: snapshot.tasks,
    members: snapshot.members,
    labels: snapshot.labels,
    memberById,
    labelById,
    setInteracting,
    retry,
    actions: {
      createTask,
      updateTask,
      moveTask,
      deleteTask,
      createMember,
      deleteMember,
      createLabel,
      deleteLabel,
    },
  }
}

export type BoardApi = ReturnType<typeof useBoard>
