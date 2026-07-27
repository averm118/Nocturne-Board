-- ═══════════════════════════════════════════════════════════════════════════
--  NOCTURNE · Kanban Task Board — full Supabase schema
--  Run top-to-bottom in the Supabase SQL Editor on a fresh project.
--  Safe to re-run: every statement is idempotent.
--
--  Security model
--  ──────────────
--  Every row is owned by exactly one auth user (`user_id`). Guests are real
--  auth users created via anonymous sign-in, so the same policies cover both
--  guests and any future email/OAuth users. RLS is FORCED on every table and
--  each policy is scoped `auth.uid() = user_id`, so User A can never read,
--  update or delete User B's rows — even with the anon key in the browser.
-- ═══════════════════════════════════════════════════════════════════════════

create extension if not exists pgcrypto;

-- ───────────────────────────────────────────────────────────────────────────
--  1. TABLES
-- ───────────────────────────────────────────────────────────────────────────

-- Team members the guest invents for their own board (not auth users).
create table if not exists public.members (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 60),
  role        text check (char_length(role) <= 60),
  color       text not null default '#FF6A3D' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at  timestamptz not null default now()
);

-- Custom labels / tags.
create table if not exists public.labels (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(trim(name)) between 1 and 40),
  color       text not null default '#8B92F6' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at  timestamptz not null default now(),
  unique (user_id, name)
);

-- The board itself.
create table if not exists public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(trim(title)) between 1 and 200),
  description text check (char_length(description) <= 4000),
  status      text not null default 'todo'
                check (status in ('todo', 'in_progress', 'in_review', 'done')),
  priority    text not null default 'normal'
                check (priority in ('low', 'normal', 'high')),
  due_date    date,
  -- Sparse float ordering: dropping between two cards averages their positions,
  -- so a re-order writes ONE row instead of renumbering the whole column.
  position    double precision not null default 1000,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

-- Many-to-many: a task can carry several assignees.
create table if not exists public.task_assignees (
  task_id     uuid not null references public.tasks (id)   on delete cascade,
  member_id   uuid not null references public.members (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (task_id, member_id)
);

-- Many-to-many: a task can carry several labels.
create table if not exists public.task_labels (
  task_id     uuid not null references public.tasks (id)  on delete cascade,
  label_id    uuid not null references public.labels (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (task_id, label_id)
);

-- Threaded discussion on a task.
create table if not exists public.comments (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_id   uuid references public.members (id) on delete set null,
  body        text not null check (char_length(trim(body)) between 1 and 2000),
  created_at  timestamptz not null default now()
);

-- Append-only audit trail rendered as the task timeline.
create table if not exists public.activity (
  id          uuid primary key default gen_random_uuid(),
  task_id     uuid not null references public.tasks (id) on delete cascade,
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind        text not null check (kind in (
                'created', 'moved', 'renamed', 'described', 'priority',
                'due_date', 'assigned', 'unassigned', 'labeled', 'unlabeled', 'commented'
              )),
  from_value  text,
  to_value    text,
  created_at  timestamptz not null default now()
);

-- ───────────────────────────────────────────────────────────────────────────
--  2. INDEXES — every read path is "my rows, one column, in order"
-- ───────────────────────────────────────────────────────────────────────────

create index if not exists tasks_board_idx          on public.tasks (user_id, status, position);
create index if not exists tasks_due_idx            on public.tasks (user_id, due_date) where due_date is not null;
create index if not exists members_owner_idx        on public.members (user_id, created_at);
create index if not exists labels_owner_idx         on public.labels (user_id, created_at);
create index if not exists task_assignees_owner_idx on public.task_assignees (user_id);
create index if not exists task_assignees_task_idx  on public.task_assignees (task_id);
create index if not exists task_labels_owner_idx    on public.task_labels (user_id);
create index if not exists task_labels_task_idx     on public.task_labels (task_id);
create index if not exists comments_thread_idx      on public.comments (task_id, created_at);
create index if not exists activity_thread_idx      on public.activity (task_id, created_at desc);

-- ───────────────────────────────────────────────────────────────────────────
--  3. updated_at TRIGGER
-- ───────────────────────────────────────────────────────────────────────────

create or replace function public.touch_updated_at()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists tasks_touch_updated_at on public.tasks;
create trigger tasks_touch_updated_at
  before update on public.tasks
  for each row execute function public.touch_updated_at();

-- ───────────────────────────────────────────────────────────────────────────
--  4. ROW LEVEL SECURITY
--     Enabled AND forced (forcing also blocks the table owner from bypassing).
-- ───────────────────────────────────────────────────────────────────────────

alter table public.members        enable row level security;
alter table public.labels         enable row level security;
alter table public.tasks          enable row level security;
alter table public.task_assignees enable row level security;
alter table public.task_labels    enable row level security;
alter table public.comments       enable row level security;
alter table public.activity       enable row level security;

alter table public.members        force row level security;
alter table public.labels         force row level security;
alter table public.tasks          force row level security;
alter table public.task_assignees force row level security;
alter table public.task_labels    force row level security;
alter table public.comments       force row level security;
alter table public.activity       force row level security;

-- One "owner can do everything to their own rows, and nothing else" policy per
-- table. `to authenticated` keeps unauthenticated visitors out entirely.
do $$
declare
  t text;
begin
  foreach t in array array[
    'members', 'labels', 'tasks', 'task_assignees', 'task_labels', 'comments'
  ]
  loop
    execute format('drop policy if exists %I on public.%I', t || '_owner_all', t);
    execute format($f$
      create policy %I on public.%I
        for all
        to authenticated
        using ((select auth.uid()) = user_id)
        with check ((select auth.uid()) = user_id)
    $f$, t || '_owner_all', t);
  end loop;
end;
$$;

-- `activity` is an append-only audit trail: select + insert only, so a client
-- can never rewrite history it has already written.
drop policy if exists activity_owner_all    on public.activity;
drop policy if exists activity_owner_select on public.activity;
drop policy if exists activity_owner_insert on public.activity;

create policy activity_owner_select on public.activity
  for select to authenticated using ((select auth.uid()) = user_id);

create policy activity_owner_insert on public.activity
  for insert to authenticated with check ((select auth.uid()) = user_id);

-- ───────────────────────────────────────────────────────────────────────────
--  5. REALTIME — the board reconciles itself across tabs/devices
-- ───────────────────────────────────────────────────────────────────────────

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    -- `add table` errors if the table is already a member, so guard each one.
    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'tasks'
    ) then
      alter publication supabase_realtime add table public.tasks;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'task_assignees'
    ) then
      alter publication supabase_realtime add table public.task_assignees;
    end if;

    if not exists (
      select 1 from pg_publication_tables
      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'task_labels'
    ) then
      alter publication supabase_realtime add table public.task_labels;
    end if;
  end if;
end;
$$;

-- ═══════════════════════════════════════════════════════════════════════════
--  DONE.
--  One manual step remains, in the dashboard:
--    Authentication → Sign In / Providers → enable "Anonymous sign-ins".
--  Without it the guest session cannot be created and the app will say so.
-- ═══════════════════════════════════════════════════════════════════════════
