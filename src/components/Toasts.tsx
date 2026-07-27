import { createPortal } from 'react-dom'
import { dismiss, useToasts } from '../lib/toast'
import { IconAlert, IconCheckCircle, IconInfo, IconX } from './Icons'

const ICON = {
  error: IconAlert,
  success: IconCheckCircle,
  info: IconInfo,
} as const

export function Toasts() {
  const toasts = useToasts()
  if (toasts.length === 0) return null

  return createPortal(
    <div className="toasts" role="status" aria-live="polite">
      {toasts.map((t) => {
        const Icon = ICON[t.tone]
        return (
          <div className="toast" data-tone={t.tone} key={t.id}>
            <Icon size={16} className="toast__icon" />
            <div style={{ minWidth: 0 }}>
              <p className="toast__title">{t.title}</p>
              {t.detail && <p className="toast__detail">{t.detail}</p>}
            </div>
            <button className="toast__close" onClick={() => dismiss(t.id)} aria-label="Dismiss">
              <IconX size={13} />
            </button>
          </div>
        )
      })}
    </div>,
    document.body,
  )
}
