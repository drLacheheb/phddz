import type { SetupStatusDto } from 'contracts'

import type { IAdminSetupRepository } from '../../ports/IAdminSetupRepository'

export class GetSetupStatusUseCase {
  private readonly adminSetupRepository: IAdminSetupRepository

  constructor(adminSetupRepository: IAdminSetupRepository) {
    this.adminSetupRepository = adminSetupRepository
  }

  async execute(): Promise<SetupStatusDto> {
    const hasUsers = await this.adminSetupRepository.hasAnyUser()
    return { needsSetup: !hasUsers }
  }
}
