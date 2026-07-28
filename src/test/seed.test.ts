import { beforeEach, describe, expect, it } from 'vitest'
import { createSandboxData } from '../lib/sandboxData'

/**
 * Regression cover for a first-run guard that judged freshness on the task
 * count alone.
 *
 * Clearing the board is something people do deliberately, and an empty `tasks`
 * table is not evidence of an untouched account. Against Postgres the second
 * pass hit `labels`' unique (user_id, name) and surfaced as "Could not create
 * your labels" — after quietly inserting a second copy of the whole team into
 * `members`, which carries no such constraint.
 */
describe('first-run seeding', () => {
  beforeEach(() => localStorage.clear())

  const open = async () => {
    const client = createSandboxData()
    await client.signIn()
    await client.seed()
    return client
  }

  it('fills an untouched board', async () => {
    const { tasks, members, labels } = await (await open()).loadBoard()
    expect(tasks.length).toBeGreaterThan(0)
    expect(members.length).toBeGreaterThan(0)
    expect(labels.length).toBeGreaterThan(0)
  })

  it('leaves a board that someone has emptied alone', async () => {
    const first = await open()
    const seeded = await first.loadBoard()
    for (const task of seeded.tasks) await first.deleteTask(task.id)

    // A reload: fresh client, same persisted state.
    const second = await open()
    const after = await second.loadBoard()

    expect(after.tasks).toHaveLength(0)
    expect(after.members).toHaveLength(seeded.members.length)
    expect(after.labels).toHaveLength(seeded.labels.length)
  })

  it('does not duplicate the team when reopened repeatedly', async () => {
    const seeded = await (await open()).loadBoard()
    await open()
    const after = await (await open()).loadBoard()

    expect(after.members).toHaveLength(seeded.members.length)
    expect(after.labels).toHaveLength(seeded.labels.length)
    expect(after.tasks).toHaveLength(seeded.tasks.length)
  })
})
