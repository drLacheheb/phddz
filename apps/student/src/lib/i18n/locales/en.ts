import { sharedCommonEn, sharedLanguagesEn } from 'i18n'

export const en = {
  common: {
    ...sharedCommonEn,
    loadErrorTitle: 'Unable to load exam papers',
    loadErrorDescription: 'The archive server could not be reached. Please try again.',
    retry: 'Try again',
    footerTagline: 'Open Algerian CS PhD Exam Archive.'
  },
  languages: sharedLanguagesEn,
  nav: {
    primaryAria: 'Primary navigation',
    phdExams: 'PhD Exams'
  },
  archive: {
    title: 'PhD Exams',
    subtitle:
      'Curated Algerian CS Concours de Doctorat papers. Preview in browser or download directly.',
    paperCount_one: '{{count}} paper',
    paperCount_other: '{{count}} papers',
    paperCountFiltered_one: '{{shown}} of {{count}} paper',
    paperCountFiltered_other: '{{shown}} of {{count}} papers',
    searchLabel: 'Search exam papers',
    searchPlaceholder: 'Search by specialty, university, or material...',
    university: 'University',
    universityAria: 'Filter by university',
    searchUniversityPlaceholder: 'Search universities...',
    noUniversityFound: 'No university found.',
    allUniversities: 'All universities',
    specialty: 'Specialty',
    specialtyAria: 'Filter by specialty',
    searchSpecialtyPlaceholder: 'Search specialties...',
    noSpecialtyFound: 'No specialty found.',
    allSpecialties: 'All specialties',
    coeffAria: 'Filter by coefficient',
    coeffLabel: 'Coeff {{coeff}}',
    year: 'Year',
    yearAria: 'Filter by year',
    allYears: 'All years',
    languageAria: 'Filter by language',
    materialsAria: 'Filter by material tags',
    listAria: 'Exam papers list',
    loading: 'Loading exam papers...',
    preview: 'Preview',
    download: 'Download',
    emptyTitle: 'No exam papers published yet',
    emptyDescription: 'Published PhD entrance exam papers will appear here once added.',
    emptyFilteredTitle: 'No matching exam papers',
    emptyFilteredDescription: 'Try removing one of your active filters or resetting the search.'
  },
  preview: {
    breadcrumbAria: 'Breadcrumb',
    backToExams: 'PhD Exams',
    downloadPdf: 'Download PDF',
    openInNewTab: 'Open in new tab',
    companionLabel: 'Companion paper from the same concours:',
    companionCommonCore: 'Common Core',
    companionSpecialty: 'Specialty',
    openCompanion: 'Open Coeff {{coeff}}',
    viewerTitle: '{{specialty}} ({{university}} {{year}}) PDF preview',
    viewerAria: 'PDF document preview',
    mobilePreviewHint: 'Having trouble scrolling on mobile? Open the PDF directly in a new tab.',
    notFoundTitle: 'Exam paper not found',
    notFoundDescription: 'This exam paper may have been removed or the link is no longer valid.'
  }
} as const
