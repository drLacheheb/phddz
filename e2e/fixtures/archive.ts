import { type APIRequestContext, expect } from '@playwright/test'

import { ADMIN_URL, SAMPLE_PDF_BUFFER } from './constants'

interface CategoryItem {
  id: string
  name: string
}

interface PublishedExam {
  id: string
  downloadFilename: string
}

interface PublishedCoursePack {
  id: string
}

export async function ensureCategory(
  request: APIRequestContext,
  kind: 'universities' | 'specialties' | 'materials',
  name: string
): Promise<CategoryItem> {
  const created = await request.post(`${ADMIN_URL}/api/admin/categories/${kind}`, {
    data: { name }
  })
  if (created.ok()) {
    return (await created.json()) as CategoryItem
  }
  throw new Error(`Cannot create ${kind} category ${name}: ${String(created.status())}`)
}

async function publishExam(
  request: APIRequestContext,
  input: {
    universityId: string
    specialtyId: string
    year: number
    coeff: 1 | 3
    language: 'FR' | 'EN'
    materialIds: string[]
    fileName: string
  }
): Promise<PublishedExam> {
  const response = await request.post(`${ADMIN_URL}/api/admin/exams`, {
    multipart: {
      universityId: input.universityId,
      specialtyId: input.specialtyId,
      year: String(input.year),
      coeff: String(input.coeff),
      language: input.language,
      materialIds: JSON.stringify(input.materialIds),
      file: {
        name: input.fileName,
        mimeType: 'application/pdf',
        buffer: SAMPLE_PDF_BUFFER
      }
    }
  })
  expect(response.status()).toBe(201)
  return (await response.json()) as PublishedExam
}

interface CourseInput {
  universityId: string
  materialId: string
  semester: string
  academicYear: string
  language: 'FR' | 'EN'
  track: 'LMD' | 'Ing' | null
  sheets: { category: 'cours' | 'td' | 'tp'; title: string; fileName: string }[]
}

async function createCoursePackWithSheets(
  request: APIRequestContext,
  input: CourseInput
): Promise<PublishedCoursePack> {
  const createRes = await request.post(`${ADMIN_URL}/api/admin/courses`, {
    data: {
      universityId: input.universityId,
      materialId: input.materialId,
      semester: input.semester,
      academicYear: input.academicYear,
      language: input.language,
      track: input.track
    }
  })
  expect(createRes.status()).toBe(201)
  const pack = (await createRes.json()) as PublishedCoursePack

  for (const sheet of input.sheets) {
    const uploadRes = await request.post(`${ADMIN_URL}/api/admin/courses/${pack.id}/sheets`, {
      multipart: {
        category: sheet.category,
        title: sheet.title,
        files: {
          name: sheet.fileName,
          mimeType: 'application/pdf',
          buffer: SAMPLE_PDF_BUFFER
        }
      }
    })
    expect(uploadRes.status()).toBe(201)
  }

  return pack
}

async function seedCatalog(request: APIRequestContext) {
  const usthb = await ensureCategory(request, 'universities', 'USTHB')
  const esi = await ensureCategory(request, 'universities', 'ESI Algiers')
  const oran = await ensureCategory(request, 'universities', 'Oran 1')
  const ai = await ensureCategory(request, 'specialties', 'Artificial Intelligence')
  const ds = await ensureCategory(request, 'specialties', 'Data Science')
  const ml = await ensureCategory(request, 'materials', 'Machine Learning')
  const dl = await ensureCategory(request, 'materials', 'Deep Learning')
  const algo = await ensureCategory(request, 'materials', 'Algorithms')
  const compilation = await ensureCategory(request, 'materials', 'Compilation')
  const os = await ensureCategory(request, 'materials', 'Operating Systems')
  const emptyMaterial = await ensureCategory(request, 'materials', 'Hidden Empty Material')

  // Attach bilingual & shorthand search aliases (US-1.3)
  expect(
    (
      await request.patch(`${ADMIN_URL}/api/admin/categories/universities/${usthb.id}`, {
        data: { name: usthb.name, aliases: ['Bab Ezzouar', 'Houari Boumediene'] }
      })
    ).status()
  ).toBe(200)
  expect(
    (
      await request.patch(`${ADMIN_URL}/api/admin/categories/materials/${algo.id}`, {
        data: { name: algo.name, aliases: ['algorithmique', 'complexité', 'الخوارزميات'] }
      })
    ).status()
  ).toBe(200)

  return { usthb, esi, oran, ai, ds, ml, dl, algo, compilation, os, emptyMaterial }
}

type Catalog = Awaited<ReturnType<typeof seedCatalog>>
async function seedExams(
  request: APIRequestContext,
  { usthb, esi, ai, ds, ml, dl, algo }: Catalog
) {
  const aiCoeff3 = await publishExam(request, {
    universityId: usthb.id,
    specialtyId: ai.id,
    year: 2025,
    coeff: 3,
    language: 'FR',
    materialIds: [ml.id, dl.id],
    fileName: 'raw_ai_c3.pdf'
  })
  const aiCoeff1 = await publishExam(request, {
    universityId: usthb.id,
    specialtyId: ai.id,
    year: 2025,
    coeff: 1,
    language: 'FR',
    materialIds: [algo.id],
    fileName: 'raw_ai_c1.pdf'
  })
  const dsSolo = await publishExam(request, {
    universityId: esi.id,
    specialtyId: ds.id,
    year: 2024,
    coeff: 3,
    language: 'EN',
    materialIds: [ml.id],
    fileName: 'raw_ds_en.pdf'
  })

  return { aiCoeff3, aiCoeff1, dsSolo }
}

async function seedCourses(request: APIRequestContext, catalog: Catalog) {
  const { usthb, esi, ml, compilation, os } = catalog
  const compilationPack = await createCoursePackWithSheets(request, {
    universityId: usthb.id,
    materialId: compilation.id,
    semester: 'S5',
    academicYear: '2024/2025',
    language: 'FR',
    track: 'LMD',
    sheets: [
      { category: 'cours', title: 'Cours Complet', fileName: 'cours.pdf' },
      { category: 'td', title: 'TD 01: Lexical Analysis', fileName: 'td01.pdf' },
      { category: 'td', title: 'TD 02: LL(1) Parsing', fileName: 'td02.pdf' },
      { category: 'tp', title: 'TP 01: Flex', fileName: 'tp01.pdf' }
    ]
  })
  const osPack = await createCoursePackWithSheets(request, {
    universityId: esi.id,
    materialId: os.id,
    semester: 'S4',
    academicYear: '2024/2025',
    language: 'EN',
    track: 'Ing',
    sheets: [{ category: 'td', title: 'TD 01: Processes', fileName: 'os_td01.pdf' }]
  })
  const mlPack = await createCoursePackWithSheets(request, {
    universityId: usthb.id,
    materialId: ml.id,
    semester: 'S7',
    academicYear: '2024/2025',
    language: 'FR',
    track: 'LMD',
    sheets: [
      { category: 'td', title: 'TD 01: Supervised Learning', fileName: 'ml_td01.pdf' },
      { category: 'tp', title: 'TP 01: Linear Regression', fileName: 'ml_tp01.pdf' }
    ]
  })

  return { compilationPack, osPack, mlPack }
}

export async function seedPublicArchive(request: APIRequestContext) {
  const catalog = await seedCatalog(request)
  const { oran, emptyMaterial } = catalog
  const exams = await seedExams(request, catalog)
  const courses = await seedCourses(request, catalog)
  const emptyPack = await createCoursePackWithSheets(request, {
    universityId: oran.id,
    materialId: emptyMaterial.id,
    semester: 'S5',
    academicYear: '2024/2025',
    language: 'FR',
    track: null,
    sheets: []
  })

  return {
    ...exams,
    ...courses,
    emptyPack,
    examPath: `/exams/${exams.aiCoeff3.id}`,
    coursePackPath: `/courses/${courses.compilationPack.id}`,
    materialSlug: 'machine-learning'
  }
}
