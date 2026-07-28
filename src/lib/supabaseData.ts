import type { PostgrestError, SupabaseClient } from '@supabase/supabase-js'
import { supabase } from './supabaseClient'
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
import { byPosition } from './utils'

/** Turns a Postgrest error into something a person can act on. */
export class DataError extends Error {
  readonly hint?: string
  constructor(message: string, hint?: string) {
    super(message)
    this.name = 'DataError'
    this.hint = hint
  }
}

function explain(error: PostgrestError | Error, action: string): DataError {
  const raw = 'message' in error ? error.message : String(error)
  const code = 'code' in error ? (error as PostgrestError).code : undefined

  if (code === '42P01') {
    return new DataError(
      `The database tables are missing.`,
      'Run supabase/schema.sql in the Supabase SQL Editor, then reload.',
    )
  }
  if (code === '42501' || raw.includes('row-level security')) {
    return new DataError(
      `Row Level Security blocked this write.`,
      'Your guest session may have expired. Reload the page to get a fresh one.',
    )
  }
  if (raw.toLowerCase().includes('failed to fetch')) {
    return new DataError(
      `Could not reach Supabase.`,
      'Check your connection and that VITE_SUPABASE_URL points at a live project.',
    )
  }
  return new DataError(`Could not ${action}.`, raw)
}

interface TaskRow {
  id: string
  title: string
  description: string | null
  status: Task['status']
  priority: Task['priority']
  due_date: string | null
  position: number
  created_at: string
  updated_at: string
}

/** Talks to Postgres through PostgREST. Every query is implicitly scoped to the
 *  signed-in guest by RLS, so no client-side `.eq('user_id', …)` is required. */
class SupabaseData implements DataClient {
  readonly kind = 'supabase' as const

  constructor(private db: SupabaseClient) {}

  private get userId(): string {
    const id = this.cachedUserId
    if (!id) throw new DataError('No guest session.', 'Reload the page to sign in again.')
    return id
  }
  private cachedUserId: string | null = null

  async signIn(): Promise<string> {
    const { data: existing } = await this.db.auth.getSession()
    if (existing.session?.user) {
      this.cachedUserId = existing.session.user.id
      return this.cachedUserId
    }

    const { data, error } = await this.db.auth.signInAnonymously()
    if (error) {
      const disabled =
        error.message.toLowerCase().includes('anonymous') ||
        error.message.toLowerCase().includes('disabled')
      throw new DataError(
        disabled ? 'Anonymous sign-in is turned off for this project.' : 'Could not start a guest session.',
        disabled
          ? 'Supabase Dashboard → Authentication → Sign In / Providers → enable "Anonymous sign-ins".'
          : error.message,
      )
    }
    if (!data.user) throw new DataError('Supabase returned no guest user.')
    this.cachedUserId = data.user.id
    return this.cachedUserId
  }

  async loadBoard(): Promise<BoardSnapshot> {
    const [tasksRes, membersRes, labelsRes, assigneesRes, taskLabelsRes] = await Promise.all([
      this.db.from('tasks').select('*').order('position', { ascending: true }),
      this.db.from('members').select('*').order('created_at', { ascending: true }),
      this.db.from('labels').select('*').order('created_at', { ascending: true }),
      this.db.from('task_assignees').select('task_id, member_id'),
      this.db.from('task_labels').select('task_id, label_id'),
    ])

    const failure =
      tasksRes.error ?? membersRes.error ?? labelsRes.error ?? assigneesRes.error ?? taskLabelsRes.error
    if (failure) throw explain(failure, 'load your board')

    const assigneesByTask = new Map<string, string[]>()
    for (const row of assigneesRes.data ?? []) {
      const list = assigneesByTask.get(row.task_id) ?? []
      list.push(row.member_id)
      assigneesByTask.set(row.task_id, list)
    }

    const labelsByTask = new Map<string, string[]>()
    for (const row of taskLabelsRes.data ?? []) {
      const list = labelsByTask.get(row.task_id) ?? []
      list.push(row.label_id)
      labelsByTask.set(row.task_id, list)
    }

    const tasks: Task[] = ((tasksRes.data ?? []) as TaskRow[])
      .map((row) => ({
        ...row,
        assignee_ids: assigneesByTask.get(row.id) ?? [],
        label_ids: labelsByTask.get(row.id) ?? [],
      }))
      .sort(byPosition)

    return {
      tasks,
      members: (membersRes.data ?? []) as Member[],
      labels: (labelsRes.data ?? []) as Label[],
    }
  }

  /**
   * Populate a first-run board. No-op once the account holds anything.
   *
   * "Anything" has to mean members and labels too, not just tasks. Clearing the
   * board is a thing people do on purpose, and an empty `tasks` table is not
   * evidence of a fresh account. Re-running the inserts against a used one
   * fails loudly on `labels` (unique on user_id, name) — and quietly duplicates
   * the whole team on `members`, which carries no such constraint.
   */
  async seed(): Promise<void> {
    const [taskCount, memberCount, labelCount] = await Promise.all([
      this.db.from('tasks').select('id', { count: 'exact', head: true }),
      this.db.from('members').select('id', { count: 'exact', head: true }),
      this.db.from('labels').select('id', { count: 'exact', head: true }),
    ])
    const failure = taskCount.error ?? memberCount.error ?? labelCount.error
    if (failure) throw explain(failure, 'check your board')
    const held = (taskCount.count ?? 0) + (memberCount.count ?? 0) + (labelCount.count ?? 0)
    if (held > 0) return

    const userId = this.userId

    const { data: members, error: mErr } = await this.db
      .from('members')
      .insert(SEED_MEMBERS.map((m) => ({ user_id: userId, name: m.name, role: m.role, color: m.color })))
      .select()
    if (mErr) throw explain(mErr, 'create your team')

    const { data: labels, error: lErr } = await this.db
      .from('labels')
      .insert(SEED_LABELS.map((l) => ({ user_id: userId, name: l.name, color: l.color })))
      .select()
    if (lErr) throw explain(lErr, 'create your labels')

    const memberIdByKey = new Map(SEED_MEMBERS.map((m, i) => [m.key, (members ?? [])[i]?.id]))
    const labelIdByKey = new Map(SEED_LABELS.map((l, i) => [l.key, (labels ?? [])[i]?.id]))

    const perColumn: Record<string, number> = {}
    const { data: tasks, error: tErr } = await this.db
      .from('tasks')
      .insert(
        SEED_TASKS.map((t) => {
          perColumn[t.status] = (perColumn[t.status] ?? 0) + 1
          return {
            user_id: userId,
            title: t.title,
            description: t.description ?? null,
            status: t.status,
            priority: t.priority,
            due_date: seedDue(t.due),
            position: perColumn[t.status] * 1000,
          }
        }),
      )
      .select()
    if (tErr) throw explain(tErr, 'create your starter tasks')

    const assigneeRows: Array<{ task_id: string; member_id: string; user_id: string }> = []
    const labelRows: Array<{ task_id: string; label_id: string; user_id: string }> = []

    SEED_TASKS.forEach((seed, i) => {
      const taskId = (tasks ?? [])[i]?.id
      if (!taskId) return
      for (const key of seed.assignees ?? []) {
        const memberId = memberIdByKey.get(key)
        if (memberId) assigneeRows.push({ task_id: taskId, member_id: memberId, user_id: userId })
      }
      for (const key of seed.labels ?? []) {
        const labelId = labelIdByKey.get(key)
        if (labelId) labelRows.push({ task_id: taskId, label_id: labelId, user_id: userId })
      }
    })

    const [aErr, lbErr] = await Promise.all([
      assigneeRows.length
        ? this.db.from('task_assignees').insert(assigneeRows).then((r) => r.error)
        : Promise.resolve(null),
      labelRows.length
        ? this.db.from('task_labels').insert(labelRows).then((r) => r.error)
        : Promise.resolve(null),
    ])
    if (aErr) throw explain(aErr, 'assign your starter tasks')
    if (lbErr) throw explain(lbErr, 'label your starter tasks')

    if (tasks?.length) {
      await this.db.from('activity').insert(
        tasks.map((t) => ({ task_id: t.id, user_id: userId, kind: 'created', to_value: null })),
      )
    }
  }

  async createTask(draft: TaskDraft, position: number): Promise<Task> {
    const userId = this.userId
    const { data, error } = await this.db
      .from('tasks')
      .insert({
        user_id: userId,
        title: draft.title.trim(),
        description: draft.description?.trim() || null,
        status: draft.status ?? 'todo',
        priority: draft.priority ?? 'normal',
        due_date: draft.due_date || null,
        position,
      })
      .select()
      .single()
    if (error) throw explain(error, 'create that task')

    const row = data as TaskRow
    await this.writeEdges(row.id, draft.assignee_ids ?? [], draft.label_ids ?? [])

    return { ...row, assignee_ids: draft.assignee_ids ?? [], label_ids: draft.label_ids ?? [] }
  }

  async updateTask(id: string, patch: TaskPatch): Promise<Task> {
    const { assignee_ids, label_ids, ...columns } = patch

    let row: TaskRow
    if (Object.keys(columns).length > 0) {
      const { data, error } = await this.db
        .from('tasks')
        .update(columns)
        .eq('id', id)
        .select()
        .single()
      if (error) throw explain(error, 'save that change')
      row = data as TaskRow
    } else {
      const { data, error } = await this.db.from('tasks').select('*').eq('id', id).single()
      if (error) throw explain(error, 'save that change')
      row = data as TaskRow
    }

    if (assignee_ids || label_ids) {
      await this.writeEdges(id, assignee_ids, label_ids, true)
    }

    const [assignees, labels] = await Promise.all([
      assignee_ids
        ? Promise.resolve(assignee_ids)
        : this.db
            .from('task_assignees')
            .select('member_id')
            .eq('task_id', id)
            .then((r) => (r.data ?? []).map((x) => x.member_id as string)),
      label_ids
        ? Promise.resolve(label_ids)
        : this.db
            .from('task_labels')
            .select('label_id')
            .eq('task_id', id)
            .then((r) => (r.data ?? []).map((x) => x.label_id as string)),
    ])

    return { ...row, assignee_ids: assignees, label_ids: labels }
  }

  /** Replace a task's join rows. `clearFirst` is skipped on insert (nothing to clear). */
  private async writeEdges(
    taskId: string,
    assigneeIds?: string[],
    labelIds?: string[],
    clearFirst = false,
  ): Promise<void> {
    const userId = this.userId

    if (assigneeIds) {
      if (clearFirst) await this.db.from('task_assignees').delete().eq('task_id', taskId)
      if (assigneeIds.length) {
        const { error } = await this.db
          .from('task_assignees')
          .insert(assigneeIds.map((member_id) => ({ task_id: taskId, member_id, user_id: userId })))
        if (error) throw explain(error, 'update assignees')
      }
    }

    if (labelIds) {
      if (clearFirst) await this.db.from('task_labels').delete().eq('task_id', taskId)
      if (labelIds.length) {
        const { error } = await this.db
          .from('task_labels')
          .insert(labelIds.map((label_id) => ({ task_id: taskId, label_id, user_id: userId })))
        if (error) throw explain(error, 'update labels')
      }
    }
  }

  async deleteTask(id: string): Promise<void> {
    const { error } = await this.db.from('tasks').delete().eq('id', id)
    if (error) throw explain(error, 'delete that task')
  }

  async createMember(name: string, role: string | null, color: string): Promise<Member> {
    const { data, error } = await this.db
      .from('members')
      .insert({ user_id: this.userId, name: name.trim(), role: role?.trim() || null, color })
      .select()
      .single()
    if (error) throw explain(error, 'add that team member')
    return data as Member
  }

  async deleteMember(id: string): Promise<void> {
    const { error } = await this.db.from('members').delete().eq('id', id)
    if (error) throw explain(error, 'remove that team member')
  }

  async createLabel(name: string, color: string): Promise<Label> {
    const { data, error } = await this.db
      .from('labels')
      .insert({ user_id: this.userId, name: name.trim(), color })
      .select()
      .single()
    if (error) {
      if (error.code === '23505') throw new DataError(`You already have a "${name}" label.`)
      throw explain(error, 'create that label')
    }
    return data as Label
  }

  async deleteLabel(id: string): Promise<void> {
    const { error } = await this.db.from('labels').delete().eq('id', id)
    if (error) throw explain(error, 'delete that label')
  }

  async loadThread(taskId: string) {
    const [commentsRes, activityRes] = await Promise.all([
      this.db.from('comments').select('*').eq('task_id', taskId).order('created_at'),
      this.db
        .from('activity')
        .select('*')
        .eq('task_id', taskId)
        .order('created_at', { ascending: false })
        .limit(60),
    ])
    const failure = commentsRes.error ?? activityRes.error
    if (failure) throw explain(failure, 'load this task’s history')
    return {
      comments: (commentsRes.data ?? []) as Comment[],
      activity: (activityRes.data ?? []) as Activity[],
    }
  }

  async addComment(taskId: string, body: string, authorId: string | null): Promise<Comment> {
    const { data, error } = await this.db
      .from('comments')
      .insert({ task_id: taskId, user_id: this.userId, author_id: authorId, body: body.trim() })
      .select()
      .single()
    if (error) throw explain(error, 'post that comment')
    void this.log(taskId, 'commented')
    return data as Comment
  }

  /** Fire-and-forget: a failed audit write must never block the UI. */
  async log(
    taskId: string,
    kind: ActivityKind,
    from: string | null = null,
    to: string | null = null,
  ): Promise<void> {
    if (!this.cachedUserId) return
    await this.db
      .from('activity')
      .insert({ task_id: taskId, user_id: this.cachedUserId, kind, from_value: from, to_value: to })
  }

  subscribe(onChange: () => void): () => void {
    const channel = this.db
      .channel('nocturne-board')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'task_assignees' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'task_labels' }, onChange)
      .subscribe()

    return () => {
      void this.db.removeChannel(channel)
    }
  }
}

export const createSupabaseData = (): DataClient | null =>
  supabase ? new SupabaseData(supabase) : null
