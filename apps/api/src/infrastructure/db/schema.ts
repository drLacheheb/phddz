import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  primaryKey,
  text,
  timestamp
} from 'drizzle-orm/pg-core'

// Core Better Auth tables (admin provisioned in V1; role column ready for future tiers)
export const users = pgTable('users', {
  id: text('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name').notNull(),
  role: text('role').default('admin').notNull(),
  emailVerified: boolean('email_verified').notNull(),
  image: text('image'),
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull()
})

export const sessions = pgTable(
  'sessions',
  {
    id: text('id').primaryKey(),
    expiresAt: timestamp('expires_at').notNull(),
    token: text('token').notNull().unique(),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull(),
    ipAddress: text('ip_address'),
    userAgent: text('user_agent'),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' })
  },
  (table) => [index('sessions_user_id_idx').on(table.userId)]
)

export const accounts = pgTable(
  'accounts',
  {
    id: text('id').primaryKey(),
    accountId: text('account_id').notNull(),
    providerId: text('provider_id').notNull(),
    userId: text('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    accessToken: text('access_token'),
    refreshToken: text('refresh_token'),
    idToken: text('id_token'),
    accessTokenExpiresAt: timestamp('access_token_expires_at'),
    refreshTokenExpiresAt: timestamp('refresh_token_expires_at'),
    scope: text('scope'),
    password: text('password'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [index('accounts_user_id_idx').on(table.userId)]
)

export const verifications = pgTable('verifications', {
  id: text('id').primaryKey(),
  identifier: text('identifier').notNull(),
  value: text('value').notNull(),
  expiresAt: timestamp('expires_at').notNull(),
  createdAt: timestamp('created_at'),
  updatedAt: timestamp('updated_at')
})

// Canonical Categories (US-1.2, US-1.3)
export const universities = pgTable('universities', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  normalizedName: text('normalized_name').notNull().unique(),
  aliases: jsonb('aliases').$type<string[]>().default([]).notNull(),
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull()
})

export const materials = pgTable('materials', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  normalizedName: text('normalized_name').notNull().unique(),
  aliases: jsonb('aliases').$type<string[]>().default([]).notNull(),
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull()
})

export const specialties = pgTable('specialties', {
  id: text('id').primaryKey(),
  name: text('name').notNull(),
  normalizedName: text('normalized_name').notNull().unique(),
  aliases: jsonb('aliases').$type<string[]>().default([]).notNull(),
  createdAt: timestamp('created_at').notNull(),
  updatedAt: timestamp('updated_at').notNull()
})

// PhD Exam Papers (US-2.1, US-2.5)
export const examPapers = pgTable(
  'exam_papers',
  {
    id: text('id').primaryKey(),
    universityId: text('university_id')
      .notNull()
      .references(() => universities.id, { onDelete: 'restrict' }),
    specialtyId: text('specialty_id')
      .notNull()
      .references(() => specialties.id, { onDelete: 'restrict' }),
    year: integer('year').notNull(),
    coeff: integer('coeff').notNull(),
    language: text('language').notNull(),
    storageKey: text('storage_key').notNull().unique(),
    fileSizeBytes: integer('file_size_bytes').notNull(),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [
    index('exam_papers_university_idx').on(table.universityId),
    index('exam_papers_specialty_idx').on(table.specialtyId),
    index('exam_papers_year_created_idx').on(table.year, table.createdAt),
    index('exam_papers_coeff_idx').on(table.coeff)
  ]
)

export const examPaperMaterials = pgTable(
  'exam_paper_materials',
  {
    examPaperId: text('exam_paper_id')
      .notNull()
      .references(() => examPapers.id, { onDelete: 'cascade' }),
    materialId: text('material_id')
      .notNull()
      .references(() => materials.id, { onDelete: 'restrict' })
  },
  (table) => [
    primaryKey({ columns: [table.examPaperId, table.materialId] }),
    index('exam_paper_materials_material_idx').on(table.materialId)
  ]
)

// University Course Packs & Ordered Sheets (US-3.1, US-3.5)
export const coursePacks = pgTable(
  'course_packs',
  {
    id: text('id').primaryKey(),
    universityId: text('university_id')
      .notNull()
      .references(() => universities.id, { onDelete: 'restrict' }),
    materialId: text('material_id')
      .notNull()
      .references(() => materials.id, { onDelete: 'restrict' }),
    semester: text('semester').notNull(),
    academicYear: text('academic_year').notNull(),
    language: text('language').notNull(),
    track: text('track'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [
    index('course_packs_university_idx').on(table.universityId),
    index('course_packs_material_idx').on(table.materialId),
    index('course_packs_semester_idx').on(table.semester),
    index('course_packs_academic_year_created_idx').on(table.academicYear, table.createdAt)
  ]
)

export const courseSheets = pgTable(
  'course_sheets',
  {
    id: text('id').primaryKey(),
    coursePackId: text('course_pack_id')
      .notNull()
      .references(() => coursePacks.id, { onDelete: 'cascade' }),
    category: text('category').notNull(),
    title: text('title').notNull(),
    displayOrder: integer('display_order').notNull(),
    storageKey: text('storage_key').notNull().unique(),
    fileSizeBytes: integer('file_size_bytes').notNull(),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [
    index('course_sheets_pack_category_order_idx').on(
      table.coursePackId,
      table.category,
      table.displayOrder
    )
  ]
)

// Community Contributions & Private Admin Inbox (US-5.1, US-5.2)
export const submissions = pgTable(
  'submissions',
  {
    id: text('id').primaryKey(),
    contributorName: text('contributor_name').default('Anonymous').notNull(),
    note: text('note'),
    status: text('status').default('new').notNull(),
    adminNote: text('admin_note'),
    filesPurgedAt: timestamp('files_purged_at'),
    createdAt: timestamp('created_at').notNull(),
    updatedAt: timestamp('updated_at').notNull()
  },
  (table) => [index('submissions_status_created_idx').on(table.status, table.createdAt)]
)

export const submissionFiles = pgTable(
  'submission_files',
  {
    id: text('id').primaryKey(),
    submissionId: text('submission_id')
      .notNull()
      .references(() => submissions.id, { onDelete: 'cascade' }),
    originalFilename: text('original_filename').notNull(),
    mimeType: text('mime_type').notNull(),
    storageKey: text('storage_key').notNull().unique(),
    fileSizeBytes: integer('file_size_bytes').notNull(),
    createdAt: timestamp('created_at').notNull()
  },
  (table) => [index('submission_files_submission_idx').on(table.submissionId)]
)

export const schema = {
  users,
  sessions,
  accounts,
  verifications,
  universities,
  materials,
  specialties,
  examPapers,
  examPaperMaterials,
  coursePacks,
  courseSheets,
  submissions,
  submissionFiles
}
