# Nocturne — Kanban Task Board

**Next Play Games · Software Development Internship Assessment**

> **Before you submit:** fill in the three bracketed fields below, export this file to PDF, and
> rename it `firstname_lastname_task_manager_assessment.pdf`.

| | |
|---|---|
| **Name** | `[your name]` |
| **Live app** | `[https://your-app.vercel.app]` — landing at `/`, board at `/board` |
| **Repository** | `[https://github.com/you/nocturne-board]` |
| **Stack** | React 19 · TypeScript · Vite · Supabase (Postgres + Auth + Realtime) · dnd-kit · paper-design shaders |

---

## 1. Overview

Nocturne is a Kanban board for a small team. You land on it with no signup — an anonymous Supabase
guest session is created on first launch — and get four columns (**To Do → In Progress → In Review →
Done**) you can drag work across. Tasks carry a description, priority, due date, several assignees
and several labels; each one opens a detail panel with a comment thread and an activity timeline
that writes itself.

Everything persists in Postgres. Row Level Security is enabled *and forced* on all seven tables, so
one guest can never see or touch another's rows even though the browser holds a public API key.

### Design decisions

**A point of view, not a template.** The brief asked for something that doesn't look like a generic
todo list, so the board commits to a direction — **liquid-glass panes floating over an animated
two-colour dither field**. Dark is hot pink ink on true black; light is electric blue ink on
near-white. Nothing in the interface is a solid fill.

**The field.** A `Dithering` shader from `@paper-design/shaders-react` — a `warp` pattern rendered
through a 4×4 Bayer matrix, drifting at `speed: 0.1`. It is fixed behind everything, takes no
pointer events, caps itself at ~2.1 M fragments so a 4K display doesn't pay 4× for a background,
holds still under `prefers-reduced-motion`, and falls back to a static gradient in the same two
colours when WebGL is unavailable. A veil sits between the field and the app — denser at the edges,
thinner through the middle — so the pattern reads as texture rather than as noise competing with the
tasks. The light veil is deliberately thinner than the dark one, because blue-on-white is inherently
lower contrast than pink-on-black and would otherwise disappear.

**The glass recipe.** Every pane is the same four ingredients: a translucent fill, a
`backdrop-filter` blur with a saturation boost, a bright specular rim along the top inner edge with
a soft shade along the bottom, and an outer drop shadow to lift it off the field. Only columns, bars
and overlays pay for a `backdrop-filter` — cards are frosted chips resting on the column's
already-blurred pane — which keeps the blur count to roughly eight elements instead of thirty. A
`@supports not (backdrop-filter: …)` block swaps in an opaque tint so text never lands on raw
pattern.

**Three typographic voices, none of them Inter.** *Instrument Serif* is the display voice (masthead,
panel titles, empty states, numerals). *Manrope* is the interface voice. *JetBrains Mono* is the
signal voice — counts, keycaps, timestamps, uppercase micro-labels. Giving each job its own typeface
is what makes the hierarchy legible without heavy borders or boxes.

**Colour carries meaning, never decoration.** One accent per theme (`#FF66CC` pink / `#1A5FE6` blue)
for every call to action. Four column hues — blue-slate, amber, violet, aqua — that mean status and
nothing else. Three priority tints, shown as a spine down the left edge of each card so you can read
the urgency of a whole column at a glance.

Each card also carries a soft diagonal wash of its own status hue, layered *over* the translucent
fill as a `background-image` rather than mixed into it, so the dither field still reads through the
glass instead of being painted away. Wash strength is tuned per theme (`20%` dark, `13%` light) —
the dark hues are pastels on near-black and need more to register, the light hues are saturated
against a white card and would otherwise read as solid colour.

**The drag is the product.** Mid-drag, the destination column lights *from within* in its own hue, a
dashed ghost slot opens exactly where the card will land, and the card under the pointer tilts 2.2°,
lifts on a heavy shadow, and carries its own blur — there is no pane beneath it to do that work. The
card commits optimistically on drop and rolls back visibly if the write fails.

**States are designed, not defaulted.** A skeleton board that matches the real board's rhythm so
nothing shifts when data lands. A different empty-state sentence for every column — and a different
one again when a *filter* is what emptied it. Errors name the actual cause: a missing table, a
disabled auth provider and a dead connection each get their own message and their own fix.

**Two themes, both fully designed.** Not a palette inversion — the veil density, the glass tints and
the rim brightness are all tuned separately per theme. The theme is resolved by an inline script
before first paint, so there is never a flash.

---

## 2. Feature coverage

### Required

- **Kanban board** with the four specified columns.
- **Drag and drop** by pointer, touch and keyboard — cross-column *and* within-column re-ordering,
  with a live drop preview. Status updates on drop.
- **Supabase persistence** for tasks, members, labels, comments and activity.
- **Anonymous guest accounts** created automatically on first launch; every row is stamped with the
  guest's `user_id`.
- **RLS enabled** — User A sees only User A's tasks.
- **Create tasks** with title, description, column, priority, due date, assignees and labels.
- **Loading, empty and error states** throughout.
- **Responsive** — snap-scrolling columns, a slide-up detail sheet, and a rail that becomes a top
  bar on mobile.

### Advanced — all seven implemented

**1. Team members & assignees.** Create members with a name, optional role and a colour from a
fixed palette. Members are stored in a `members` table; assignment is a `task_assignees` join table,
so a task can carry several. Avatars derive initials from the name, stack with a negative margin on
the card, and collapse to `+N` past three. The roster panel shows how many tasks each member is on.

**2. Task comments.** The detail panel holds a thread ordered oldest-first with relative timestamps
(`4m ago`, hover for the exact time). Comments live in their own `comments` table with an
`author_id` referencing a member. `⌘↵` posts. The count appears back on the card.

**3. Activity log.** An append-only `activity` table rendered as a connected timeline inside the
detail panel — *"Moved from To Do → In Progress · 2 hours ago"*. The clever part is that **no caller
has to remember to log anything**: `diffToActivity()` in `useBoard.ts` compares the task before an
edit against the patch and emits the right entries automatically, so renames, status moves, priority
and date changes, and every assignment and label change are all captured by construction. The table
has *select and insert* policies only — no update, no delete — so a client can never rewrite history
it has already written.

**4. Labels / tags.** Create labels with a name and colour (unique per user, enforced by a
constraint). Apply many per task via a `task_labels` join table. Labels render as tinted chips on
the card and filter the board from the toolbar.

**5. Due-date indicators.** Cards read `Yesterday`, `Today`, `Tomorrow`, `In 3d` or `4d overdue`,
tinted by urgency — red overdue, ember today, gold soon. Overdue badges carry a pulsing dot, which
switches off the moment a task reaches Done, because completed work should not keep shouting about a
date that has passed. Date maths is done in local time to avoid the classic `toISOString()`
off-by-one.

**6. Search & filtering.** A filter box matches title *and* description. Dropdown filters for
priority, assignee and label, plus a one-click overdue toggle that only appears when something is
overdue. Filters compose; column headers switch to `3/7` to show what's hidden; each column offers a
one-click way back. A **⌘K command palette** searches tasks and jumps to actions, with arrow-key
navigation.

**7. Board summary.** A pulse panel in the masthead: total, in flight, shipped, overdue, and percent
complete over a gradient meter. Numbers count up rather than snapping. Beneath the title, a
plain-English sentence changes with the board — *"9 tasks on the board, 4 in flight, 2 shipped. 1
task is past due."* — including *"Everything is done. Take the afternoon."*

---

## 3. Database schema

Seven tables, all owned by `auth.users`. The complete, idempotent, runnable script — indexes,
trigger, policies and realtime setup — is `supabase/schema.sql` in the repository. The essential DDL:

```sql
create extension if not exists pgcrypto;

create table public.members (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 60),
  role       text check (char_length(role) <= 60),
  color      text not null default '#FF6A3D' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now()
);

create table public.labels (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(trim(name)) between 1 and 40),
  color      text not null default '#8B92F6' check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at timestamptz not null default now(),
  unique (user_id, name)
);

create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title       text not null check (char_length(trim(title)) between 1 and 200),
  description text check (char_length(description) <= 4000),
  status      text not null default 'todo'
                check (status in ('todo','in_progress','in_review','done')),
  priority    text not null default 'normal'
                check (priority in ('low','normal','high')),
  due_date    date,
  position    double precision not null default 1000,  -- sparse float ordering
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.task_assignees (
  task_id    uuid not null references public.tasks (id)   on delete cascade,
  member_id  uuid not null references public.members (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, member_id)
);

create table public.task_labels (
  task_id    uuid not null references public.tasks (id)  on delete cascade,
  label_id   uuid not null references public.labels (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (task_id, label_id)
);

create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  author_id  uuid references public.members (id) on delete set null,
  body       text not null check (char_length(trim(body)) between 1 and 2000),
  created_at timestamptz not null default now()
);

create table public.activity (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  kind       text not null check (kind in ('created','moved','renamed','described','priority',
                'due_date','assigned','unassigned','labeled','unlabeled','commented')),
  from_value text,
  to_value   text,
  created_at timestamptz not null default now()
);
```

**Indexes.** `tasks (user_id, status, position)` covers the board read exactly; plus a partial index
on `due_date`, owner indexes on every table, and thread indexes on `comments (task_id, created_at)`
and `activity (task_id, created_at desc)`.

**Trigger.** `tasks_touch_updated_at` maintains `updated_at` on every update.

**Row Level Security.** Enabled *and forced* on all seven tables — forcing it means even the table
owner cannot bypass a policy. Six tables get one policy:

```sql
create policy tasks_owner_all on public.tasks
  for all to authenticated
  using       ((select auth.uid()) = user_id)
  with check  ((select auth.uid()) = user_id);
```

`using` blocks reading someone else's rows; `with check` blocks writing a row you wouldn't be
allowed to read — including re-assigning `user_id` on update. `to authenticated` keeps
unauthenticated visitors out entirely. The join tables carry their own `user_id` so the same single
predicate covers them. `activity` instead gets **select + insert only**, making it a genuine
append-only audit trail.

**Realtime.** `tasks`, `task_assignees` and `task_labels` are added to the `supabase_realtime`
publication, so a board open in two tabs reconciles itself.

### Why `position` is a float

Dropping a card between two others averages their positions, so a re-order writes **one row**
instead of renumbering the whole column. Gaps start at 1000 and halve. The maths is unit-tested,
including twelve successive inserts into the same slot.

---

## 4. Running it locally

```bash
git clone [your repo url]
cd nocturne-board
npm install
```

**Set up Supabase:**

1. Create a free project at <https://supabase.com/dashboard>.
2. In the **SQL Editor**, run `supabase/schema.sql` top to bottom (it is idempotent).
3. Under **Authentication → Sign In / Providers**, enable **Anonymous sign-ins**. This is the one
   step that cannot be scripted — and if it's missed, the app says so by name rather than failing
   silently.
4. `cp .env.example .env.local` and fill in:

   ```ini
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-key
   ```

   Both from **Project Settings → API**. The **anon / publishable** key only — never the service
   role key, since Vite inlines `VITE_`-prefixed variables into the client bundle.

```bash
npm run dev      # http://localhost:5173
npm run test     # 24 tests
npm run build    # typecheck + production bundle to dist/
```

The first launch creates a guest session and seeds a small starter board.

> **No credentials handy?** Run `npm run dev` anyway. The setup screen offers *"Explore the board
> first"*, which runs the entire UI against a local-storage sandbox implementing the same interface —
> no account, no network, nothing leaves the browser. It exists so the board can be evaluated the
> moment the repo is cloned; the instant real credentials are present, the app uses Postgres instead.

**Deploying:** any static host — build `npm run build`, publish `dist`, no rewrites needed. Set the
two `VITE_` variables in the host's environment **before** the first build, because Vite inlines them
at build time.

---

## 5. How it's built

```
src/
├── App.tsx                  Shell, gating, filters, global shortcuts
├── lib/
│   ├── types.ts             Domain types + the DataClient interface
│   ├── supabaseClient.ts    The single configured client (public anon key only)
│   ├── supabaseData.ts      DataClient over Postgres + realtime
│   ├── sandboxData.ts       DataClient over localStorage
│   ├── seed.ts / constants.ts / toast.ts / utils.ts
├── hooks/useBoard.ts        Board state, optimistic mutations, activity diffing
├── components/              Board, Column, TaskCard, TaskDetail, Composer,
│                            CommandPalette, ManagePanel, Toolbar, Masthead, …
└── styles/                  tokens → base → layout → board → overlays
```

**One interface, two backends.** Every component talks to storage through the `DataClient`
interface. `supabaseData.ts` and `sandboxData.ts` implement it identically — which is what lets the
whole app be unit-tested with no network and demoed with no credentials.

**Optimistic writes with real rollback.** `useBoard.mutate()` snapshots state, applies the change
immediately, runs the write, and restores the *exact* previous snapshot on failure before raising a
toast that explains the cause.

**Realtime that doesn't fight the pointer.** A Postgres-changes subscription refetches the board when
another tab edits it — debounced, and suppressed entirely while a drag or a local write is in
flight, so a card is never yanked out from under the cursor.

**Accessibility.** Full keyboard drag (`Space` to lift, arrows to move, `Space` to drop) with screen
reader announcements; focus trapped in dialogs and returned on close; one visible focus ring;
`prefers-reduced-motion` collapses every animation.

**Testing.** 24 Vitest tests covering ordering maths, local-time date handling, and the real `App`
end-to-end against the sandbox client — seeding, the summary panel, creating a task, filtering and
recovering, the detail panel, posting a comment, and moving a task between columns. Drag-and-drop
itself was verified by driving a real Chrome session: the card changes column, lands at the dropped
index, highlights the target column in flight, and survives a reload.

---

## 6. Trade-offs, and what I'd do with more time

**Undo on delete.** Deletion is confirm-in-place rather than undoable. An undo that silently
re-created the row under a new `id` would orphan its comments and activity — doing it honestly means
a soft-delete column and a restore path, which I'd add before shipping this to a real team.

**Ordering should be a database function.** Moving a card issues one `UPDATE`, which is good, but the
position arithmetic lives on the client. A `move_task(task_id, status, position)` Postgres function
would make the move atomic and put ordering where the data is.

**Float exhaustion.** Halving the gap forever eventually hits double precision — roughly 50
consecutive inserts into the same slot. Production would renormalise a column in the background once
its gaps get small. It's a known bound, not a surprise.

**Realtime is coarse.** A remote change triggers a full board refetch rather than applying the delta.
Correct and simple, but at a few thousand tasks it would need to be surgical.

**Comment authorship is a stand-in.** Comments are attributed to the first team member, because a
guest has no identity of their own. The right fix is either letting you pick who you are, or tying
members to genuinely invited users.

**Members aren't users.** They are labels for people that live only on your board. The assessment
scopes auth to guest sessions, so there's no invite flow — real sharing means multi-user auth and a
`boards` table with membership, at which point the RLS predicates become membership lookups rather
than a simple `user_id` match.

**Also out of scope:** sub-tasks, file attachments, multiple boards, and a saved-views system for
filter combinations.
