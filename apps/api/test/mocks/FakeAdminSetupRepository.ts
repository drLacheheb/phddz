import type { SetupAdminResultDto } from 'contracts'

import type {
  CreateInitialAdminRecordInput,
  IAdminSetupRepository
} from '../../src/application/ports/IAdminSetupRepository'

export class FakeAdminSetupRepository implements IAdminSetupRepository {
  private readonly records: CreateInitialAdminRecordInput[] = []

  hasAnyUser(): Promise<boolean> {
    return Promise.resolve(this.records.length > 0)
  }

  createInitialAdminIfEmpty(
    input: CreateInitialAdminRecordInput
  ): Promise<SetupAdminResultDto | null> {
    if (this.records.length > 0) {
      return Promise.resolve(null)
    }
    this.records.push(input)
    return Promise.resolve({
      id: input.userId,
      email: input.email,
      name: input.name
    })
  }

  getStoredRecords(): readonly CreateInitialAdminRecordInput[] {
    return this.records
  }
}
