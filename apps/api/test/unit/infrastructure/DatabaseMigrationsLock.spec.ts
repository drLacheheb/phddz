import { describe, expect, it } from 'vitest'

import { runWithAdvisoryLock } from '../../../src/infrastructure/db'

describe('Database migration advisory lock helper', () => {
  it('acquires the lock before running migrations and releases it after completion', async () => {
    const events: string[] = []

    await runWithAdvisoryLock(
      () => {
        events.push('acquire')
        return Promise.resolve()
      },
      () => {
        events.push('release')
        return Promise.resolve()
      },
      () => {
        events.push('migrate')
        return Promise.resolve()
      }
    )

    expect(events).toEqual(['acquire', 'migrate', 'release'])
  })

  it('always releases the lock when the migration task throws', async () => {
    const events: string[] = []

    await expect(
      runWithAdvisoryLock(
        () => {
          events.push('acquire')
          return Promise.resolve()
        },
        () => {
          events.push('release')
          return Promise.resolve()
        },
        () => {
          events.push('migrate')
          return Promise.reject(new Error('DDL failed'))
        }
      )
    ).rejects.toThrow('DDL failed')

    expect(events).toEqual(['acquire', 'migrate', 'release'])
  })

  it('does not call release when acquiring the lock fails', async () => {
    const events: string[] = []

    await expect(
      runWithAdvisoryLock(
        () => {
          events.push('acquire-fail')
          return Promise.reject(new Error('Connection refused'))
        },
        () => {
          events.push('release')
          return Promise.resolve()
        },
        () => {
          events.push('migrate')
          return Promise.resolve()
        }
      )
    ).rejects.toThrow('Connection refused')

    expect(events).toEqual(['acquire-fail'])
  })
})
