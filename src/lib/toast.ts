import { useSyncExternalStore } from 'react'
import { uid } from './utils'

export type ToastTone = 'info' | 'success' | 'error'

export interface Toast {
  id: string
  tone: ToastTone
  title: string
  detail?: string
}

/**
 * A module-level store so any layer — including the data client — can raise a
 * message without threading a callback through the whole tree.
 */
let toasts: Toast[] = []
const listeners = new Set<() => void>()

function emit() {
  for (const fn of listeners) fn()
}

function push(tone: ToastTone, title: string, detail?: string): string {
  const id = uid()
  toasts = [...toasts, { id, tone, title, detail }].slice(-4)
  emit()
  window.setTimeout(() => dismiss(id), tone === 'error' ? 7000 : 4000)
  return id
}

export function dismiss(id: string) {
  toasts = toasts.filter((t) => t.id !== id)
  emit()
}

export const toast = {
  info: (title: string, detail?: string) => push('info', title, detail),
  success: (title: string, detail?: string) => push('success', title, detail),
  error: (title: string, detail?: string) => push('error', title, detail),
}

export function useToasts(): Toast[] {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn)
      return () => listeners.delete(fn)
    },
    () => toasts,
    () => toasts,
  )
}
