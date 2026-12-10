import type { SetupAdminResultDto } from 'contracts'

export interface CreateInitialAdminRecordInput {
  userId: string
  accountId: string
  name: string
  email: string
  passwordHash: string
  now: Date
}

export interface IAdminSetupRepository {
  hasAnyUser(): Promise<boolean>
  createInitialAdminIfEmpty(
    input: CreateInitialAdminRecordInput
  ): Promise<SetupAdminResultDto | null>
}
