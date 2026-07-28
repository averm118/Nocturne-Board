import { useState, type ReactNode } from 'react'
import { AnnotatedCard, MiniBoard, MiniPalette, MiniPanel, MiniTeam } from './Mocks'
import {
  IconArrowRight,
  IconBoard,
  IconCalendar,
  IconCheck,
  IconChevronDown,
  IconHistory,
  IconMessage,
  IconSearch,
  IconTag,
  IconUsers,
} from '../components/Icons'

/* ═══ proof strip ═════════════════════════════════════════════════════ */

const STACK = ['SUPABASE', 'POSTGRES', 'REACT 19', 'TYPESCRIPT', 'VITE', 'DND-KIT']

export function Proof() {
  return (
    <section className="lp-veil">
      <div className="lp__inner">
        <div className="lp-proof">
          <p className="lp-proof__claim">
            <b>Seven tables</b>, every one with Row Level Security forced on
          </p>
          <div className="lp-proof__logos">
            {STACK.map((name) => (
              <span className="lp-proof__logo" key={name}>
                {name}
              </span>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ═══ accordion feature ═══════════════════════════════════════════════ */

interface AccItem {
  title: string
  body: string
  chips: string[]
}

const ACCORDION: AccItem[] = [
  {
    title: 'Drag that feels like drag',
    body: 'Pointer, touch and full keyboard. The destination column lights from within, a dashed slot opens exactly where the card will land, and the airborne card carries its own blur. The move commits optimistically and rolls back visibly if the write fails.',
    chips: ['CROSS-COLUMN', 'RE-ORDERING', 'SPACE TO LIFT'],
  },
  {
    title: 'A board on first paint',
    body: 'Anonymous Supabase auth creates a guest session the moment you arrive — no email, no password, no wall. Your board is seeded with a small starter set so the first screen is a product rather than a shrug.',
    chips: ['ANONYMOUS AUTH', 'AUTO-SEEDED'],
  },
  {
    title: 'Security you can read',
    body: 'RLS is enabled and forced on all seven tables, with one predicate each: auth.uid() = user_id, on both using and with check. The activity table gets select and insert only, so a client can never rewrite history it has already written.',
    chips: ['FORCED RLS', 'APPEND-ONLY AUDIT', 'ANON KEY ONLY'],
  },
  {
    title: 'States designed, not defaulted',
    body: 'A skeleton that matches the real board’s rhythm so nothing shifts when data lands. A different empty-state sentence for every column — and a different one again when a filter is what emptied it. Errors name the actual cause and the actual fix.',
    chips: ['SKELETONS', 'EMPTY STATES', 'TYPED ERRORS'],
  },
]

export function Feature() {
  const [open, setOpen] = useState(0)

  return (
    <section className="lp-section lp-veil" id="how">
      <div className="lp__inner">
        <span className="lp-eyebrow">
          <i aria-hidden="true" />
          How it works
        </span>
        <h2 className="lp-h2">
          Work that moves the way <em>your team</em> moves
        </h2>

        <div className="lp-split">
          <div className="lp-frame">
            <div className="lp-frame__glass">
              <MiniBoard />
            </div>
          </div>

          <div className="lp-accordion">
            {ACCORDION.map((item, i) => {
              const isOpen = i === open
              return (
                <div className="lp-acc" key={item.title} data-open={isOpen}>
                  <h3>
                    <button
                      className="lp-acc__head"
                      aria-expanded={isOpen}
                      onClick={() => setOpen(isOpen ? -1 : i)}
                    >
                      {item.title}
                      <IconChevronDown size={18} className="lp-acc__chev" />
                    </button>
                  </h3>
                  <span className="lp-acc__rule" aria-hidden="true" />
                  <div className="lp-acc__body">
                    <div>
                      <p>{item.body}</p>
                      <div className="lp-acc__meta">
                        {item.chips.map((c) => (
                          <span className="lp-skill" key={c}>
                            {c}
                          </span>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}

/* ═══ card rail ═══════════════════════════════════════════════════════ */

interface CardDef {
  icon: ReactNode
  tint: string
  title: string
  text: string
  skills: string[]
}

const CARDS: CardDef[] = [
  {
    icon: <IconUsers size={22} />,
    tint: 'var(--col-review)',
    title: 'Team & assignees',
    text: 'Invent a team, give everyone a colour, and stack their avatars on the cards they own. Several people per task.',
    skills: ['MEMBERS', 'MULTI-ASSIGN', 'AVATAR STACK'],
  },
  {
    icon: <IconMessage size={22} />,
    tint: 'var(--accent)',
    title: 'Comments',
    text: 'Open any task and talk it out in a thread that keeps its own timestamps, oldest first, in its own table.',
    skills: ['THREADS', '⌘↵ TO POST'],
  },
  {
    icon: <IconHistory size={22} />,
    tint: 'var(--col-progress)',
    title: 'Activity log',
    text: 'Every move, rename, date and assignment writes itself into an append-only timeline. No caller has to remember to log.',
    skills: ['AUTO-DIFF', 'APPEND-ONLY'],
  },
  {
    icon: <IconTag size={22} />,
    tint: 'var(--col-done)',
    title: 'Labels',
    text: 'Build your own vocabulary, apply as many per task as you like, then filter the whole board down to it.',
    skills: ['MULTI-LABEL', 'BOARD FILTER'],
  },
  {
    icon: <IconCalendar size={22} />,
    tint: 'var(--pri-high)',
    title: 'Due dates',
    text: 'Cards read Today, In 3d, 4d overdue — tinted by urgency, and they stop shouting the moment work is done.',
    skills: ['URGENCY TINTS', 'LOCAL TIME'],
  },
  {
    icon: <IconSearch size={22} />,
    tint: 'var(--col-todo)',
    title: 'Search & ⌘K',
    text: 'Filter by title, priority, assignee or label — they compose. Or just hit ⌘K and jump straight to a task.',
    skills: ['COMMAND PALETTE', 'COMPOSABLE'],
  },
  {
    icon: <IconBoard size={22} />,
    tint: 'var(--col-progress)',
    title: 'Board summary',
    text: 'Total, in flight, shipped, overdue and a completion meter — plus a sentence that changes with your board.',
    skills: ['LIVE STATS', 'PLAIN ENGLISH'],
  },
]

export function Cards() {
  return (
    <section className="lp-section lp-veil" id="features" style={{ paddingTop: 0 }}>
      <div className="lp__inner">
        <span className="lp-eyebrow">
          <i aria-hidden="true" />
          The extras
        </span>
        <h2 className="lp-h2">
          Seven things a board <em>should</em> do
        </h2>
        <p className="lp-lede">
          The brief listed seven optional features. Rather than pick a couple, all seven are in —
          and they compose with each other.
        </p>

        <div className="lp-rail">
          {CARDS.map((c) => (
            <article className="lp-card" key={c.title} style={{ '--tint': c.tint } as React.CSSProperties}>
              <span className="lp-card__icon">{c.icon}</span>
              <h3 className="lp-card__title">{c.title}</h3>
              <p className="lp-card__text">{c.text}</p>
              <p className="lp-card__label">Powers</p>
              <div className="lp-card__skills">
                {c.skills.map((s) => (
                  <span className="lp-skill" key={s}>
                    {s}
                  </span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  )
}

/* ═══ surge / tabbed section ══════════════════════════════════════════ */

const TABS = [
  {
    id: 'board',
    label: 'The board',
    title: 'Four columns, one gesture',
    text: 'Drop a card and the status writes itself. Ordering uses sparse floats, so a re-order updates a single row instead of renumbering the column.',
    points: ['Live drop preview', 'Optimistic writes with rollback', 'Realtime across tabs'],
    visual: <MiniBoard />,
  },
  {
    id: 'detail',
    label: 'Task detail',
    title: 'Everything about one task',
    text: 'Status, priority, dates, people and labels in a slide-over — with a comment thread and an activity timeline that writes itself underneath.',
    points: ['Inline editing', 'Comments in their own table', 'Auto-diffed timeline'],
    visual: <MiniPanel />,
  },
  {
    id: 'palette',
    label: 'Command palette',
    title: 'Anywhere, in two keystrokes',
    text: '⌘K searches every task and jumps to any action. Arrow keys navigate, Enter selects, Escape leaves it exactly as it was.',
    points: ['Fuzzy task search', 'Actions and columns', 'Full keyboard path'],
    visual: <MiniPalette />,
  },
  {
    id: 'team',
    label: 'Team & labels',
    title: 'Your own vocabulary',
    text: 'Members and labels are yours to invent — a name, a role, a colour. Both are join tables, so a task carries as many as it needs.',
    points: ['Colour-coded members', 'Many labels per task', 'Filter by either'],
    visual: <MiniTeam />,
  },
]

export function Surge() {
  const [active, setActive] = useState(0)
  const tab = TABS[active]

  return (
    <section className="lp-surge" id="security">
      <div className="lp__inner lp-surge__inner">
        <span className="lp-eyebrow">
          <i aria-hidden="true" />
          A closer look
        </span>
        <h2 className="lp-h2">
          Built for how the work <em>actually</em> moves
        </h2>

        <div className="lp-tabs" role="tablist" aria-label="Product areas">
          {TABS.map((t, i) => (
            <button
              key={t.id}
              className="lp-tab"
              role="tab"
              aria-selected={i === active}
              onClick={() => setActive(i)}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="lp-panel" key={tab.id} role="tabpanel">
          <div>
            <h3 className="lp-panel__title">{tab.title}</h3>
            <p className="lp-panel__text">{tab.text}</p>
            <ul className="lp-panel__list">
              {tab.points.map((p) => (
                <li key={p}>
                  <IconCheck size={15} />
                  {p}
                </li>
              ))}
            </ul>
          </div>
          <div className="lp-frame__glass">{tab.visual}</div>
        </div>
      </div>
    </section>
  )
}

/* ═══ principle pull-quote ════════════════════════════════════════════

   The reference puts a customer testimonial here. This is a build, not a
   company with customers — so rather than invent a person and a logo to
   endorse it, the slot carries the principle the thing was built on.        */

export function Principle() {
  return (
    <section className="lp-section lp-veil">
      <div className="lp__inner">
        <div className="lp-quote">
          <div className="lp-quote__art" aria-hidden="true">
            <span className="lp-quote__mark">”</span>
            <AnnotatedCard />
          </div>
          <blockquote>
            <p className="lp-quote__text">
              A task board is read far more often than it is written to. So the work went into the{' '}
              <em>reading</em> — what a column tells you before you focus on it, what a card tells
              you before you open it.
            </p>
            <p className="lp-quote__by">Design principle</p>
            <p className="lp-quote__role">Nocturne · build notes</p>
          </blockquote>
        </div>
      </div>
    </section>
  )
}

/* ═══ get started ═════════════════════════════════════════════════════ */

export function GetStarted({ onOpenBoard }: { onOpenBoard: () => void }) {
  const cards = [
    {
      title: 'Open the board',
      text: 'A guest session and a starter board, right now.',
      action: onOpenBoard,
    },
    {
      title: 'Read the schema',
      text: 'Seven tables, indexes, triggers and every RLS policy.',
      href: 'https://github.com',
    },
    {
      title: 'Browse the source',
      text: 'React, TypeScript and about 3,000 lines of hand-written CSS.',
      href: 'https://github.com',
    },
  ]

  return (
    <section className="lp-section lp-veil">
      <div className="lp__inner">
        <div className="lp-start">
          <div>
            <span className="lp-eyebrow">
              <i aria-hidden="true" />
              Start here
            </span>
            <h2 className="lp-h2">Get started easily</h2>
            <p className="lp-lede">
              No account to create and nothing to configure. The board opens with a guest session on
              first paint.
            </p>
          </div>

          <div className="lp-start__cards">
            {cards.map((c) =>
              c.action ? (
                <button className="lp-start__card" key={c.title} onClick={c.action}>
                  <div>
                    <h3>{c.title}</h3>
                    <p>{c.text}</p>
                  </div>
                  <span className="lp-start__go">
                    <IconArrowRight size={17} />
                  </span>
                </button>
              ) : (
                <a
                  className="lp-start__card"
                  key={c.title}
                  href={c.href}
                  target="_blank"
                  rel="noreferrer"
                  style={{ textDecoration: 'none' }}
                >
                  <div>
                    <h3>{c.title}</h3>
                    <p>{c.text}</p>
                  </div>
                  <span className="lp-start__go">
                    <IconArrowRight size={17} />
                  </span>
                </a>
              ),
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
