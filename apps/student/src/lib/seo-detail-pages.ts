import {
  type CoursePackDetailDto,
  type ExamPaperDto,
  getCoursePackDetailPath,
  getExamDetailPath,
  type PublicMaterialHubResponseDto
} from 'contracts'
import type { LanguageCode } from 'i18n'

import {
  buildBreadcrumbList,
  formatSeoDescription,
  formatSeoTitle,
  MAX_SEO_TITLE_LENGTH,
  shortenUniversityName
} from './seo'
import type { PageSeoMetadata } from './seo-archive-pages'

interface DetailSeoBaseInput {
  siteUrl: string
  language: LanguageCode
  canonicalPath: string
}

function getOtherLanguage(language: LanguageCode): LanguageCode {
  return language === 'ar' ? 'en' : 'ar'
}

function buildExamTitleForLanguage(exam: ExamPaperDto | null, language: LanguageCode): string {
  if (!exam) {
    return language === 'ar'
      ? formatSeoTitle('ورقة الامتحان غير موجودة')
      : formatSeoTitle('Exam Not Found')
  }
  const coeffText =
    language === 'ar' ? `معامل ${String(exam.coeff)}` : `Coeff ${String(exam.coeff)}`
  const fullSuffix = `${coeffText} (${exam.universityName} ${String(exam.year)})`
  if (`${exam.specialtyName} ${fullSuffix} | PhDDZ`.length <= MAX_SEO_TITLE_LENGTH) {
    return formatSeoTitle(exam.specialtyName, fullSuffix)
  }
  const shortUniversity = shortenUniversityName(exam.universityName)
  return formatSeoTitle(
    exam.specialtyName,
    `${coeffText} (${shortUniversity} ${String(exam.year)})`
  )
}

function buildExamDescription(exam: ExamPaperDto | null, language: LanguageCode): string {
  if (!exam) {
    return language === 'ar'
      ? 'تعذر العثور على ورقة امتحان الدكتوراه المطلوبة في أرشيف PhDDZ.'
      : 'The requested PhD exam paper could not be found in the PhDDZ archive.'
  }
  const materials = exam.materials.map((material) => material.name).join(', ')
  if (language === 'ar') {
    const label = `${exam.specialtyName} معامل ${String(exam.coeff)} (${exam.universityName} ${String(exam.year)})`
    const suffix = materials ? ` في المقاييس: ${materials}.` : '.'
    return formatSeoDescription(
      `عاين وحمّل ورقة مسابقة الدكتوراه ${label} (${exam.language})${suffix}`
    )
  }
  const label = `${exam.specialtyName} Coeff ${String(exam.coeff)} (${exam.universityName} ${String(exam.year)})`
  const suffix = materials ? ` covering ${materials}.` : '.'
  return formatSeoDescription(
    `Preview and download ${label} (${exam.language}) Concours de Doctorat CS exam paper${suffix}`
  )
}

function buildExamJsonLd(
  input: DetailSeoBaseInput & { exam: ExamPaperDto }
): Record<string, unknown> {
  const { siteUrl, language, canonicalPath, exam } = input
  const canonicalUrl = `${siteUrl}${canonicalPath}`
  const examLabel = `${exam.specialtyName} Coeff ${String(exam.coeff)} (${exam.universityName} ${String(exam.year)})`
  const materialSummary = exam.materials.map((material) => material.name).join(', ')

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LearningResource',
        name: examLabel,
        url: canonicalUrl,
        inLanguage: exam.language === 'EN' ? 'en' : 'fr',
        isAccessibleForFree: true,
        learningResourceType: 'Exam',
        educationalLevel: 'PhD Entrance Exam (Concours de Doctorat)',
        encodingFormat: 'application/pdf',
        about: exam.specialtyName,
        keywords: materialSummary,
        datePublished: exam.createdAt,
        dateModified: exam.updatedAt,
        isPartOf: { '@id': `${siteUrl}/#website` },
        provider: { '@type': 'CollegeOrUniversity', name: exam.universityName }
      },
      buildBreadcrumbList(siteUrl, language, [
        { name: language === 'ar' ? 'امتحانات الدكتوراه' : 'PhD Exams', url: `${siteUrl}/exams` },
        { name: examLabel, url: canonicalUrl }
      ])
    ]
  }
}

export function buildExamDetailSeo(
  input: DetailSeoBaseInput & { exam: ExamPaperDto | null }
): PageSeoMetadata {
  const { language, exam } = input
  return {
    title: buildExamTitleForLanguage(exam, language),
    alternateTitle: buildExamTitleForLanguage(exam, getOtherLanguage(language)),
    description: buildExamDescription(exam, language),
    jsonLd: exam ? buildExamJsonLd({ ...input, exam }) : undefined
  }
}

function buildCourseTitleForLanguage(
  pack: CoursePackDetailDto | null,
  language: LanguageCode
): string {
  if (!pack) {
    return language === 'ar'
      ? formatSeoTitle('حزمة الدروس غير موجودة')
      : formatSeoTitle('Course Pack Not Found')
  }
  const fullSuffix = `(${pack.universityName} ${pack.semester} ${pack.academicYear})`
  if (`${pack.materialName} ${fullSuffix} | PhDDZ`.length <= MAX_SEO_TITLE_LENGTH) {
    return formatSeoTitle(pack.materialName, fullSuffix)
  }
  const shortUniversity = shortenUniversityName(pack.universityName)
  return formatSeoTitle(
    pack.materialName,
    `(${shortUniversity} ${pack.semester} ${pack.academicYear})`
  )
}

function buildCourseDescription(pack: CoursePackDetailDto | null, language: LanguageCode): string {
  if (!pack) {
    return language === 'ar'
      ? 'تعذر العثور على حزمة الدروس الجامعية المطلوبة في أرشيف PhDDZ.'
      : 'The requested university course pack could not be found in the PhDDZ archive.'
  }
  const label = `${pack.materialName} (${pack.universityName} ${pack.semester} ${pack.academicYear})`
  if (language === 'ar') {
    return formatSeoDescription(
      `عاين وحمّل حزمة دروس ${label} (${pack.language}) للإعلام الآلي: ${String(pack.counts.total)} ملف PDF بين الدروس والأعمال الموجهة والتطبيقية.`
    )
  }
  return formatSeoDescription(
    `Preview and download ${label} (${pack.language}) university CS sheets: ${String(pack.counts.total)} PDFs across Cours, TD, and TP.`
  )
}

function buildCourseJsonLd(
  input: DetailSeoBaseInput & { pack: CoursePackDetailDto }
): Record<string, unknown> {
  const { siteUrl, language, canonicalPath, pack } = input
  const canonicalUrl = `${siteUrl}${canonicalPath}`
  const packLabel = `${pack.materialName} (${pack.universityName} ${pack.semester} ${pack.academicYear})`

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'LearningResource',
        name: packLabel,
        url: canonicalUrl,
        inLanguage: pack.language === 'EN' ? 'en' : 'fr',
        isAccessibleForFree: true,
        learningResourceType: 'Course',
        educationalLevel: `University Computer Science (${pack.semester})`,
        about: pack.materialName,
        datePublished: pack.createdAt,
        dateModified: pack.updatedAt,
        isPartOf: { '@id': `${siteUrl}/#website` },
        provider: { '@type': 'CollegeOrUniversity', name: pack.universityName },
        hasPart: pack.sheets.slice(0, 25).map((sheet) => ({
          '@type': 'DigitalDocument',
          name: sheet.title,
          encodingFormat: 'application/pdf',
          url: `${canonicalUrl}?sheet=${encodeURIComponent(sheet.id)}`
        }))
      },
      buildBreadcrumbList(siteUrl, language, [
        { name: language === 'ar' ? 'الدروس' : 'Courses', url: `${siteUrl}/courses` },
        { name: packLabel, url: canonicalUrl }
      ])
    ]
  }
}

export function buildCourseDetailSeo(
  input: DetailSeoBaseInput & { pack: CoursePackDetailDto | null }
): PageSeoMetadata {
  const { language, pack } = input
  return {
    title: buildCourseTitleForLanguage(pack, language),
    alternateTitle: buildCourseTitleForLanguage(pack, getOtherLanguage(language)),
    description: buildCourseDescription(pack, language),
    jsonLd: pack ? buildCourseJsonLd({ ...input, pack }) : undefined
  }
}

function buildMaterialHubTitleForLanguage(
  materialName: string | null,
  language: LanguageCode
): string {
  if (!materialName) {
    return language === 'ar'
      ? formatSeoTitle('المقياس غير موجود')
      : formatSeoTitle('Material Not Found')
  }
  return language === 'ar'
    ? formatSeoTitle(materialName, ': امتحانات الدكتوراه والدروس')
    : formatSeoTitle(materialName, ': PhD Exams & Courses')
}

function buildMaterialHubDescription(
  hub: PublicMaterialHubResponseDto | null,
  language: LanguageCode
): string {
  if (!hub) {
    return language === 'ar'
      ? 'تعذر العثور على صفحة المقياس المطلوبة في أرشيف PhDDZ للإعلام الآلي.'
      : 'The requested Computer Science material hub could not be found in the PhDDZ archive.'
  }
  const { material } = hub
  if (language === 'ar') {
    return formatSeoDescription(
      `ادرس مقياس ${material.name} عبر ${String(material.examCount)} من امتحانات الدكتوراه و${String(material.coursePackCount)} من حزم الدروس الجامعية في الإعلام الآلي.`
    )
  }
  return formatSeoDescription(
    `Study ${material.name} with ${String(material.examCount)} Algerian CS PhD exams and ${String(material.coursePackCount)} university Cours, TD, and TP packs.`
  )
}

function buildMaterialHubListItems(
  siteUrl: string,
  hub: PublicMaterialHubResponseDto
): Record<string, unknown>[] {
  const examItems = hub.exams.slice(0, 25).map((exam, index) => ({
    '@type': 'ListItem',
    position: index + 1,
    name: `${exam.specialtyName} Coeff ${String(exam.coeff)} (${exam.universityName} ${String(exam.year)})`,
    url: `${siteUrl}${getExamDetailPath(exam)}`
  }))
  const courseItems = hub.coursePacks.slice(0, 25).map((pack, index) => ({
    '@type': 'ListItem',
    position: examItems.length + index + 1,
    name: `${pack.materialName} (${pack.universityName} ${pack.semester} ${pack.academicYear})`,
    url: `${siteUrl}${getCoursePackDetailPath(pack)}`
  }))
  return [...examItems, ...courseItems]
}

function buildMaterialHubJsonLd(
  input: DetailSeoBaseInput & { title: string; hub: PublicMaterialHubResponseDto }
): Record<string, unknown> {
  const { siteUrl, language, canonicalPath, title, hub } = input
  const canonicalUrl = `${siteUrl}${canonicalPath}`
  const { material } = hub

  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CollectionPage',
        name: title,
        url: canonicalUrl,
        inLanguage: language,
        isPartOf: { '@id': `${siteUrl}/#website` },
        about: material.name,
        dateModified: material.updatedAt,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: hub.exams.length + hub.coursePacks.length,
          itemListElement: buildMaterialHubListItems(siteUrl, hub)
        }
      },
      buildBreadcrumbList(siteUrl, language, [
        { name: language === 'ar' ? 'المقاييس' : 'Materials', url: `${siteUrl}/materials` },
        { name: material.name, url: canonicalUrl }
      ])
    ]
  }
}

export function buildMaterialHubSeo(
  input: DetailSeoBaseInput & { hub: PublicMaterialHubResponseDto | null }
): PageSeoMetadata {
  const { language, hub } = input
  const material = hub?.material ?? null
  const title = buildMaterialHubTitleForLanguage(material?.name ?? null, language)

  return {
    title,
    alternateTitle: buildMaterialHubTitleForLanguage(
      material?.name ?? null,
      getOtherLanguage(language)
    ),
    description: buildMaterialHubDescription(hub, language),
    jsonLd: hub && material ? buildMaterialHubJsonLd({ ...input, title, hub }) : undefined
  }
}
