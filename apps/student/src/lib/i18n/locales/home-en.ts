export const homeEn = {
  totalsSummary: '{{exams}} · {{coursePacks}} · {{universities}}',
  examCount_one: '{{count}} PhD Exam',
  examCount_other: '{{count}} PhD Exams',
  packCount_one: '{{count}} Course Pack',
  packCount_other: '{{count}} Course Packs',
  universityCount_one: '{{count}} University',
  universityCount_other: '{{count}} Universities',
  resourceCount_one: '{{count}} resource',
  resourceCount_other: '{{count}} resources',
  hero: {
    title: 'Clean Algerian PhD Exams & Course Packs.',
    subtitle:
      'Curated PDFs hosted directly on PhDDZ. Separate Coeff 1 and Coeff 3 exams, S1 to S10 university packs, zero login, zero dead Drive links.',
    searchLabel: 'Search archive',
    searchPlaceholder: "Search 'USTHB 2025', 'Compilation S5', 'reseaux'...",
    clearSearch: 'Clear search',
    tryLabel: 'Try:',
    browseExams: 'Browse PhD Exams',
    browseCourses: 'Browse Courses (S1 to S10)',
    scrollCue: 'Scroll to explore how PhDDZ is organized'
  },
  search: {
    resultSummary_one: '{{count}} result for "{{query}}"',
    resultSummary_other: '{{count}} results for "{{query}}"',
    resultsAria: 'Instant search results',
    scopeAria: 'Filter result type',
    tabs: {
      all: 'All ({{count}})',
      exams: 'PhD Exams ({{count}})',
      courses: 'Course Packs ({{count}})'
    },
    examsHeading: 'PhD Entrance Exams ({{count}})',
    coursesHeading: 'University Course Packs ({{count}})',
    materialsHeading: 'Matching Material Hubs',
    loading: 'Searching archive...',
    errorTitle: 'Unable to complete search',
    emptyTitle: 'No matching exams or course packs',
    emptyDescription: 'Try a different university, module, semester, or browse the full archive.',
    emptyScopedTitle: 'No matching results in this tab',
    showAllResults: 'Show all results'
  },
  workflows: {
    eyebrow: 'Structured Archive',
    title: 'Two focused libraries, built for university students in Algeria.',
    subtitle:
      'Switch seamlessly between doctoral entrance exams and undergraduate-to-master university course packs.',
    examsEyebrow: 'Concours de Doctorat',
    examsTitle: 'PhD Entrance Exams',
    examsDescription:
      'Separate Coeff 1 Common Core and Coeff 3 Specialty PDFs with linked companion papers and topic tags.',
    examsCta: 'Explore PhD Exams',
    companionHint: 'Companion: Coeff {{coeff}}',
    coursesEyebrow: 'Cours · TDs · TPs',
    coursesTitle: 'University Course Packs',
    coursesDescription:
      'Ordered semester resource packs across LMD (L1 to M2) and 5-year Engineering (1st to 5th).',
    semesterJumpAria: 'Browse {{semester}} course packs',
    coursesCta: 'Browse Course Packs'
  },
  hubs: {
    eyebrow: 'Connected Study Hubs',
    title: 'Jump straight from any exam tag to TDs & TPs.',
    subtitle:
      'Every PhD exam Material opens a shared hub listing every Concours paper testing that topic alongside university course packs.',
    allMaterials_one: 'All {{count}} Material',
    allMaterials_other: 'All {{count}} Materials'
  },
  activity: {
    eyebrow: 'Actively Curated',
    title: 'Latest additions & active universities.',
    recentlyPublished: 'Recently Published',
    activeUniversities: 'Active Universities'
  },
  community: {
    eyebrow: 'Open Community Curation',
    title: 'Help build the permanent Algerian PhD archive.',
    description:
      'Raw exam photos, PDFs, ZIP folders, or Google Drive links are reviewed privately by curators and formatted cleanly into PDFs before publishing.',
    points: {
      noAccount: 'Zero account needed',
      privateReview: 'Private admin review',
      selfHosted: 'Direct self-hosted PDFs'
    },
    cta: 'Send exams or files'
  },
  nav: {
    sectionsAria: 'Landing page sections',
    hero: 'Search Archive',
    workflows: 'Study Libraries',
    hubs: 'Material Hubs',
    activity: 'Recent Activity',
    community: 'Community Archive'
  }
} as const
