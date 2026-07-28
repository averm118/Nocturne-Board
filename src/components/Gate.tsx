import { IconAlert, IconArrowRight, IconDatabase, IconExternal } from './Icons'
import { ShaderBackground } from './ShaderBackground'
import { useTheme } from '../hooks/useTheme'

/** The gates render before the board exists, so they carry their own field. */
function Atmosphere() {
  const { theme } = useTheme()
  return <ShaderBackground theme={theme} />
}

/** Shown while the guest session is being established. */
export function BootGate() {
  return (
    <div className="gate">
      <Atmosphere />
      <div className="boot">
        <div className="boot__bars" aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </div>
        <p className="boot__text">Opening your board…</p>
      </div>
    </div>
  )
}

/** Shown when the Supabase env vars are missing or still placeholders. */
export function SetupGate({ onSandbox }: { onSandbox: () => void }) {
  return (
    <div className="gate">
      <Atmosphere />
      <div className="gate__card">
        <span className="gate__eyebrow mono">
          <IconDatabase size={13} />
          Connect a database
        </span>

        <h1 className="gate__title">
          Nocturne needs a <em>Supabase</em> project.
        </h1>

        <p className="gate__lede">
          The board stores every task, member, label, comment and activity entry in Postgres, behind
          Row Level Security, using an anonymous guest session. Three minutes of setup and it is
          yours.
        </p>

        <ol className="gate__steps">
          <li className="gate__step">
            <div>
              Create a free project at <a href="https://supabase.com/dashboard" target="_blank" rel="noreferrer">supabase.com/dashboard <IconExternal size={11} style={{ display: 'inline', verticalAlign: '-1px' }} /></a>.
            </div>
          </li>
          <li className="gate__step">
            <div>
              Open the SQL Editor and run <code>supabase/schema.sql</code> from this repository.
            </div>
          </li>
          <li className="gate__step">
            <div>
              Under <b>Authentication → Sign In / Providers</b>, enable <b>Anonymous sign-ins</b>.
            </div>
          </li>
          <li className="gate__step">
            <div>
              Copy <code>.env.example</code> to <code>.env.local</code>, paste your project URL and
              the <b>public anon</b> key, then restart <code>npm run dev</code>.
            </div>
          </li>
        </ol>

        <div className="gate__actions">
          <button className="btn btn--primary" onClick={onSandbox}>
            Explore the board first
            <IconArrowRight size={15} />
          </button>
          <span className="gate__hint" style={{ margin: 0 }}>
            Runs on local storage — no account, nothing leaves this browser.
          </span>
        </div>
      </div>
    </div>
  )
}

/** Shown when sign-in, seeding or the first load failed. */
export function ErrorGate({
  message,
  hint,
  onRetry,
  onSandbox,
}: {
  message: string
  hint?: string
  onRetry: () => void
  onSandbox: () => void
}) {
  return (
    <div className="gate">
      <Atmosphere />
      <div className="gate__card">
        <span className="gate__eyebrow mono" style={{ color: 'var(--danger)' }}>
          <IconAlert size={13} />
          Could not connect
        </span>

        <h1 className="gate__title">{message}</h1>

        {hint && <p className="gate__lede">{hint}</p>}

        <p className="gate__hint">
          Nothing has been lost — your tasks live in Postgres and will be here when the connection
          is.
        </p>

        <div className="gate__actions" style={{ marginTop: 24 }}>
          <button className="btn btn--primary" onClick={onRetry}>
            Try again
          </button>
          <button className="btn" onClick={onSandbox}>
            Continue in local sandbox
          </button>
        </div>
      </div>
    </div>
  )
}
