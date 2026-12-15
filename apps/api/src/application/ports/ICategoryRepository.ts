import type { CategoryCatalogDto, CategoryItemDto, CategoryKind } from 'contracts'

export interface CreateCategoryRecordInput {
  id: string
  name: string
  normalizedName: string
  aliases?: string[] | undefined
  now: Date
}

export interface RenameCategoryRecordInput {
  id: string
  name: string
  normalizedName: string
  aliases?: string[] | undefined
  now: Date
}

export interface ICategoryRepository {
  listCatalog(): Promise<CategoryCatalogDto>
  findById(kind: CategoryKind, id: string): Promise<CategoryItemDto | null>
  findByNormalizedName(kind: CategoryKind, normalizedName: string): Promise<CategoryItemDto | null>
  findManyByIds(kind: CategoryKind, ids: string[]): Promise<CategoryItemDto[]>
  create(kind: CategoryKind, input: CreateCategoryRecordInput): Promise<CategoryItemDto>
  rename(kind: CategoryKind, input: RenameCategoryRecordInput): Promise<CategoryItemDto | null>
  delete(kind: CategoryKind, id: string): Promise<boolean>
}
