import type { Priority, Status } from './types'
import { addDays } from './utils'

/**
 * The starter board a brand-new guest lands on. An empty first screen reads as
 * a broken app; a small, opinionated board reads as a product. Every column
 * still has its own empty state once these are cleared out.
 */

export interface SeedMember {
  key: string
  name: string
  role: string
  color: string
}

export interface SeedLabel {
  key: string
  name: string
  color: string
}

export interface SeedTask {
  title: string
  description?: string
  status: Status
  priority: Priority
  due?: number | null
  assignees?: string[]
  labels?: string[]
}

export const SEED_MEMBERS: SeedMember[] = [
  { key: 'you', name: 'You', role: 'Owner', color: '#FF6A3D' },
  { key: 'nadia', name: 'Nadia Ruiz', role: 'Design', color: '#8B92F6' },
  { key: 'theo', name: 'Theo Barnes', role: 'Engineering', color: '#3ECF8E' },
  { key: 'mira', name: 'Mira Kapoor', role: 'Product', color: '#EFB661' },
]

export const SEED_LABELS: SeedLabel[] = [
  { key: 'design', name: 'Design', color: '#8B92F6' },
  { key: 'bug', name: 'Bug', color: '#F2789F' },
  { key: 'feature', name: 'Feature', color: '#3ECF8E' },
  { key: 'research', name: 'Research', color: '#5BC8E8' },
]

export const SEED_TASKS: SeedTask[] = [
  {
    title: 'Audit the onboarding flow end to end',
    description:
      'Walk the full first-run experience on a cold account and note every place a new user has to guess. Screenshot each step.',
    status: 'todo',
    priority: 'high',
    due: -1,
    assignees: ['nadia'],
    labels: ['research', 'design'],
  },
  {
    title: 'Empty states for every board column',
    description: 'Each column deserves its own line of copy rather than a shared shrug.',
    status: 'todo',
    priority: 'normal',
    due: 2,
    assignees: ['nadia', 'mira'],
    labels: ['design'],
  },
  {
    title: 'Draft the Q3 roadmap one-pager',
    status: 'todo',
    priority: 'low',
    due: 9,
    assignees: ['mira'],
  },
  {
    title: 'Drag-and-drop keyboard parity',
    description:
      'Space to lift, arrows to move, space to drop. The board should be fully usable without a pointer.',
    status: 'in_progress',
    priority: 'high',
    due: 0,
    assignees: ['theo'],
    labels: ['feature'],
  },
  {
    title: 'Row Level Security policy review',
    description: 'Confirm every table forces RLS and that no policy is broader than auth.uid().',
    status: 'in_progress',
    priority: 'normal',
    due: 3,
    assignees: ['theo', 'you'],
    labels: ['bug'],
  },
  {
    title: 'Task detail panel — comments & timeline',
    status: 'in_review',
    priority: 'normal',
    due: 1,
    assignees: ['nadia', 'theo'],
    labels: ['feature', 'design'],
  },
  {
    title: 'Fix overdue badge on the Done column',
    description: 'Completed work should not keep shouting about a date that has passed.',
    status: 'in_review',
    priority: 'low',
    assignees: ['theo'],
    labels: ['bug'],
  },
  {
    title: 'Type scale & colour tokens',
    description: 'Pink on black, blue on white. One accent, four column hues, everything derived.',
    status: 'done',
    priority: 'normal',
    assignees: ['nadia'],
    labels: ['design'],
  },
  {
    title: 'Anonymous guest sessions',
    description: 'A board on first paint, no signup wall.',
    status: 'done',
    priority: 'high',
    assignees: ['theo'],
    labels: ['feature'],
  },
]

export const seedDue = (offset: number | null | undefined): string | null =>
  offset === null || offset === undefined ? null : addDays(offset)
