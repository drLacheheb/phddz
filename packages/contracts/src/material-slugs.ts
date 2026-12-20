import { toUrlSlug } from './schemas/slugs'

/**
 * Builds a deterministic, URL safe ASCII slug from a material name.
 * Examples: `Machine Learning` to `machine-learning`, `C++` to `c-plus-plus`.
 */
export function toMaterialSlug(name: string): string {
  return toUrlSlug(name)
}

export interface MaterialSlugSource {
  id: string
  name: string
}

/** Falls back to the material ID when the name has no ASCII characters (e.g. Arabic only names). */
export function getMaterialSlug(material: MaterialSlugSource): string {
  return toMaterialSlug(material.name) || material.id
}

export function getMaterialHubPath(material: MaterialSlugSource): string {
  return `/materials/${encodeURIComponent(getMaterialSlug(material))}`
}

export const MATERIAL_DIRECTORY_SCOPES = ['exams', 'courses'] as const
export type MaterialDirectoryScope = (typeof MATERIAL_DIRECTORY_SCOPES)[number]
