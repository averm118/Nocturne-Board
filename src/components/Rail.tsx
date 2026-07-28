import { IconMoon, IconSearch, IconSun, IconTag, IconUsers } from './Icons'
import type { Theme } from '../hooks/useTheme'

interface Props {
  theme: Theme
  sessionTag: string
  onToggleTheme: () => void
  onSearch: () => void
  onManage: (tab: 'team' | 'labels') => void
  onExit: () => void
}

export function Rail({ theme, sessionTag, onToggleTheme, onSearch, onManage, onExit }: Props) {
  return (
    <nav className="rail" aria-label="Primary">
      <button
        className="rail__mark"
        onClick={onExit}
        aria-label="Nocturne — back to the home page"
        title="Back to the home page"
      >
        <i />
        <i />
        <i />
      </button>

      <div className="rail__nav">
        <button className="rail__btn" onClick={onSearch} title="Search — ⌘K" aria-label="Search">
          <IconSearch size={19} />
        </button>
        <span className="rail__sep" aria-hidden="true" />
        <button
          className="rail__btn"
          onClick={() => onManage('team')}
          title="Team"
          aria-label="Manage team"
        >
          <IconUsers size={19} />
        </button>
        <button
          className="rail__btn"
          onClick={() => onManage('labels')}
          title="Labels"
          aria-label="Manage labels"
        >
          <IconTag size={19} />
        </button>
      </div>

      <div className="rail__foot">
        <button
          className="rail__btn"
          onClick={onToggleTheme}
          title={theme === 'dark' ? 'Light mode' : 'Dark mode'}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
        >
          {theme === 'dark' ? <IconSun size={18} /> : <IconMoon size={18} />}
        </button>
        <span
          className="rail__avatar"
          title={`Anonymous guest session · ${sessionTag}`}
          aria-label={`Guest session ${sessionTag}`}
        >
          {sessionTag.slice(0, 2)}
        </span>
      </div>
    </nav>
  )
}
