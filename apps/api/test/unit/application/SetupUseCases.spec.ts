import { beforeEach, describe, expect, it } from 'vitest'

import {
  CompleteInitialSetupUseCase,
  GetSetupStatusUseCase
} from '../../../src/application/use-cases'
import { DomainError } from '../../../src/domain'
import { FakeAdminSetupRepository } from '../../mocks/FakeAdminSetupRepository'
import { FakePasswordHasher } from '../../mocks/FakePasswordHasher'

describe('Initial admin setup use cases', () => {
  let repository: FakeAdminSetupRepository
  let passwordHasher: FakePasswordHasher
  let getSetupStatus: GetSetupStatusUseCase
  let completeInitialSetup: CompleteInitialSetupUseCase

  beforeEach(() => {
    repository = new FakeAdminSetupRepository()
    passwordHasher = new FakePasswordHasher()
    getSetupStatus = new GetSetupStatusUseCase(repository)
    completeInitialSetup = new CompleteInitialSetupUseCase(repository, passwordHasher)
  })

  it('reports needsSetup true when empty and locks permanently after creating the first admin', async () => {
    expect(await getSetupStatus.execute()).toEqual({ needsSetup: true })

    const created = await completeInitialSetup.execute({
      name: '  Dr   Admin  ',
      email: '  ADMIN@PhDDZ.org ',
      password: 'strongpassword123'
    })

    expect(created.name).toBe('Dr Admin')
    expect(created.email).toBe('admin@phddz.org')
    expect(repository.getStoredRecords()[0]?.passwordHash).toBe('hashed:strongpassword123')
    expect(await getSetupStatus.execute()).toEqual({ needsSetup: false })

    await expect(
      completeInitialSetup.execute({
        name: 'Second Admin',
        email: 'second@phddz.org',
        password: 'anotherpassword123'
      })
    ).rejects.toThrow(DomainError)
  })

  it('rejects weak passwords or blank names without creating a user', async () => {
    await expect(
      completeInitialSetup.execute({
        name: '   ',
        email: 'admin@phddz.org',
        password: 'strongpassword123'
      })
    ).rejects.toThrow(DomainError)

    await expect(
      completeInitialSetup.execute({
        name: 'Admin',
        email: 'admin@phddz.org',
        password: 'short'
      })
    ).rejects.toThrow(DomainError)

    expect(await getSetupStatus.execute()).toEqual({ needsSetup: true })
  })
})
