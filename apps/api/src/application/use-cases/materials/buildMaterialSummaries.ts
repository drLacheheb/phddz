import { type CategoryItemDto, getMaterialSlug, type PublicMaterialSummaryDto } from 'contracts'

import type { StoredCoursePackRecord } from '../../ports/ICoursePackRepository'
import type { StoredExamPaperRecord } from '../../ports/IExamPaperRepository'

interface MaterialStats {
  examCount: number
  coursePackCount: number
  updatedAt: Date
}

type CountField = 'examCount' | 'coursePackCount'

function recordUsage(
  stats: Map<string, MaterialStats>,
  materialId: string,
  usage: { field: CountField; updatedAt: Date }
): void {
  const current = stats.get(materialId) ?? {
    examCount: 0,
    coursePackCount: 0,
    updatedAt: usage.updatedAt
  }
  current[usage.field] += 1
  if (usage.updatedAt > current.updatedAt) {
    current.updatedAt = usage.updatedAt
  }
  stats.set(materialId, current)
}

function collectMaterialStats(
  exams: StoredExamPaperRecord[],
  coursePacks: StoredCoursePackRecord[]
): Map<string, MaterialStats> {
  const stats = new Map<string, MaterialStats>()
  for (const exam of exams) {
    for (const material of exam.materials) {
      recordUsage(stats, material.id, { field: 'examCount', updatedAt: exam.updatedAt })
    }
  }
  for (const pack of coursePacks) {
    if (pack.counts.total > 0) {
      recordUsage(stats, pack.materialId, { field: 'coursePackCount', updatedAt: pack.updatedAt })
    }
  }
  return stats
}

/**
 * Aggregates exam and non empty course pack counts per canonical material.
 * Materials with zero published usage are excluded (CON-6).
 */
export function buildMaterialSummaries(
  materials: CategoryItemDto[],
  sources: { exams: StoredExamPaperRecord[]; coursePacks: StoredCoursePackRecord[] }
): PublicMaterialSummaryDto[] {
  const stats = collectMaterialStats(sources.exams, sources.coursePacks)

  return materials
    .flatMap((material) => {
      const usage = stats.get(material.id)
      if (!usage) {
        return []
      }
      return [
        {
          id: material.id,
          name: material.name,
          slug: getMaterialSlug(material),
          examCount: usage.examCount,
          coursePackCount: usage.coursePackCount,
          updatedAt: usage.updatedAt.toISOString()
        }
      ]
    })
    .sort((left, right) => left.name.localeCompare(right.name))
}
