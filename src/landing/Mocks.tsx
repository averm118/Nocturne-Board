import { COLUMNS } from '../lib/constants'
import {
  IconCalendar,
  IconCheck,
  IconMessage,
  IconSearch,
  IconTag,
  IconUsers,
} from '../components/Icons'

/**
 * Product visuals drawn in CSS rather than dropped in as screenshots — a PNG
 * would be frozen in one theme, while these follow the light/dark toggle and
 * stay sharp at any density.
 */

const WIDTHS = ['mini__bar--w90', 'mini__bar--w70', 'mini__bar--w50'] as const
const CARDS_PER_COLUMN = [3, 2, 2, 1]

export function MiniBoard() {
  return (
    <div className="mini">
      {COLUMNS.map((col, i) => (
        <div
          className="mini__col"
          key={col.id}
          style={{ '--tint': `var(${col.accent})` } as React.CSSProperties}
        >
          <div className="mini__head">
            <i aria-hidden="true" />
            <span>{col.title}</span>
            <b>{String(CARDS_PER_COLUMN[i]).padStart(2, '0')}</b>
          </div>

          {Array.from({ length: CARDS_PER_COLUMN[i] }).map((_, j) => (
            <div className="mini__card" key={j}>
              <div className="mini__bar mini__bar--tag" />
              <div className={`mini__bar ${WIDTHS[j % WIDTHS.length]}`} />
              <div className="mini__bar mini__bar--w50" />
              <div className="mini__foot">
                <span className="mini__pill" />
                <span className="mini__face" />
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  )
}

export function MiniPanel() {
  return (
    <div className="mini mini--panel">
      <p className="mini__title">Audit the onboarding flow</p>
      <div className="mini__rows">
        {[
          { key: 'Status', tint: 'var(--col-progress)', label: 'In Progress' },
          { key: 'Priority', tint: 'var(--pri-high)', label: 'High' },
          { key: 'Due', tint: 'var(--accent)', label: 'Tomorrow' },
          { key: 'People', tint: 'var(--col-review)', label: 'Nadia · Theo' },
        ].map((row) => (
          <div className="mini__row" key={row.key}>
            <span className="mini__key">{row.key}</span>
            <span
              className="mini__pill"
              style={{ '--tint': row.tint, width: 52 } as React.CSSProperties}
            />
            <span style={{ fontSize: 12, color: 'var(--fg-2)', fontWeight: 600 }}>{row.label}</span>
          </div>
        ))}
        <div className="mini__row" style={{ alignItems: 'flex-start' }}>
          <IconMessage size={14} style={{ color: 'var(--fg-4)', marginTop: 2 }} />
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
            <div className="mini__bar mini__bar--w70" />
            <div className="mini__bar mini__bar--w90" />
          </div>
        </div>
      </div>
    </div>
  )
}

export function MiniPalette() {
  const rows = [
    { label: 'Audit the onboarding flow', hint: 'To Do', tint: 'var(--col-todo)', active: true },
    { label: 'Drag-and-drop keyboard parity', hint: 'In Progress', tint: 'var(--col-progress)' },
    { label: 'Row Level Security review', hint: 'In Progress', tint: 'var(--col-progress)' },
    { label: 'Type scale & colour tokens', hint: 'Done', tint: 'var(--col-done)' },
  ]

  return (
    <div className="mini mini--palette">
      <div className="mini__row" style={{ marginBottom: 10 }}>
        <IconSearch size={15} style={{ color: 'var(--fg-4)' }} />
        <span style={{ fontSize: 13, color: 'var(--fg-3)' }}>Search tasks, jump to actions…</span>
        <kbd style={{ marginLeft: 'auto' }}>⌘K</kbd>
      </div>
      <div className="mini__rows">
        {rows.map((row) => (
          <div
            className={`mini__row${row.active ? ' mini__row--active' : ''}`}
            key={row.label}
            style={{ '--tint': row.tint } as React.CSSProperties}
          >
            <span
              style={{
                width: 8,
                height: 8,
                rotate: '45deg',
                borderRadius: 2,
                background: row.tint,
                flex: '0 0 auto',
              }}
            />
            <span style={{ fontSize: 12.5, color: 'var(--fg-2)', fontWeight: 600 }}>
              {row.label}
            </span>
            <span
              style={{
                marginLeft: 'auto',
                fontFamily: 'var(--font-mono)',
                fontSize: 9.5,
                color: 'var(--fg-4)',
              }}
            >
              {row.hint}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * The pull-quote's companion visual. The quote is about what a card tells you
 * *before* you open it, so the art is a card with those signals called out —
 * a stock photograph would have said nothing.
 */
export function AnnotatedCard() {
  return (
    <div className="anno">
      <article className="anno__card">
        <span className="anno__spine" aria-hidden="true" />

        <div className="anno__tags">
          <span className="tag" style={{ '--tag': '#a98bff' } as React.CSSProperties}>
            <i aria-hidden="true" />
            Design
          </span>
          <span className="tag" style={{ '--tag': '#5bc8e8' } as React.CSSProperties}>
            <i aria-hidden="true" />
            Research
          </span>
        </div>

        <h4 className="anno__title">Audit the onboarding flow end to end</h4>
        <p className="anno__desc">
          Walk the full first-run experience on a cold account and note every place a new user has
          to guess.
        </p>

        <footer className="anno__foot">
          <span className="due" data-tone="overdue">
            <IconCalendar size={11} />
            Yesterday
          </span>
          <span className="anno__faces">
            <span
              className="avatar avatar--sm"
              style={{ '--tint': '#a98bff', '--ring': 'var(--elev-3)' } as React.CSSProperties}
            >
              NR
            </span>
            <span
              className="avatar avatar--sm"
              style={{ '--tint': '#4fe7c4', '--ring': 'var(--elev-3)' } as React.CSSProperties}
            >
              TB
            </span>
          </span>
        </footer>
      </article>

      <span className="anno__note anno__note--theme">Theme</span>
      <span className="anno__note anno__note--urgency">Urgency</span>
      <span className="anno__note anno__note--who">Who</span>
    </div>
  )
}

export function MiniTeam() {
  const people = [
    { name: 'Nadia Ruiz', role: 'Design', color: '#a98bff' },
    { name: 'Theo Barnes', role: 'Engineering', color: '#4fe7c4' },
    { name: 'Mira Kapoor', role: 'Product', color: '#ffc46b' },
  ]
  const labels = [
    { name: 'Design', color: '#a98bff' },
    { name: 'Bug', color: '#f2789f' },
    { name: 'Feature', color: '#4fe7c4' },
    { name: 'Research', color: '#5bc8e8' },
  ]

  return (
    <div className="mini mini--panel">
      <div className="mini__row" style={{ marginBottom: 10 }}>
        <IconUsers size={14} style={{ color: 'var(--fg-4)' }} />
        <span style={{ fontSize: 12.5, color: 'var(--fg-2)', fontWeight: 700 }}>Team</span>
      </div>

      <div className="mini__rows">
        {people.map((p) => (
          <div className="mini__row" key={p.name}>
            <span
              className="avatar avatar--sm"
              style={{ '--tint': p.color, '--ring': 'transparent' } as React.CSSProperties}
            >
              {p.name
                .split(' ')
                .map((w) => w[0])
                .join('')}
            </span>
            <span style={{ fontSize: 12.5, color: 'var(--fg-2)', fontWeight: 600 }}>{p.name}</span>
            <span
              style={{
                marginLeft: 'auto',
                fontFamily: 'var(--font-mono)',
                fontSize: 9.5,
                color: 'var(--fg-4)',
              }}
            >
              {p.role}
            </span>
          </div>
        ))}

        <div className="mini__row" style={{ flexWrap: 'wrap', gap: 6 }}>
          <IconTag size={14} style={{ color: 'var(--fg-4)' }} />
          {labels.map((l) => (
            <span className="tag" style={{ '--tag': l.color } as React.CSSProperties} key={l.name}>
              <i aria-hidden="true" />
              {l.name}
            </span>
          ))}
        </div>

        <div className="mini__row">
          <IconCheck size={14} style={{ color: 'var(--col-done)' }} />
          <span style={{ fontSize: 12, color: 'var(--fg-3)' }}>
            Assigned Nadia · Labelled Design
          </span>
        </div>
      </div>
    </div>
  )
}
