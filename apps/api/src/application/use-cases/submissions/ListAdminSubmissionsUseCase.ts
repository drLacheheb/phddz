import {
  type AdminSubmissionsListQueryInput,
  type AdminSubmissionsListResponseDto,
  type AdminSubmissionStatusCountsDto,
  paginateItems
} from 'contracts'

import { matchesSubmissionSearchQuery } from '../../../domain/submissions/submissionTriageValidation'
import type {
  ISubmissionRepository,
  StoredSubmissionRecord
} from '../../ports/ISubmissionRepository'
import { toAdminSubmissionItemDto } from './toAdminSubmissionItemDto'

function countSubmissionStatuses(
  records: readonly StoredSubmissionRecord[]
): AdminSubmissionStatusCountsDto {
  const counts: AdminSubmissionStatusCountsDto = {
    all: records.length,
    new: 0,
    reviewed: 0,
    done: 0,
    archived: 0
  }
  for (const record of records) {
    counts[record.status] += 1
  }
  return counts
}

export class ListAdminSubmissionsUseCase {
  private readonly submissionRepository: ISubmissionRepository

  constructor(submissionRepository: ISubmissionRepository) {
    this.submissionRepository = submissionRepository
  }

  async execute(
    filters: AdminSubmissionsListQueryInput = {}
  ): Promise<AdminSubmissionsListResponseDto> {
    if (this.submissionRepository.listPage) {
      const pageResult = await this.submissionRepository.listPage(filters)
      return {
        items: pageResult.items.map(toAdminSubmissionItemDto),
        counts: pageResult.counts,
        pagination: pageResult.pagination
      }
    }

    const allRecords = await this.submissionRepository.list()
    const counts = countSubmissionStatuses(allRecords)
    const filtered = allRecords.filter((record) => {
      if (filters.status && record.status !== filters.status) {
        return false
      }
      return matchesSubmissionSearchQuery(
        {
          contributorName: record.contributorName,
          note: record.note,
          adminNote: record.adminNote,
          filenames: record.files.map((file) => file.originalFilename)
        },
        filters.query
      )
    })

    const pageSlice = paginateItems(filtered, { page: filters.page, pageSize: filters.pageSize })
    return {
      items: pageSlice.items.map(toAdminSubmissionItemDto),
      counts,
      pagination: pageSlice.pagination
    }
  }
}
