import { describe, expect, it } from 'vitest'

import {
  CompleteInitialSetupUseCase,
  GetSetupStatusUseCase
} from '../../../src/application/use-cases'
import { DomainError } from '../../../src/domain'
import { FakeAdminSetupRepository } from '../../mocks/FakeAdminSetupRepository'
import { FakePasswordHasher } from '../../mocks/FakePasswordHasher'

function createSetupFixture() {
  const repository = new FakeAdminSetupRepository()
  const passwordHasher = new FakePasswordHasher()
  return {
    repository,
    getSetupStatus: new GetSetupStatusUseCase(repository),
    completeInitialSetup: new CompleteInitialSetupUseCase(repository, passwordHasher)
  }
}

describe('Initial admin setup', () => {
  it('reports setup needed when no users exist', async () => {
    const { getSetupStatus } = createSetupFixture()

    const status = await getSetupStatus.execute()

    expect(status).toEqual({ needsSetup: true })
  })

  it('creates the first admin with normalized credentials and hashed password', async () => {
    const { repository, getSetupStatus, completeInitialSetup } = createSetupFixture()

    const created = await completeInitialSetup.execute({
      name: '  Dr   Admin  ',
      email: '  ADMIN@PhDDZ.org ',
      password: 'strongpassword123'
    })

    expect(created.name).toBe('Dr Admin')
    expect(created.email).toBe('admin@phddz.org')
    expect(repository.getStoredRecords()[0]?.passwordHash).toBe('hashed:strongpassword123')
    expect(await getSetupStatus.execute()).toEqual({ needsSetup: false })
  })

  it('locks setup permanently once an admin already exists', async () => {
    const { completeInitialSetup } = createSetupFixture()
    await completeInitialSetup.execute({
      name: 'First Admin',
      email: 'first@phddz.org',
      password: 'strongpassword123'
    })

    await expect(
      completeInitialSetup.execute({
        name: 'Second Admin',
        email: 'second@phddz.org',
        password: 'anotherpassword123'
      })
    ).rejects.toThrow(DomainError)
  })

  it.each([
    { label: 'blank name', name: '   ', email: 'admin@phddz.org', password: 'strongpassword123' },
    { label: 'invalid email', name: 'Admin', email: 'not-an-email', password: 'strongpassword123' },
    { label: 'short password', name: 'Admin', email: 'admin@phddz.org', password: 'short' }
  ])('rejects $label without creating a user', async ({ name, email, password }) => {
    const { getSetupStatus, completeInitialSetup } = createSetupFixture()

    await expect(completeInitialSetup.execute({ name, email, password })).rejects.toThrow(
      DomainError
    )
    expect(await getSetupStatus.execute()).toEqual({ needsSetup: true })
  })
})
