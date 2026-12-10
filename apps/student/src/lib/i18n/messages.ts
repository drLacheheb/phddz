export const SUPPORTED_LANGUAGES = [
  { code: 'en', dir: 'ltr' },
  { code: 'ar', dir: 'rtl' }
] as const

export type LanguageCode = (typeof SUPPORTED_LANGUAGES)[number]['code']
export type TextDirection = (typeof SUPPORTED_LANGUAGES)[number]['dir']

export interface StudentMessages {
  brand: string
  nav: {
    primaryAria: string
    phdExams: string
  }
  common: {
    changeLanguage: string
    switchToLight: string
    switchToDark: string
    reset: string
    all: string
    loadErrorTitle: string
    loadErrorDescription: string
    retry: string
    footerTagline: string
  }
  languages: Record<LanguageCode, string>
  archive: {
    title: string
    subtitle: string
    searchLabel: string
    searchPlaceholder: string
    university: string
    universityAria: string
    searchUniversityPlaceholder: string
    noUniversityFound: string
    allUniversities: string
    specialty: string
    specialtyAria: string
    searchSpecialtyPlaceholder: string
    noSpecialtyFound: string
    allSpecialties: string
    coeffAria: string
    coeffLabel: (coeff: 1 | 3) => string
    year: string
    yearAria: string
    allYears: string
    languageAria: string
    materialsAria: string
    listAria: string
    loading: string
    preview: string
    download: string
    emptyTitle: string
    emptyDescription: string
    emptyFilteredTitle: string
    emptyFilteredDescription: string
  }
  preview: {
    breadcrumbAria: string
    backToExams: string
    downloadPdf: string
    openInNewTab: string
    companionLabel: string
    companionCommonCore: string
    companionSpecialty: string
    openCompanion: (coeff: 1 | 3) => string
    viewerTitle: (specialty: string, university: string, year: number) => string
    viewerAria: string
    mobilePreviewHint: string
    notFoundTitle: string
    notFoundDescription: string
  }
}

const EN_MESSAGES: StudentMessages = {
  brand: 'PhDDZ',
  nav: {
    primaryAria: 'Primary navigation',
    phdExams: 'PhD Exams'
  },
  common: {
    changeLanguage: 'Switch language',
    switchToLight: 'Switch to light mode',
    switchToDark: 'Switch to dark mode',
    reset: 'Reset',
    all: 'All',
    loadErrorTitle: 'Unable to load exam papers',
    loadErrorDescription: 'The archive server could not be reached. Please try again.',
    retry: 'Try again',
    footerTagline: 'Open Algerian CS PhD Exam Archive.'
  },
  languages: {
    en: 'English',
    ar: 'Arabic'
  },
  archive: {
    title: 'PhD Exams',
    subtitle:
      'Curated Algerian CS Concours de Doctorat papers. Preview in browser or download directly.',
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
    coeffLabel: (coeff) => `Coeff ${String(coeff)}`,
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
    openCompanion: (coeff) => `Open Coeff ${String(coeff)}`,
    viewerTitle: (specialty, university, year) =>
      `${specialty} (${university} ${String(year)}) PDF preview`,
    viewerAria: 'PDF document preview',
    mobilePreviewHint: 'Having trouble scrolling on mobile? Open the PDF directly in a new tab.',
    notFoundTitle: 'Exam paper not found',
    notFoundDescription: 'This exam paper may have been removed or the link is no longer valid.'
  }
}

const AR_MESSAGES: StudentMessages = {
  brand: 'PhDDZ',
  nav: {
    primaryAria: 'التنقل الرئيسي',
    phdExams: 'امتحانات الدكتوراه'
  },
  common: {
    changeLanguage: 'تغيير اللغة',
    switchToLight: 'التبديل إلى الوضع الفاتح',
    switchToDark: 'التبديل إلى الوضع الداكن',
    reset: 'إعادة ضبط',
    all: 'الكل',
    loadErrorTitle: 'تعذر تحميل أوراق الامتحانات',
    loadErrorDescription: 'تعذر الاتصال بخادم الأرشيف. يرجى المحاولة مرة أخرى.',
    retry: 'إعادة المحاولة',
    footerTagline: 'أرشيف مفتوح لامتحانات الدكتوراه في الإعلام الآلي بالجزائر.'
  },
  languages: {
    en: 'الإنجليزية',
    ar: 'العربية'
  },
  archive: {
    title: 'امتحانات الدكتوراه',
    subtitle:
      'أوراق مسابقات الدكتوراه في الإعلام الآلي بالجزائر. عاينها في المتصفح أو حمّلها مباشرة.',
    searchLabel: 'ابحث في أوراق الامتحانات',
    searchPlaceholder: 'ابحث بالتخصص أو الجامعة أو المادة...',
    university: 'الجامعة',
    universityAria: 'تصفية حسب الجامعة',
    searchUniversityPlaceholder: 'ابحث عن جامعة...',
    noUniversityFound: 'لم يتم العثور على جامعة.',
    allUniversities: 'كل الجامعات',
    specialty: 'التخصص',
    specialtyAria: 'تصفية حسب التخصص',
    searchSpecialtyPlaceholder: 'ابحث عن تخصص...',
    noSpecialtyFound: 'لم يتم العثور على تخصص.',
    allSpecialties: 'كل التخصصات',
    coeffAria: 'تصفية حسب المعامل',
    coeffLabel: (coeff) => `معامل ${String(coeff)}`,
    year: 'السنة',
    yearAria: 'تصفية حسب السنة',
    allYears: 'كل السنوات',
    languageAria: 'تصفية حسب اللغة',
    materialsAria: 'تصفية حسب وسوم المواد',
    listAria: 'قائمة أوراق الامتحانات',
    loading: 'جاري تحميل أوراق الامتحانات...',
    preview: 'معاينة',
    download: 'تحميل',
    emptyTitle: 'لا توجد أوراق امتحانات منشورة بعد',
    emptyDescription: 'ستظهر أوراق مسابقات الدكتوراه هنا فور نشرها.',
    emptyFilteredTitle: 'لا توجد أوراق مطابقة',
    emptyFilteredDescription: 'جرّب إزالة أحد المرشحات النشطة أو إعادة ضبط البحث.'
  },
  preview: {
    breadcrumbAria: 'مسار التنقل',
    backToExams: 'امتحانات الدكتوراه',
    downloadPdf: 'تحميل PDF',
    openInNewTab: 'فتح في تبويب جديد',
    companionLabel: 'الورقة المرافقة من نفس المسابقة:',
    companionCommonCore: 'الجذع المشترك',
    companionSpecialty: 'التخصص',
    openCompanion: (coeff) => `فتح معامل ${String(coeff)}`,
    viewerTitle: (specialty, university, year) =>
      `معاينة ملف PDF لتخصص ${specialty} (${university} ${String(year)})`,
    viewerAria: 'معاينة مستند PDF',
    mobilePreviewHint: 'هل تواجه صعوبة في التمرير على الهاتف؟ افتح ملف PDF مباشرة في تبويب جديد.',
    notFoundTitle: 'ورقة الامتحان غير موجودة',
    notFoundDescription: 'قد تكون هذه الورقة قد حُذفت أو أن الرابط لم يعد صالحًا.'
  }
}

export const MESSAGES: Record<LanguageCode, StudentMessages> = {
  en: EN_MESSAGES,
  ar: AR_MESSAGES
}

const ARABIC_PLURAL_RULES = new Intl.PluralRules('ar')

function formatArabicCount(count: number): string {
  const category = ARABIC_PLURAL_RULES.select(count)
  if (category === 'zero') {
    return '0 أوراق'
  }
  if (category === 'one') {
    return 'ورقة واحدة'
  }
  if (category === 'two') {
    return 'ورقتان'
  }
  if (category === 'few') {
    return `${String(count)} أوراق`
  }
  return `${String(count)} ورقة`
}

export function formatPaperCountSummary(
  language: LanguageCode,
  shown: number,
  total: number
): string {
  if (language === 'ar') {
    if (shown === total) {
      return formatArabicCount(total)
    }
    return `${String(shown)} من ${formatArabicCount(total)}`
  }

  if (shown === total) {
    return `${String(total)} ${total === 1 ? 'paper' : 'papers'}`
  }
  return `${String(shown)} of ${String(total)} ${total === 1 ? 'paper' : 'papers'}`
}
