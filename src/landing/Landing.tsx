import { ShaderBackground } from '../components/ShaderBackground'
import { Hero } from './Hero'
import { Cards, Feature, GetStarted, Principle, Proof, Surge } from './Sections'
import { IconArrowRight, IconMoon, IconSun } from '../components/Icons'
import type { Theme } from '../hooks/useTheme'

const NAV = [
  { label: 'How it works', href: '#how' },
  { label: 'Features', href: '#features' },
  { label: 'A closer look', href: '#security' },
]

interface Props {
  theme: Theme
  onToggleTheme: () => void
  onOpenBoard: () => void
}

export function Landing({ theme, onToggleTheme, onOpenBoard }: Props) {
  return (
    <>
      <ShaderBackground theme={theme} />

      <div className="lp">
        <header className="lp-nav">
          <div className="lp__inner lp-nav__inner">
            <a className="lp-brand" href="/" style={{ textDecoration: 'none' }}>
              <span className="lp-brand__mark" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="lp-brand__name">Nocturne</span>
            </a>

            <nav className="lp-nav__links" aria-label="Sections">
              {NAV.map((item) => (
                <a className="lp-nav__link" href={item.href} key={item.href}>
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="lp-nav__right">
              <button
                className="btn btn--ghost btn--icon"
                onClick={onToggleTheme}
                aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
                title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
              >
                {theme === 'dark' ? <IconSun size={17} /> : <IconMoon size={17} />}
              </button>
              <button className="btn btn--primary" onClick={onOpenBoard}>
                Open the board
              </button>
            </div>
          </div>
        </header>

        <main>
          <Hero onOpenBoard={onOpenBoard} />
          <Proof />
          <Feature />
          <Cards />
          <Surge />
          <Principle />
          <GetStarted onOpenBoard={onOpenBoard} />
        </main>

        <footer className="lp-footer">
          <div className="lp__inner lp-footer__inner">
            <span className="lp-brand">
              <span className="lp-brand__mark" aria-hidden="true">
                <i />
                <i />
                <i />
              </span>
              <span className="lp-brand__name">Nocturne</span>
            </span>
            <p className="lp-footer__note">
              A Kanban board built on Supabase with anonymous guest sessions, forced Row Level
              Security, and rather too much attention paid to the drag.
            </p>
            <nav className="lp-footer__links" aria-label="Footer">
              <button onClick={onOpenBoard}>Board</button>
              <a href="#how">How it works</a>
              <a href="#features">Features</a>
              <a href="https://supabase.com" target="_blank" rel="noreferrer">
                Supabase
              </a>
            </nav>
          </div>
        </footer>

        <button className="lp-float" onClick={onOpenBoard}>
          <i aria-hidden="true" />
          Open the board
          <IconArrowRight size={15} />
        </button>
      </div>
    </>
  )
}
