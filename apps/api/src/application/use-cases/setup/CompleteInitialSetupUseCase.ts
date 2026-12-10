import { randomUUID } from 'node:crypto'

import {
  SETUP_PASSWORD_MAX_LENGTH,
  SETUP_PASSWORD_MIN_LENGTH,
  type SetupAdminInput,
  type SetupAdminResultDto
} from 'contracts'

import { DomainError } from '../../../domain/errors/DomainError'
import type { IAdminSetupRepository } from '../../ports/IAdminSetupRepository'
import type { IPasswordHasher } from '../../ports/IPasswordHasher'

function normalizeSetupInput(command: SetupAdminInput): {
  name: string
  email: string
  password: string
} {
  const name = command.name.trim().replace(/\s+/g, ' ')
  const email = command.email.trim().toLowerCase()
  if (name.length === 0) {
    throw new DomainError('VALIDATION', 'Name is required')
  }
  if (!email.includes('@')) {
    throw new DomainError('VALIDATION', 'Enter a valid email address')
  }
  if (
    command.password.length < SETUP_PASSWORD_MIN_LENGTH ||
    command.password.length > SETUP_PASSWORD_MAX_LENGTH
  ) {
    throw new DomainError(
      'VALIDATION',
      `Password must be between ${String(SETUP_PASSWORD_MIN_LENGTH)} and ${String(SETUP_PASSWORD_MAX_LENGTH)} characters`
    )
  }
  return { name, email, password: command.password }
}

export class CompleteInitialSetupUseCase {
  private readonly adminSetupRepository: IAdminSetupRepository
  private readonly passwordHasher: IPasswordHasher

  constructor(adminSetupRepository: IAdminSetupRepository, passwordHasher: IPasswordHasher) {
    this.adminSetupRepository = adminSetupRepository
    this.passwordHasher = passwordHasher
  }

  async execute(command: SetupAdminInput): Promise<SetupAdminResultDto> {
    const input = normalizeSetupInput(command)

    if (await this.adminSetupRepository.hasAnyUser()) {
      throw new DomainError('CONFLICT', 'Initial setup is already complete')
    }

    const passwordHash = await this.passwordHasher.hash(input.password)
    const created = await this.adminSetupRepository.createInitialAdminIfEmpty({
      userId: randomUUID(),
      accountId: randomUUID(),
      name: input.name,
      email: input.email,
      passwordHash,
      now: new Date()
    })

    if (!created) {
      throw new DomainError('CONFLICT', 'Initial setup is already complete')
    }

    return created
  }
}
