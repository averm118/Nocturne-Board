import { COLUMNS } from '../lib/constants'

/** Mirrors the real board's rhythm so nothing shifts when data lands. */
const CARDS_PER_COLUMN = [3, 2, 2, 2]

export function BoardSkeleton() {
  return (
    <main className="board" aria-busy="true" aria-label="Loading board">
      {COLUMNS.map((def, i) => (
        <section
          className="column"
          key={def.id}
          style={{ '--accent': `var(${def.accent})`, '--i': i } as React.CSSProperties}
        >
          <header className="column__head">
            <div className="column__top">
              <span className="column__dot" aria-hidden="true" />
              <h2 className="column__title">{def.title}</h2>
              <span className="column__count">
                <b>&middot;&middot;</b>
              </span>
            </div>
            <p className="column__brief">{def.brief}</p>
            <span className="column__rule" aria-hidden="true" />
          </header>

          <div className="column__scroll">
            {Array.from({ length: CARDS_PER_COLUMN[i] }).map((_, j) => (
              <div className="skel-card" key={j} style={{ '--i': i * 2 + j } as React.CSSProperties}>
                <div className="skeleton" style={{ height: 12, width: '38%' }} />
                <div className="skeleton" style={{ height: 13, width: '88%' }} />
                <div className="skeleton" style={{ height: 13, width: '62%' }} />
                <div style={{ display: 'flex', gap: 8, marginTop: 3 }}>
                  <div className="skeleton" style={{ height: 18, width: 62, borderRadius: 6 }} />
                  <div
                    className="skeleton"
                    style={{ height: 20, width: 20, borderRadius: 999, marginLeft: 'auto' }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      ))}
    </main>
  )
}
