import {
  type CoursePackDto,
  type ExamPaperDto,
  getCoursePackDetailPath,
  getExamDetailPath,
  type PublicDiscoveryResponseDto,
  type PublicMaterialSummaryDto
} from 'contracts'
import type { LanguageCode } from 'i18n'

import {
  buildOrganizationNode,
  buildWebSiteNode,
  formatSeoDescription,
  formatSeoTitle
} from './seo'

export interface PageSeoMetadata {
  title: string
  alternateTitle: string
  description: string
  jsonLd?: Record<string, unknown> | undefined
}

interface ListItemEntry {
  position: number
  name: string
  url: string
}

function getOtherLanguage(language: LanguageCode): LanguageCode {
  return language === 'ar' ? 'en' : 'ar'
}

function buildCollectionPageGraph(input: {
  siteUrl: string
  language: LanguageCode
  name: string
  url: string
  description: string
  totalItems: number
  items: readonly ListItemEntry[]
}): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      buildWebSiteNode(input.siteUrl, input.language),
      {
        '@type': 'CollectionPage',
        name: input.name,
        url: input.url,
        inLanguage: input.language,
        isPartOf: { '@id': `${input.siteUrl}/#website` },
        description: input.description,
        mainEntity: {
          '@type': 'ItemList',
          numberOfItems: input.totalItems,
          itemListElement: input.items.map((item) => ({
            '@type': 'ListItem',
            position: item.position,
            name: item.name,
            url: item.url
          }))
        }
      }
    ]
  }
}

function getHomeTitle(language: LanguageCode): string {
  return language === 'ar'
    ? formatSeoTitle('أرشيف امتحانات الدكتوراه ودروس الإعلام الآلي')
    : formatSeoTitle('Algerian CS PhD Exams & Course Packs')
}

export function buildHomeSeo(
  siteUrl: string,
  language: LanguageCode,
  totals?: PublicDiscoveryResponseDto['totals']
): PageSeoMetadata {
  const title = getHomeTitle(language)
  const alternateTitle = getHomeTitle(getOtherLanguage(language))
  const description =
    language === 'ar'
      ? 'ملفات PDF منسقة بـ Typst لأوراق مسابقات الدكتوراه في الإعلام الآلي وحزم الدروس الجامعية من S1 إلى S10 بالجزائر دون تسجيل.'
      : 'Curated Typst PDFs of Algerian Computer Science PhD entrance exams and S1 to S10 university course packs. Zero login.'
  const summarySuffix =
    totals && language === 'en'
      ? ` Browse ${String(totals.exams)} PhD exams and ${String(totals.coursePacks)} course packs.`
      : ''

  return {
    title,
    alternateTitle,
    description: formatSeoDescription(description),
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildOrganizationNode(siteUrl),
        buildWebSiteNode(siteUrl, language, true),
        {
          '@type': 'CollectionPage',
          name: title,
          url: `${siteUrl}/`,
          inLanguage: language,
          isPartOf: { '@id': `${siteUrl}/#website` },
          description: `${description}${summarySuffix}`
        }
      ]
    }
  }
}

function getExamsArchiveTitle(language: LanguageCode, pageNumber: number): string {
  if (language === 'ar') {
    return pageNumber > 1
      ? formatSeoTitle(`أرشيف امتحانات الدكتوراه (الصفحة ${String(pageNumber)})`)
      : formatSeoTitle('أرشيف امتحانات الدكتوراه في الإعلام الآلي')
  }
  return pageNumber > 1
    ? formatSeoTitle(`PhD Exams Archive (Page ${String(pageNumber)})`)
    : formatSeoTitle('PhD Exams Archive (Concours de Doctorat CS)')
}

export function buildExamsArchiveSeo(input: {
  siteUrl: string
  language: LanguageCode
  canonicalPath: string
  pageNumber: number
  items: readonly ExamPaperDto[]
  totalItems: number
  pageOffset: number
}): PageSeoMetadata {
  const { siteUrl, language, canonicalPath, pageNumber, items, totalItems, pageOffset } = input
  const title = getExamsArchiveTitle(language, pageNumber)
  const description =
    language === 'ar'
      ? 'تصفح وصفِّ وعاين وحمّل أوراق مسابقات الدكتوراه في الإعلام الآلي بالجزائر حسب الجامعة والتخصص والسنة والمقياس.'
      : 'Browse, filter, preview, and download Algerian CS PhD entrance exam papers (Concours de Doctorat) by university, specialty, year, and material.'

  return {
    title,
    alternateTitle: getExamsArchiveTitle(getOtherLanguage(language), pageNumber),
    description: formatSeoDescription(description),
    jsonLd: buildCollectionPageGraph({
      siteUrl,
      language,
      name: title,
      url: `${siteUrl}${canonicalPath}`,
      description,
      totalItems,
      items: items.slice(0, 50).map((exam, index) => ({
        position: pageOffset + index + 1,
        name: `${exam.specialtyName} Coeff ${String(exam.coeff)} (${exam.universityName} ${String(exam.year)})`,
        url: `${siteUrl}${getExamDetailPath(exam)}`
      }))
    })
  }
}

function getCoursesArchiveTitle(language: LanguageCode, pageNumber: number): string {
  if (language === 'ar') {
    return pageNumber > 1
      ? formatSeoTitle(`حزم الدروس الجامعية (الصفحة ${String(pageNumber)})`)
      : formatSeoTitle('حزم الدروس الجامعية في الإعلام الآلي (S1 إلى S10)')
  }
  return pageNumber > 1
    ? formatSeoTitle(`University CS Course Packs (Page ${String(pageNumber)})`)
    : formatSeoTitle('University CS Course Packs (S1 to S10)')
}

export function buildCoursesArchiveSeo(input: {
  siteUrl: string
  language: LanguageCode
  canonicalPath: string
  pageNumber: number
  items: readonly CoursePackDto[]
  totalItems: number
  pageOffset: number
}): PageSeoMetadata {
  const { siteUrl, language, canonicalPath, pageNumber, items, totalItems, pageOffset } = input
  const title = getCoursesArchiveTitle(language, pageNumber)
  const description =
    language === 'ar'
      ? 'تصفح وصفِّ حزم الدروس والأعمال الموجهة والتطبيقية المختارة في الإعلام الآلي من S1 إلى S10 لطلبة LMD والهندسة بالجزائر.'
      : 'Browse and filter curated Algerian CS university Cours, TD, and TP packs from S1 to S10 across LMD and Engineering tracks.'

  return {
    title,
    alternateTitle: getCoursesArchiveTitle(getOtherLanguage(language), pageNumber),
    description: formatSeoDescription(description),
    jsonLd: buildCollectionPageGraph({
      siteUrl,
      language,
      name: title,
      url: `${siteUrl}${canonicalPath}`,
      description,
      totalItems,
      items: items.slice(0, 50).map((pack, index) => ({
        position: pageOffset + index + 1,
        name: `${pack.materialName} (${pack.universityName} ${pack.semester} ${pack.academicYear})`,
        url: `${siteUrl}${getCoursePackDetailPath(pack)}`
      }))
    })
  }
}

function getMaterialsTitle(language: LanguageCode): string {
  return language === 'ar'
    ? formatSeoTitle('دليل مقاييس الإعلام الآلي')
    : formatSeoTitle('Computer Science Materials Directory')
}

export function buildMaterialsDirectorySeo(
  siteUrl: string,
  language: LanguageCode,
  materials: readonly PublicMaterialSummaryDto[]
): PageSeoMetadata {
  const title = getMaterialsTitle(language)
  const description =
    language === 'ar'
      ? 'تصفح كل مقاييس الإعلام الآلي المرتبطة بين أوراق مسابقات الدكتوراه وحزم الدروس الجامعية بالجزائر.'
      : 'Browse every Computer Science subject connecting Algerian PhD entrance exams and university course packs.'

  return {
    title,
    alternateTitle: getMaterialsTitle(getOtherLanguage(language)),
    description: formatSeoDescription(description),
    jsonLd: buildCollectionPageGraph({
      siteUrl,
      language,
      name: title,
      url: `${siteUrl}/materials`,
      description,
      totalItems: materials.length,
      items: materials.slice(0, 100).map((material, index) => ({
        position: index + 1,
        name: material.name,
        url: `${siteUrl}/materials/${encodeURIComponent(material.slug)}`
      }))
    })
  }
}

function getContributeTitle(language: LanguageCode): string {
  return language === 'ar'
    ? formatSeoTitle('ساهم بأوراق الامتحانات وحزم الدروس')
    : formatSeoTitle('Contribute Exam Papers & Course Packs')
}

export function buildContributeSeo(siteUrl: string, language: LanguageCode): PageSeoMetadata {
  const title = getContributeTitle(language)
  const description =
    language === 'ar'
      ? 'أرسل بشكل مجهول صور أو ملفات PDF أو روابط Google Drive لامتحانات الدكتوراه وحزم الدروس في الإعلام الآلي بالجزائر.'
      : 'Anonymously submit Algerian CS PhD exam photos, PDFs, ZIP folders, Google Drive links, or archive requests to PhDDZ curators.'

  return {
    title,
    alternateTitle: getContributeTitle(getOtherLanguage(language)),
    description: formatSeoDescription(description),
    jsonLd: {
      '@context': 'https://schema.org',
      '@graph': [
        buildWebSiteNode(siteUrl, language),
        {
          '@type': 'WebPage',
          name: title,
          url: `${siteUrl}/contribute`,
          inLanguage: language,
          isPartOf: { '@id': `${siteUrl}/#website` },
          description
        }
      ]
    }
  }
}

export function buildNotFoundSeo(language: LanguageCode): PageSeoMetadata {
  const enTitle = formatSeoTitle('Page Not Found')
  const arTitle = formatSeoTitle('الصفحة غير موجودة')
  const description =
    language === 'ar'
      ? 'الصفحة التي تبحث عنها غير موجودة في أرشيف PhDDZ.'
      : 'The page you are looking for does not exist in the PhDDZ archive.'

  return {
    title: language === 'ar' ? arTitle : enTitle,
    alternateTitle: language === 'ar' ? enTitle : arTitle,
    description
  }
}
