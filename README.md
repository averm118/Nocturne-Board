# Nocturne — Kanban Task Board

A Kanban board for small teams, built on **React + TypeScript + Vite** with **Supabase** for
persistence and anonymous guest auth. Drag work across **To Do → In Progress → In Review → Done**,
assign teammates, label it, comment on it, and watch the timeline write itself.

Liquid-glass panes over an animated dither field: **pink on black** in the dark, **blue on white**
in the light.

![The landing page in dark mode](docs/screenshots/landing-hero-dark.png)
![The board in dark mode](docs/screenshots/board-dark.png)

- **Live demo:** https://nocturne-board.vercel.app/
- **Repository:** https://github.com/averm118/Nocturne-Board

Two screens: a landing page at `/` and the board itself at `/board`.

---

## Table of contents

- [What's in the box](#whats-in-the-box)
- [Running it](#running-it)
- [Supabase setup](#supabase-setup)
- [Database schema](#database-schema)
- [Security model](#security-model)
- [Design](#design)
- [Architecture](#architecture)
- [Keyboard](#keyboard)
- [Tests](#tests)
- [Deploying](#deploying)
- [Trade-offs](#trade-offs)

---

## What's in the box

### Required

| | |
|---|---|
| **Four-column Kanban board** | To Do, In Progress, In Review, Done |
| **Drag and drop** | Pointer, touch and full keyboard. Cross-column and within-column re-ordering, with a live drop preview |
| **Supabase persistence** | Every task, member, label, comment and activity entry is a row in Postgres |
| **Anonymous guest sessions** | A board on first paint — no signup wall. User A never sees User B's tasks |
| **Row Level Security** | Enabled *and forced* on all seven tables |
| **State handling** | Skeleton loading, per-column empty states, optimistic writes with rollback, and toasts that explain what actually went wrong |
| **Responsive** | Snap-scrolling columns on mobile, a slide-up detail sheet, and a rail that becomes a top bar |

### Advanced — all seven

1. **Team members & assignees** — create members with a name, role and colour; assign several per
   task; avatars stack on the card and collapse to `+N`.
2. **Task comments** — a threaded discussion in the detail panel, oldest first, with relative
   timestamps. Stored in a separate `comments` table.
3. **Activity log** — an append-only audit trail rendered as a timeline: *"Moved from To Do → In
   Progress · 2 hours ago"*. Every field change writes an entry automatically by diffing the patch.
4. **Labels / tags** — create custom labels with colours, apply many per task, filter the board by
   them.
5. **Due-date indicators** — cards read `Yesterday` / `Today` / `In 3d` / `4d overdue`, tinted by
   urgency. Overdue badges pulse — but go quiet once the task reaches Done.
6. **Search & filtering** — a filter box plus dropdown filters for priority, assignee and label, an
   overdue toggle, and a **⌘K command palette** for jumping straight to a task.
7. **Board summary** — live counts for total / in flight / shipped / overdue, a completion meter,
   a stacked distribution bar in the four column hues, and a plain-English sentence under the title
   that changes with the state of your board.

### Beyond the brief

| | |
|---|---|
| **Regroup the board** | Group by status, priority, assignee or due date. The columns are rebuilt from whichever dimension you pick, and a drop *sets that property* — drag a card into **High** and it becomes high priority |
| **Per-column sort** | Manual, priority, due date or newest, chosen per column. A view overlay only: it never renumbers `position`, so the order you arranged by hand is still underneath |
| **Collapsible columns** | Fold a column into a labelled 54px strip. It still accepts drops |
| **Card quick actions** | Advance, set priority, assign and rename from a hover cluster, plus a one-click complete ring — no dialog for any of it |
| **Density & field toggles** | Comfortable or compact, and switch off any card row you don't want to see |
| **Chrome that collapses** | The masthead folds to a single bar the moment you start working, handing ~95px back to the columns |

<table>
<tr>
<td width="50%"><img src="docs/screenshots/display-menu.png" alt="The Display menu"><br><em>Display: what the columns <em>are</em>, how tight the cards sit, and which rows a card may show. All view state, none of it edits a task.</em></td>
<td width="50%"><img src="docs/screenshots/group-by-assignee.png" alt="Grouped by assignee"><br><em>Grouped by assignee — each column takes that person's own colour, role and empty-state line. Dropping a card here reassigns it.</em></td>
</tr>
<tr>
<td><img src="docs/screenshots/card-actions.png" alt="Card hover actions"><br><em>Point at a card: rename, priority, assign, advance — plus a complete ring. No dialog for any of it.</em></td>
<td><img src="docs/screenshots/collapsed-column-light.png" alt="A collapsed column"><br><em>A folded column keeps its hue, its count and its ability to accept a drop.</em></td>
</tr>
</table>

<table>
<tr>
<td width="50%"><img src="docs/screenshots/drag-in-flight.png" alt="A card mid-drag"><br><em>Mid-drag: the target column warms to its own accent and a dashed slot marks the landing spot.</em></td>
<td width="50%"><img src="docs/screenshots/task-detail.png" alt="Task detail panel"><br><em>The detail panel: status, priority, dates, people, labels, notes, comments and the timeline.</em></td>
</tr>
<tr>
<td><img src="docs/screenshots/board-light.png" alt="Light theme"><br><em>Light theme — the same dither field in blue on white.</em></td>
<td><img src="docs/screenshots/command-palette.png" alt="Command palette"><br><em>⌘K opens the command palette.</em></td>
</tr>
</table>

---

## Running it

```bash
npm install
npm run dev          # http://localhost:5173
```

With no `.env.local`, the app opens a setup screen with a **"Explore the board first"** button that
runs the whole UI against a local-storage sandbox — no account, no network. That path exists so the
board can be evaluated the moment the repo is cloned. **It is not the default:** the instant valid
credentials are present, the app talks to Postgres instead and the sandbox is unreachable.

| Script | |
|---|---|
| `npm run dev` | Dev server with HMR |
| `npm run build` | Typecheck, then production bundle to `dist/` |
| `npm run preview` | Serve the built bundle |
| `npm run test` | Vitest suite (24 tests) |
| `npm run typecheck` | `tsc -b`, no emit |

---

## Supabase setup

1. Create a free project at [supabase.com/dashboard](https://supabase.com/dashboard).
2. Open the **SQL Editor** and run [`supabase/schema.sql`](supabase/schema.sql) top to bottom. It is
   idempotent — safe to re-run.
3. Go to **Authentication → Sign In / Providers** and enable **Anonymous sign-ins**. *(This is the
   one step that cannot be done from SQL. Skip it and the app will tell you so, by name.)*
4. Copy the env template and fill it in:

   ```bash
   cp .env.example .env.local
   ```

   ```ini
   VITE_SUPABASE_URL=https://your-project-ref.supabase.co
   VITE_SUPABASE_ANON_KEY=your-public-anon-key
   ```

   Both values come from **Project Settings → API**. Use the **`anon` / publishable** key only.

5. Restart `npm run dev`. The first launch creates a guest user and seeds a small starter board.

---

## Database schema

Seven tables. Full DDL, indexes, triggers, policies and realtime setup live in
[`supabase/schema.sql`](supabase/schema.sql).

```
auth.users (Supabase-managed)
    │
    └── user_id on every row below
        │
        ├── tasks ─────────┬── task_assignees ──→ members
        │                  ├── task_labels ─────→ labels
        │                  ├── comments ────────→ members (author_id)
        │                  └── activity
        ├── members
        └── labels
```

### `tasks`

| Column | Type | Notes |
|---|---|---|
| `id` | `uuid` | primary key, `gen_random_uuid()` |
| `user_id` | `uuid` | → `auth.users`, defaults to `auth.uid()`, cascade delete |
| `title` | `text` | required, 1–200 chars |
| `description` | `text` | nullable, ≤ 4000 chars |
| `status` | `text` | `todo` \| `in_progress` \| `in_review` \| `done` |
| `priority` | `text` | `low` \| `normal` \| `high` |
| `due_date` | `date` | nullable |
| `position` | `double precision` | sparse float ordering within a column |
| `created_at` | `timestamptz` | `now()` |
| `updated_at` | `timestamptz` | maintained by a `before update` trigger |

`members` *(name, role, color)*, `labels` *(name, color, unique per user)*, `comments`
*(task_id, author_id, body)* and `activity` *(task_id, kind, from_value, to_value)* follow the same
ownership pattern. `task_assignees` and `task_labels` are composite-key join tables that carry
`user_id` themselves so one RLS predicate covers them too.

### Why `position` is a float

Dropping a card between two others averages their positions, so a re-order writes **one row**
instead of renumbering the column. Gaps start at 1000 and halve; the maths is unit-tested in
[`src/test/utils.test.ts`](src/test/utils.test.ts).

---

## Security model

- **RLS is enabled *and forced*** on all seven tables. Forcing it means even the table owner cannot
  bypass a policy.
- One predicate per table: `(select auth.uid()) = user_id`, scoped `to authenticated`, applied to
  both `using` and `with check` — so a client can neither read nor write another user's rows, and
  cannot re-assign a row to someone else on update.
- `activity` gets **select + insert only**. There is no update or delete policy, so a client can
  never rewrite history it has already written.
- Guests are real `auth.users` rows created by anonymous sign-in, so the same policies cover guests
  and any future email/OAuth users with no changes.
- Only the **public anon key** reaches the browser. `.env*` is gitignored (`.env.example` excepted).
  Vite inlines `VITE_`-prefixed variables into the client bundle — the service-role key must never
  be one of them.
- Because the queries are protected server-side, the client never writes `.eq('user_id', …)`. The
  database is the authority, not the frontend.

---

## Design

The board is a stack of **liquid-glass panes floating over an animated two-colour dither field**.
Dark is hot pink ink on true black; light is electric blue ink on near-white. Nothing is a solid
fill — every surface is translucency plus blur plus a specular rim, so the field stays alive behind
the work.

**The field** is a `Dithering` shader from
[`@paper-design/shaders-react`](https://github.com/paper-design/shaders) — a `warp` pattern rendered
through a 4×4 Bayer matrix, drifting at `speed: 0.1`. It is fixed behind everything, takes no
pointer events, caps itself at ~2.1 M fragments so a 4K display doesn't pay 4× for a background,
holds still under `prefers-reduced-motion`, and falls back to a static gradient in the same two
colours when WebGL is unavailable. A veil sits between the field and the app — denser at the edges,
thinner through the middle — so the pattern reads as texture rather than as noise competing with
the tasks.

**Type** — three voices, none of them Inter:

- *Instrument Serif* — the display voice. Masthead, panel titles, empty-state lines, big numerals.
- *Manrope* — the interface voice. Everything you read to get work done.
- *JetBrains Mono* — the signal voice. Counts, keycaps, timestamps, uppercase micro-labels.

**Colour** — one accent per theme (`#FF66CC` pink / `#1A5FE6` blue) for every call to action; four
column hues (blue-slate, amber, violet, aqua) that carry status and nothing else; three priority
tints on the card spine. Both themes are token overrides on `:root[data-theme]`, resolved before
first paint by an inline script so there is never a light flash.

Each card carries a soft diagonal wash of its own status hue, layered *over* the translucent fill as
a `background-image` rather than mixed into it — so the dither field still reads through the glass
instead of being painted away. The wash strengths are per-theme (`20%` dark, `13%` light): the dark
hues are pastels on near-black and need more to register, while the light hues are saturated against
a white card and would otherwise read as solid colour rather than a tint.

**The glass recipe** — every pane is the same four ingredients: a translucent fill, a
`backdrop-filter` blur with a saturation boost, a bright specular rim along the top inner edge with
a soft shade along the bottom, and an outer drop shadow to lift it off the field. Only the columns,
bars and overlays pay for a `backdrop-filter`; cards are frosted chips resting on the column's
already-blurred pane, which keeps the blur count to about eight elements. A `@supports not
(backdrop-filter: …)` block swaps in an opaque tint so text never lands on raw pattern.

**The tail of a column** — a column runs the full height of the board because it is a drop target,
so on a tall display two thirds of it can be empty glass with nothing to say. That leftover space is
a control: it grows to absorb whatever the cards leave behind, outlines itself faintly so the region
reads as spoken for, and opens an inline draft shaped like the card it is about to become, tinted in
that column's hue. Enter files the task and keeps the field open — adding work is usually a burst,
not a single act — and *Details* hands the half-typed title to the full composer. Mid-drag the cue
fades out and the strip becomes a landing zone, because a button and a drop preview should not
compete for the same patch of glass. A slow bloom in the column's colour rises off the floor of the
pane underneath it all, so even an empty column has depth rather than a flat bottom edge.

![To Do resting with its zone outlined, In Progress with the inline draft open](docs/screenshots/column-tail.png)

**Chrome that gets out of the way** — at rest this is an editorial masthead: eyebrow, wordmark,
a sentence about your board. The moment you filter, search or regroup, the shell flips `data-dense`
and the eyebrow, the sentence and four of the five statistics fold away, handing about 95px back to
the columns. Every fold is a `1fr → 0fr` grid track rather than a measured height, so nothing here
can drift out of step with the type scale.

It deliberately **never** folds mid-drag. dnd-kit measures every droppable rect when a drag starts,
and moving the columns 95px up in flight sends the card somewhere the pointer isn't — so the value
is latched for the duration. Blurring the search box by clicking a card is exactly that hazard.

**Motion that marks change, not just arrival** — the load choreography above fires once. These fire
when the board actually changes: cards **FLIP** into place when you filter or regroup rather than
cutting, the destination column blooms in its own hue as a card lands, and reaching Done sweeps a
light across the card while the ring fills. The FLIP runs through `element.animate()` rather than
inline styles, because dnd-kit owns `style.transform` on exactly those elements and a React
re-render would wipe a CSS transition out from under it.

**Details worth looking for**

- A staggered page-load: columns rise on a 70 ms cadence, cards on 32 ms, and each column's accent
  rule draws itself in from the left.
- Each column header is washed in its own hue, so four near-identical panes of glass are legible
  from across the room.
- The priority spine on each card grows taller on hover.
- Mid-drag, the target column lights **from within** in its own hue and a dashed ghost slot shows
  exactly where the card will land; the airborne card carries its own blur, because there is no
  pane beneath it to do the work.
- Overdue badges pulse — and stop pulsing the moment a task reaches Done.
- Statistics count up rather than snapping into place.
- Every column has its own empty-state sentence, and a different one again when a filter is what
  emptied it.

`prefers-reduced-motion` collapses all of it, shader included.

---

## The landing page

`/` is a marketing page for the board, built from the same vocabulary: the dither field, liquid
glass, one accent, the three typographic voices. Structurally it follows the shape a modern SaaS
landing page has settled on — sticky glass nav, hero with a floating work graph, proof strip,
accordion feature, horizontally-scrolling card rail, an inverted band with tabbed panels, a
pull-quote, and a get-started block.

Three things worth calling out:

- **The field had to be calmed locally.** The veil is tuned for the board, where opaque glass
  columns cover most of the viewport. An open marketing page has nothing covering it, so the
  pattern drowns the copy. The hero gets a soft radial pool of calm behind its text — leaving the
  field loud at the edges where the graph nodes live — and text-heavy sections get a flat wash.
- **The inverted band re-declares the dark tokens locally** rather than flipping the theme, so it
  reads as a dark panel in *both* themes while keeping the theme's own accent (stepped up one stop
  for legibility on near-black). The rhythm change is most of why the reference page works.
- **The product visuals are CSS, not screenshots.** A PNG would be frozen in one theme; these
  follow the light/dark toggle and stay sharp at any pixel density.

Where the reference puts a customer photograph beside its testimonial, this page puts an **annotated
task card** — the pull-quote is about what a card tells you *before* you open it, so the art shows
exactly that: the labels marked "theme", the priority spine and overdue badge marked "urgency", the
avatar stack marked "who". Stock photography would have said nothing.

![The annotated card beside the pull-quote](docs/screenshots/landing-annotated-card.png)

Routing is a ~30-line path-based hook rather than a router dependency — which does mean the host
needs an SPA rewrite, so `vercel.json`, `netlify.toml` and `public/_redirects` are all included.

<table>
<tr>
<td width="50%"><img src="docs/screenshots/landing-hero-light.png" alt="Landing hero, light"><br><em>The same hero in light — blue on white.</em></td>
<td width="50%"><img src="docs/screenshots/landing-inverted-band.png" alt="Inverted band"><br><em>The inverted band stays dark in both themes.</em></td>
</tr>
</table>

---

## Architecture

```
src/
├── Root.tsx                 Route + theme, shared by both screens
├── App.tsx                  Board shell, gating, filters, global shortcuts
├── landing/                 Landing page — Hero, Sections, CSS-drawn Mocks
├── lib/
│   ├── types.ts             Domain types + the DataClient interface
│   ├── supabaseClient.ts    The single configured client (public anon key only)
│   ├── supabaseData.ts      DataClient over Postgres + realtime
│   ├── sandboxData.ts       DataClient over localStorage (credential-free demo)
│   ├── constants.ts         Columns, priorities, swatches
│   ├── seed.ts              The starter board
│   ├── toast.ts             Module-level toast store (useSyncExternalStore)
│   └── utils.ts             Dates, ordering, initials
├── hooks/
│   ├── useBoard.ts          Board state, optimistic mutations, activity diffing
│   └── useTheme.ts
├── components/              Board, Column, TaskCard, TaskDetail, Composer,
│                            CommandPalette, ManagePanel, Toolbar, Masthead,
│                            Rail, Gate, Toasts, Modal, Avatar, Icons,
│                            ShaderBackground  ← the dither field + veil
└── styles/                  tokens → base → layout → board → overlays
```

**One interface, two backends.** Every component talks to storage through `DataClient`
([`src/lib/types.ts`](src/lib/types.ts)). `supabaseData.ts` and `sandboxData.ts` implement it
identically, which is what lets the whole app be tested without a network and demoed without
credentials.

**Optimistic writes with real rollback.** `useBoard.mutate()` snapshots state, applies the change
immediately, runs the write, and restores the *exact* previous snapshot on failure — then raises a
toast that says what went wrong and what to do about it (a missing table, a disabled provider and a
dead connection each get their own message).

**The activity log writes itself.** `diffToActivity()` compares the task before the patch with the
patch itself and emits timeline entries. No caller has to remember to log anything.

**Realtime, without fighting the pointer.** A Postgres changes subscription refetches the board when
another tab or device edits it — debounced, and suppressed entirely while a drag or a local write is
in flight.

---

## Keyboard

| | |
|---|---|
| `⌘K` / `Ctrl+K` | Command palette |
| `/` | Focus the filter box |
| `N` | New task |
| `T` | Toggle theme |
| `Space` | Pick up / drop the focused card |
| `↑ ↓ ← →` | Move a picked-up card between positions and columns |
| `Enter` | Open the focused card |
| `↵` | File the task in a column's inline draft, or commit an inline rename |
| `⇧↵` | Line break inside that draft instead of filing it |
| `⌘↵` | Submit the composer or post a comment |
| `Esc` | Close a dialog, discard an inline draft or rename, clear filters, cancel a drag |

The board is fully operable without a pointer, and drag moves are announced to screen readers.

---

## Tests

```bash
npm run test
```

24 tests, no network:

- **`utils.test.ts`** — sparse-float ordering (including 12 successive same-slot inserts),
  local-time date maths, initials.
- **`landing.test.tsx`** — the landing page renders at `/`, all seven feature cards are pitched, the
  accordion and tabs behave, `/board` deep-links straight into the board, and the body overflow
  flips with the route.
- **`app.test.tsx`** — the real `App` against the sandbox client: seeding, the pulse summary,
  creating a task, filtering and recovering, opening the detail panel, posting a comment, moving a
  task between columns, and filter menus portalling out of the toolbar.
- **`loading.test.tsx`** — the skeleton is framed by the real shell while the board fetches.

Drag-and-drop itself was verified by driving a real Chrome session: the card moves columns, lands at
the dropped index, highlights the target column in flight, and survives a reload.

---

## Deploying

Any static host. The build output is `dist/`, and there are no server routes to rewrite.

**Vercel** — import the repo; framework preset *Vite*; build `npm run build`; output `dist`.
**Netlify** — build `npm run build`; publish `dist`.
**Cloudflare Pages** — build `npm run build`; output `dist`.

The app serves two paths from one bundle, so every request has to fall through to `index.html`
rather than 404 on a directory that isn't there. `vercel.json`, `netlify.toml` and
`public/_redirects` are committed, so Vercel, Netlify and Cloudflare Pages each pick it up
automatically.

Set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the host's environment variables **before**
the first build. Vite inlines them at build time, so changing them later needs a redeploy.

> One nice consequence of that: build without credentials and Rollup tree-shakes `@supabase/supabase-js`
> out of the bundle entirely (213 kB saved). The client library ships only when the app is actually
> configured to use it.

---

## Trade-offs

**What I would do next, with more time.**

- **Undo.** Deletes are confirm-in-place rather than undoable, because an undo that silently
  re-creates the row under a new `id` would orphan its comments and activity. Doing it properly
  means a soft-delete column and a restore path.
- **A single ordering write.** Moving a card issues one `UPDATE`. Moving many in sequence issues
  many. A `move_task(task_id, status, position)` Postgres function would make it atomic and let the
  server, not the client, own position arithmetic.
- **Float exhaustion.** Halving the gap forever eventually hits float precision — roughly 50
  same-slot inserts. Production would renormalise a column in the background once gaps get small.
- **Comment authorship.** Comments are attributed to the first team member, since a guest has no
  identity of their own. A real build would let you pick who you are, or tie members to invited
  users.
- **Realtime is coarse.** A remote change triggers a full board refetch rather than applying the
  delta. It is correct and simple; at a few thousand tasks it would need to be surgical.
- **Members aren't users.** They are labels for people that live only on your board — the assessment
  scopes auth to guest sessions, so there is no invite flow. Sharing a board means real multi-user
  auth and a `boards` table with membership.
- **Sub-tasks, attachments and multiple boards** are all out of scope here.
