import { STORAGE_KEYS } from './constants'
import { SEED_LABELS, SEED_MEMBERS, SEED_TASKS, seedDue } from './seed'
import type {
  Activity,
  ActivityKind,
  BoardSnapshot,
  Comment,
  DataClient,
  Label,
  Member,
  Task,
  TaskDraft,
  TaskPatch,
} from './types'
import { byPosition, uid } from './utils'

interface SandboxState {
  tasks: Task[]
  members: Member[]
  labels: Label[]
  comments: Comment[]
  activity: Activity[]
}

const empty = (): SandboxState => ({
  tasks: [],
  members: [],
  labels: [],
  comments: [],
  activity: [],
})

/**
 * A credential-free stand-in for Supabase, backed by localStorage.
 *
 * It exists so the board can be opened and evaluated the moment the repo is
 * cloned — before anyone has provisioned a project. It is deliberately NOT the
 * default: with valid env vars the app always talks to Postgres instead.
 */
class SandboxData implements DataClient {
  readonly kind = 'sandbox' as const
  private state: SandboxState = empty()
  private listeners = new Set<() => void>()

  async signIn(): Promise<string> {
    this.state = this.read()
    return 'sandbox-guest'
  }

  private read(): SandboxState {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.sandbox)
      if (!raw) return empty()
      return { ...empty(), ...(JSON.parse(raw) as Partial<SandboxState>) }
    } catch {
      return empty()
    }
  }

  private write(): void {
    try {
      localStorage.setItem(STORAGE_KEYS.sandbox, JSON.stringify(this.state))
    } catch {
      /* quota or private mode — the board still works for this session */
    }
    for (const fn of this.listeners) fn()
  }

  async loadBoard(): Promise<BoardSnapshot> {
    return {
      tasks: [...this.state.tasks].sort(byPosition),
      members: [...this.state.members],
      labels: [...this.state.labels],
    }
  }

  async seed(): Promise<void> {
    // Members and labels count as "used" too. Judging freshness on tasks alone
    // means clearing the board and reloading resurrects the whole demo set.
    if (this.state.tasks.length + this.state.members.length + this.state.labels.length > 0) return
    const now = Date.now()
    const stamp = (i: number) => new Date(now - (SEED_TASKS.length - i) * 60_000).toISOString()

    const memberIdByKey = new Map<string, string>()
    this.state.members = SEED_MEMBERS.map((m, i) => {
      const id = uid()
      memberIdByKey.set(m.key, id)
      return { id, name: m.name, role: m.role, color: m.color, created_at: stamp(i) }
    })

    const labelIdByKey = new Map<string, string>()
    this.state.labels = SEED_LABELS.map((l, i) => {
      const id = uid()
      labelIdByKey.set(l.key, id)
      return { id, name: l.name, color: l.color, created_at: stamp(i) }
    })

    const perColumn: Record<string, number> = {}
    this.state.tasks = SEED_TASKS.map((t, i) => {
      perColumn[t.status] = (perColumn[t.status] ?? 0) + 1
      const id = uid()
      this.state.activity.push({
        id: uid(),
        task_id: id,
        kind: 'created',
        from_value: null,
        to_value: null,
        created_at: stamp(i),
      })
      return {
        id,
        title: t.title,
        description: t.description ?? null,
        status: t.status,
        priority: t.priority,
        due_date: seedDue(t.due),
        position: perColumn[t.status] * 1000,
        created_at: stamp(i),
        updated_at: stamp(i),
        assignee_ids: (t.assignees ?? [])
          .map((k) => memberIdByKey.get(k))
          .filter((v): v is string => !!v),
        label_ids: (t.labels ?? []).map((k) => labelIdByKey.get(k)).filter((v): v is string => !!v),
      }
    })

    this.write()
  }

  async createTask(draft: TaskDraft, position: number): Promise<Task> {
    const now = new Date().toISOString()
    const task: Task = {
      id: uid(),
      title: draft.title.trim(),
      description: draft.description?.trim() || null,
      status: draft.status ?? 'todo',
      priority: draft.priority ?? 'normal',
      due_date: draft.due_date || null,
      position,
      created_at: now,
      updated_at: now,
      assignee_ids: draft.assignee_ids ?? [],
      label_ids: draft.label_ids ?? [],
    }
    this.state.tasks.push(task)
    this.write()
    return task
  }

  async updateTask(id: string, patch: TaskPatch): Promise<Task> {
    const index = this.state.tasks.findIndex((t) => t.id === id)
    if (index === -1) throw new Error('That task no longer exists.')
    const next = { ...this.state.tasks[index], ...patch, updated_at: new Date().toISOString() }
    this.state.tasks[index] = next
    this.write()
    return next
  }

  async deleteTask(id: string): Promise<void> {
    this.state.tasks = this.state.tasks.filter((t) => t.id !== id)
    this.state.comments = this.state.comments.filter((c) => c.task_id !== id)
    this.state.activity = this.state.activity.filter((a) => a.task_id !== id)
    this.write()
  }

  async createMember(name: string, role: string | null, color: string): Promise<Member> {
    const member: Member = {
      id: uid(),
      name: name.trim(),
      role: role?.trim() || null,
      color,
      created_at: new Date().toISOString(),
    }
    this.state.members.push(member)
    this.write()
    return member
  }

  async deleteMember(id: string): Promise<void> {
    this.state.members = this.state.members.filter((m) => m.id !== id)
    this.state.tasks = this.state.tasks.map((t) => ({
      ...t,
      assignee_ids: t.assignee_ids.filter((a) => a !== id),
    }))
    this.write()
  }

  async createLabel(name: string, color: string): Promise<Label> {
    const trimmed = name.trim()
    if (this.state.labels.some((l) => l.name.toLowerCase() === trimmed.toLowerCase())) {
      throw new Error(`You already have a "${trimmed}" label.`)
    }
    const label: Label = { id: uid(), name: trimmed, color, created_at: new Date().toISOString() }
    this.state.labels.push(label)
    this.write()
    return label
  }

  async deleteLabel(id: string): Promise<void> {
    this.state.labels = this.state.labels.filter((l) => l.id !== id)
    this.state.tasks = this.state.tasks.map((t) => ({
      ...t,
      label_ids: t.label_ids.filter((l) => l !== id),
    }))
    this.write()
  }

  async loadThread(taskId: string) {
    return {
      comments: this.state.comments
        .filter((c) => c.task_id === taskId)
        .sort((a, b) => a.created_at.localeCompare(b.created_at)),
      activity: this.state.activity
        .filter((a) => a.task_id === taskId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at)),
    }
  }

  async addComment(taskId: string, body: string, authorId: string | null): Promise<Comment> {
    const comment: Comment = {
      id: uid(),
      task_id: taskId,
      author_id: authorId,
      body: body.trim(),
      created_at: new Date().toISOString(),
    }
    this.state.comments.push(comment)
    await this.log(taskId, 'commented')
    return comment
  }

  async log(
    taskId: string,
    kind: ActivityKind,
    from: string | null = null,
    to: string | null = null,
  ): Promise<void> {
    this.state.activity.push({
      id: uid(),
      task_id: taskId,
      kind,
      from_value: from,
      to_value: to,
      created_at: new Date().toISOString(),
    })
    this.write()
  }

  subscribe(onChange: () => void): () => void {
    // Mirrors Supabase realtime across browser tabs.
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEYS.sandbox) return
      this.state = this.read()
      onChange()
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }
}

export const createSandboxData = (): DataClient => new SandboxData()
