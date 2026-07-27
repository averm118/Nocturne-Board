export type Status = 'todo' | 'in_progress' | 'in_review' | 'done'
export type Priority = 'low' | 'normal' | 'high'

export type ActivityKind =
  | 'created'
  | 'moved'
  | 'renamed'
  | 'described'
  | 'priority'
  | 'due_date'
  | 'assigned'
  | 'unassigned'
  | 'labeled'
  | 'unlabeled'
  | 'commented'

export interface Member {
  id: string
  name: string
  role: string | null
  color: string
  created_at: string
}

export interface Label {
  id: string
  name: string
  color: string
  created_at: string
}

/** A row of `public.tasks`, hydrated with its join-table edges. */
export interface Task {
  id: string
  title: string
  description: string | null
  status: Status
  priority: Priority
  due_date: string | null
  position: number
  created_at: string
  updated_at: string
  assignee_ids: string[]
  label_ids: string[]
}

export interface Comment {
  id: string
  task_id: string
  author_id: string | null
  body: string
  created_at: string
}

export interface Activity {
  id: string
  task_id: string
  kind: ActivityKind
  from_value: string | null
  to_value: string | null
  created_at: string
}

export interface BoardSnapshot {
  tasks: Task[]
  members: Member[]
  labels: Label[]
}

export interface Thread {
  comments: Comment[]
  activity: Activity[]
}

/** Everything the composer / detail panel can send back. */
export interface TaskDraft {
  title: string
  description?: string | null
  status?: Status
  priority?: Priority
  due_date?: string | null
  assignee_ids?: string[]
  label_ids?: string[]
}

export type TaskPatch = Partial<Omit<Task, 'id' | 'created_at' | 'updated_at'>>

/**
 * The board talks to storage through this interface only. Two implementations
 * exist — Supabase (real) and a local sandbox (no credentials) — which keeps
 * every component free of persistence details.
 */
export interface DataClient {
  readonly kind: 'supabase' | 'sandbox'
  /** Resolves to the current user's id, creating a guest session if needed. */
  signIn(): Promise<string>
  loadBoard(): Promise<BoardSnapshot>
  seed(): Promise<void>

  createTask(draft: TaskDraft, position: number): Promise<Task>
  updateTask(id: string, patch: TaskPatch): Promise<Task>
  deleteTask(id: string): Promise<void>

  createMember(name: string, role: string | null, color: string): Promise<Member>
  deleteMember(id: string): Promise<void>
  createLabel(name: string, color: string): Promise<Label>
  deleteLabel(id: string): Promise<void>

  loadThread(taskId: string): Promise<Thread>
  addComment(taskId: string, body: string, authorId: string | null): Promise<Comment>
  log(taskId: string, kind: ActivityKind, from?: string | null, to?: string | null): Promise<void>

  /** Fires when another tab/device changes this user's rows. */
  subscribe(onChange: () => void): () => void
}
