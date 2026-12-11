import type {
  ActiveUniversitySummaryDto,
  CategoryItemDto,
  PublicDiscoveryResponseDto,
  RecentArchiveItemDto
} from 'contracts'

import type { ICategoryRepository } from '../../ports/ICategoryRepository'
import type {
  ICoursePackRepository,
  StoredCoursePackRecord
} from '../../ports/ICoursePackRepository'
import type { IExamPaperRepository, StoredExamPaperRecord } from '../../ports/IExamPaperRepository'
import { toCoursePackDto } from '../courses/coursePackMapper'
import { toExamPaperDto } from '../exams/examPaperMapper'
import { buildMaterialSummaries } from '../materials/buildMaterialSummaries'

const MAX_RECENT_ITEMS = 4

function incrementCount(
  counts: Map<string, { examCount: number; coursePackCount: number }>,
  universityId: string,
  field: 'examCount' | 'coursePackCount'
): void {
  const current = counts.get(universityId) ?? { examCount: 0, coursePackCount: 0 }
  current[field] += 1
  counts.set(universityId, current)
}

function buildActiveUniversities(
  universities: CategoryItemDto[],
  exams: StoredExamPaperRecord[],
  nonEmptyPacks: StoredCoursePackRecord[]
): ActiveUniversitySummaryDto[] {
  const counts = new Map<string, { examCount: number; coursePackCount: number }>()
  for (const exam of exams) {
    incrementCount(counts, exam.universityId, 'examCount')
  }
  for (const pack of nonEmptyPacks) {
    incrementCount(counts, pack.universityId, 'coursePackCount')
  }

  return universities
    .flatMap((university) => {
      const entry = counts.get(university.id)
      if (!entry) {
        return []
      }
      const resourceCount = entry.examCount + entry.coursePackCount
      return [
        {
          id: university.id,
          name: university.name,
          examCount: entry.examCount,
          coursePackCount: entry.coursePackCount,
          resourceCount
        }
      ]
    })
    .sort(
      (left, right) =>
        right.resourceCount - left.resourceCount || left.name.localeCompare(right.name)
    )
}

function buildRecentItems(
  exams: StoredExamPaperRecord[],
  nonEmptyPacks: StoredCoursePackRecord[]
): RecentArchiveItemDto[] {
  const mixed = [
    ...exams.map((exam) => ({
      createdMs: exam.createdAt.getTime(),
      item: { kind: 'exam', exam: toExamPaperDto(exam) } satisfies RecentArchiveItemDto
    })),
    ...nonEmptyPacks.map((pack) => ({
      createdMs: pack.createdAt.getTime(),
      item: { kind: 'coursePack', pack: toCoursePackDto(pack) } satisfies RecentArchiveItemDto
    }))
  ]

  return mixed
    .sort((left, right) => right.createdMs - left.createdMs)
    .slice(0, MAX_RECENT_ITEMS)
    .map((entry) => entry.item)
}

export class GetPublicDiscoveryUseCase {
  private readonly categoryRepository: ICategoryRepository
  private readonly examPaperRepository: IExamPaperRepository
  private readonly coursePackRepository: ICoursePackRepository

  constructor(
    categoryRepository: ICategoryRepository,
    examPaperRepository: IExamPaperRepository,
    coursePackRepository: ICoursePackRepository
  ) {
    this.categoryRepository = categoryRepository
    this.examPaperRepository = examPaperRepository
    this.coursePackRepository = coursePackRepository
  }

  async execute(): Promise<PublicDiscoveryResponseDto> {
    const [catalog, exams, coursePacks] = await Promise.all([
      this.categoryRepository.listCatalog(),
      this.examPaperRepository.list({}),
      this.coursePackRepository.list({})
    ])
    const nonEmptyPacks = coursePacks.filter((pack) => pack.counts.total > 0)

    const activeMaterials = buildMaterialSummaries(catalog.materials, {
      exams,
      coursePacks: nonEmptyPacks
    }).sort(
      (left, right) =>
        right.examCount + right.coursePackCount - (left.examCount + left.coursePackCount) ||
        left.name.localeCompare(right.name)
    )
    const activeUniversities = buildActiveUniversities(catalog.universities, exams, nonEmptyPacks)

    return {
      totals: {
        exams: exams.length,
        coursePacks: nonEmptyPacks.length,
        universities: activeUniversities.length,
        materials: activeMaterials.length
      },
      activeMaterials,
      activeUniversities,
      recentItems: buildRecentItems(exams, nonEmptyPacks)
    }
  }
}
