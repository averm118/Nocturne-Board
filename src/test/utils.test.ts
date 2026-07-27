import { describe, expect, it } from 'vitest'
import { addDays, daysUntil, formatDue, initials, positionFor, today } from '../lib/utils'
import type { Task } from '../lib/types'

const at = (position: number, id = String(position)): Task => ({
  id,
  title: id,
  description: null,
  status: 'todo',
  priority: 'normal',
  due_date: null,
  position,
  created_at: '2026-01-01T00:00:00.000Z',
  updated_at: '2026-01-01T00:00:00.000Z',
  assignee_ids: [],
  label_ids: [],
})

describe('positionFor — sparse float ordering', () => {
  it('seeds an empty column', () => {
    expect(positionFor([], 0)).toBe(1000)
  })

  it('lands above the first card', () => {
    expect(positionFor([at(1000)], 0)).toBeLessThan(1000)
  })

  it('lands below the last card', () => {
    expect(positionFor([at(1000), at(2000)], 2)).toBeGreaterThan(2000)
  })

  it('splits the gap between neighbours', () => {
    expect(positionFor([at(1000), at(2000)], 1)).toBe(1500)
  })

  it('keeps producing distinct positions when repeatedly inserting in place', () => {
    const column = [at(1000, 'a'), at(2000, 'b')]
    let previous = -Infinity
    for (let i = 0; i < 12; i++) {
      const p = positionFor(column, 1)
      expect(p).not.toBe(previous)
      expect(p).toBeGreaterThan(column[0].position)
      expect(p).toBeLessThan(column[1].position)
      column.splice(1, 0, at(p, `n${i}`))
      previous = p
    }
  })
})

describe('due dates', () => {
  it('measures whole days in local time', () => {
    expect(daysUntil(today())).toBe(0)
    expect(daysUntil(addDays(3))).toBe(3)
    expect(daysUntil(addDays(-2))).toBe(-2)
  })

  it('reads as prose near today', () => {
    expect(formatDue(today())).toBe('Today')
    expect(formatDue(addDays(1))).toBe('Tomorrow')
    expect(formatDue(addDays(-4))).toBe('4d overdue')
    expect(formatDue(addDays(3))).toBe('In 3d')
  })
})

describe('initials', () => {
  it('takes first and last for full names', () => {
    expect(initials('Nadia Ruiz')).toBe('NR')
    expect(initials('Mira Devi Kapoor')).toBe('MK')
  })

  it('falls back to two letters for a single word', () => {
    expect(initials('You')).toBe('YO')
  })

  it('survives empty input', () => {
    expect(initials('   ')).toBe('?')
  })
})
