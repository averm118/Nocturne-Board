import { IconArrowRight, IconCalendar, IconCheck } from '../components/Icons'

/** Decorative nodes echoing the reference's work-graph hero — but built from
 *  the board's own vocabulary: a task, a status move, a due chip, a ship. */
function Graph() {
  return (
    <div className="lp-graph" aria-hidden="true">
      <svg
        className="lp-graph__wires"
        viewBox="0 0 1440 760"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        {/* Every path terminates in the outer third — the middle belongs to
            the headline, and wires crossing type reads as clutter. */}
        <path
          d="M120 110 C 270 110, 260 300, 380 306"
          stroke="var(--accent)"
          opacity="0.42"
          style={{ animationDelay: '400ms' }}
        />
        <path
          d="M180 270 C 300 270, 300 430, 410 442"
          stroke="var(--col-review)"
          opacity="0.36"
          style={{ animationDelay: '560ms' }}
        />
        <path
          d="M1320 96 C 1180 96, 1190 300, 1062 306"
          stroke="var(--accent)"
          opacity="0.42"
          style={{ animationDelay: '480ms' }}
        />
        <path
          d="M1280 290 C 1150 290, 1140 470, 1020 478"
          stroke="var(--col-done)"
          opacity="0.36"
          style={{ animationDelay: '640ms' }}
        />
        <path
          d="M250 640 C 360 640, 380 556, 452 552"
          stroke="var(--col-progress)"
          opacity="0.32"
          style={{ animationDelay: '760ms' }}
        />
        <path
          d="M1200 660 C 1090 660, 1066 566, 992 562"
          stroke="var(--col-done)"
          opacity="0.32"
          style={{ animationDelay: '840ms' }}
        />
      </svg>

      <div className="lp-node lp-node--a" style={{ '--tint': 'var(--col-todo)' } as React.CSSProperties}>
        <span className="lp-node__dot" />
        Audit the onboarding flow
      </div>

      <div
        className="lp-node lp-node--b"
        style={{ '--tint': 'var(--col-progress)' } as React.CSSProperties}
      >
        <span className="lp-node__chip">In Progress</span>
        <span className="lp-node__faces">
          <span
            className="avatar avatar--sm"
            style={{ '--tint': '#4fe7c4', '--ring': 'var(--elev-3)' } as React.CSSProperties}
          >
            TB
          </span>
          <span
            className="avatar avatar--sm"
            style={{ '--tint': '#a98bff', '--ring': 'var(--elev-3)' } as React.CSSProperties}
          >
            NR
          </span>
        </span>
      </div>

      <div
        className="lp-node lp-node--c"
        style={{ '--tint': 'var(--col-review)' } as React.CSSProperties}
      >
        <span className="lp-node__dot" />
        Moved to In Review
      </div>

      <div className="lp-node lp-node--d" style={{ '--tint': 'var(--accent)' } as React.CSSProperties}>
        <IconCalendar size={13} style={{ color: 'var(--accent)' }} />
        Due tomorrow
      </div>

      <div
        className="lp-node lp-node--e"
        style={{ '--tint': 'var(--col-review)' } as React.CSSProperties}
      >
        <span className="lp-node__chip">Design</span>
        <span className="lp-node__chip" style={{ '--tint': 'var(--col-done)' } as React.CSSProperties}>
          Feature
        </span>
      </div>

      <div className="lp-node lp-node--f" style={{ '--tint': 'var(--col-done)' } as React.CSSProperties}>
        <IconCheck size={14} style={{ color: 'var(--col-done)' }} />
        Shipped this cycle
      </div>
    </div>
  )
}

export function Hero({ onOpenBoard }: { onOpenBoard: () => void }) {
  return (
    <section className="lp-hero">
      <div className="lp-hero__grid" aria-hidden="true" />
      <Graph />

      <div className="lp__inner lp-hero__inner">
        <h1 className="lp-hero__title">
          The board your team <b>actually</b> opens
        </h1>

        <p className="lp-hero__sub">
          Drag work across four columns. Assign it, label it, argue about it in the comments — and
          watch the timeline write itself. Every row locked to you by Row Level Security.
        </p>

        <div className="lp-hero__cta">
          <button className="btn btn--primary btn--lg" onClick={onOpenBoard}>
            Open the board
            <IconArrowRight size={16} />
          </button>
          <a className="btn btn--lg" href="#how" style={{ textDecoration: 'none' }}>
            See how it works
          </a>
        </div>

        <p className="lp-hero__note">No signup · guest session on first paint</p>
      </div>
    </section>
  )
}
