import { sharedCommonEn, sharedLanguagesEn, sharedPaginationEn, sharedPdfPreviewEn } from 'i18n'

import { coursesEn } from './courses-en'
import { submissionsEn } from './submissions-en'

export const en = {
  common: {
    ...sharedCommonEn,
    admin: 'Admin',
    brandAdmin: 'PhDDZ Admin',
    signOut: 'Sign out',
    cancel: 'Cancel',
    done: 'Done',
    delete: 'Delete',
    save: 'Save',
    add: 'Add',
    enterKey: 'Enter',
    verifyingSession: 'Verifying admin session...'
  },
  languages: sharedLanguagesEn,
  pagination: sharedPaginationEn,
  preview: {
    ...sharedPdfPreviewEn,
    sessionExpired: 'Close the preview and sign in again to view this document.'
  },
  nav: {
    primaryAria: 'Primary navigation',
    phdExams: 'PhD Exams',
    courses: 'Courses',
    categories: 'Categories',
    inbox: 'Inbox'
  },
  auth: {
    workspaceSubtitle: 'Private Admin Workspace',
    email: 'Email',
    emailPlaceholder: 'admin@phddz.org',
    password: 'Password',
    name: 'Name',
    namePlaceholder: 'PhDDZ Admin',
    confirmPassword: 'Confirm Password',
    passwordHint: 'At least {{count}} characters.',
    signIn: 'Sign In',
    signingIn: 'Signing in...',
    tooManyAttempts: 'Too many login attempts. Please wait a minute and try again.',
    invalidCredentials: 'Invalid credentials.',
    unableToSignIn: 'Unable to sign in right now.',
    setupTitle: 'PhDDZ Setup',
    setupDescription:
      'Create the first administrator account. This page locks permanently once setup is complete.',
    createAdminAccount: 'Create Admin Account',
    creatingAccount: 'Creating account...',
    setupCreatedSignIn: 'Admin account created. Sign in to continue.',
    setupCreated: 'Admin account created',
    setupFailed: 'Unable to complete initial setup.',
    validation: {
      nameRequired: 'Enter a display name.',
      invalidEmail: 'Enter a valid email address.',
      passwordLength: 'Password must be between {{min}} and {{max}} characters.',
      passwordMismatch: 'Passwords do not match.'
    }
  },
  errors: {
    notFoundTitle: 'Page not found',
    notFoundDescription: 'The requested admin route does not exist.',
    backToExams: 'Back to PhD Exams',
    somethingWrong: 'Something went wrong',
    unexpectedError: 'An unexpected error occurred while loading this page.',
    tryAgain: 'Try Again',
    goToExams: 'Go to PhD Exams'
  },
  categories: {
    title: 'Categories',
    subtitle: 'Algerian universities, materials, and PhD specialties.',
    loading: 'Loading categories...',
    loadErrorTitle: 'Unable to load categories',
    loadErrorDescription: 'Could not reach the server to load categories.',
    tabsAria: 'Category types',
    addLabel: 'Add {{singular}}',
    enterNameFirst: 'Enter a name first.',
    unableToAdd: 'Unable to add item.',
    unableToRename: 'Unable to update item.',
    unableToDelete: 'Unable to delete item.',
    addedToast: 'Added "{{name}}"',
    renamedToast: 'Updated "{{name}}"',
    deletedToast: 'Deleted "{{name}}"',
    edit: 'Edit',
    editAria: 'Edit {{name}}',
    rename: 'Rename',
    cancelRename: 'Cancel rename',
    deleteAria: 'Delete {{name}}',
    cannotDeleteLinked: 'Cannot delete while linked to published papers',
    deleteDialogTitle: 'Delete {{singular}}?',
    deleteDialogDescription: 'This permanently removes "{{name}}" from categories.',
    linkedPaper_one: '1 linked paper',
    linkedPaper_other: '{{count}} linked papers',
    editSheet: {
      nameLabel: 'Name',
      renameHint: 'Renaming updates all linked exams and course packs automatically.',
      aliasesLabel: 'Search aliases',
      aliasCount_one: '1 alias',
      aliasCount_other: '{{count}} aliases',
      aliasPlaceholder: 'Add alias (e.g. algo, algorithmique, الخوارزميات)...',
      aliasHint:
        'Help students find this with French, English, Arabic, or shorthand terms. Press Enter or comma to add.',
      aliasTooLong: 'Each alias must be {{max}} characters or fewer.',
      aliasLimitReached: 'You can add up to {{max}} search aliases per category.',
      removeAliasAria: 'Remove alias {{alias}}',
      searchableAs: 'Searchable as',
      saveChanges: 'Save changes',
      saving: 'Saving...'
    },
    kinds: {
      universities: {
        label: 'Universities',
        placeholder: 'Add university (e.g. USTHB)...',
        singular: 'university',
        editTitle: 'Edit University',
        emptyTitle: 'No universities yet',
        emptyDescription: 'Add your first university above.'
      },
      materials: {
        label: 'Materials',
        placeholder: 'Add material (e.g. Algorithms & Complexity)...',
        singular: 'material',
        editTitle: 'Edit Material',
        emptyTitle: 'No materials yet',
        emptyDescription: 'Add your first material above.'
      },
      specialties: {
        label: 'Specialties',
        placeholder: 'Add PhD specialty (e.g. Artificial Intelligence)...',
        singular: 'specialty',
        editTitle: 'Edit Specialty',
        emptyTitle: 'No specialties yet',
        emptyDescription: 'Add your first specialty above.'
      }
    }
  },
  exams: {
    title: 'PhD Exams',
    publishExam: 'Publish Exam',
    paperCount_one: '1 paper',
    paperCount_other: '{{count}} papers',
    paperCountFiltered_one: '{{shown}} of {{count}} paper',
    paperCountFiltered_other: '{{shown}} of {{count}} papers',
    filterAria: 'Filter exams',
    filterPlaceholder: 'Filter by specialty, university, or material...',
    filterUniversity: 'University',
    filterUniversityAria: 'Filter by university',
    filterSelectedAria: '{{label}}: {{value}}',
    searchUniversityPlaceholder: 'Search university...',
    noUniversityFound: 'No university found.',
    allUniversities: 'All Universities',
    filterYear: 'Year',
    filterYearAria: 'Filter by year',
    allYears: 'All Years',
    filterCoeff: 'Coeff',
    filterCoeffAria: 'Filter by coefficient',
    allCoeffs: 'All Coeffs',
    coeff1: 'Coeff 1',
    coeff3: 'Coeff 3',
    columns: {
      specialty: 'Specialty',
      coeff: 'Coeff',
      university: 'University',
      year: 'Year',
      lang: 'Lang',
      materials: 'Materials',
      actions: 'Actions'
    },
    actions: {
      previewPdf: 'Preview PDF',
      editPaper: 'Edit paper',
      deletePaper: 'Delete paper',
      previewAria: 'Preview {{label}}',
      editAria: 'Edit {{label}}',
      deleteAria: 'Delete {{label}}'
    },
    loading: 'Loading PhD exam papers...',
    loadErrorTitle: 'Unable to load exam papers',
    loadErrorDescription: 'Could not reach the server to fetch exam papers.',
    emptyFilteredTitle: 'No matching exam papers',
    emptyFilteredDescription: 'Try clearing or adjusting your active filters.',
    emptyTitle: 'No published PhD exams yet',
    emptyDescription: 'Click "Publish Exam" to upload your first curated PhD exam PDF.',
    deleteDialogTitle: 'Delete exam paper?',
    deleteDialogDescription:
      'This permanently removes "{{filename}}" and deletes its stored PDF from server storage.',
    deletedToast: 'Deleted {{filename}}',
    unableToDelete: 'Unable to delete exam paper.',
    sheet: {
      publishTitle: 'Publish Exam Paper',
      editTitle: 'Edit Exam Paper',
      publishAndAddAnother: 'Publish & Add Another',
      saveChanges: 'Save Changes',
      publishedToast: 'Published {{filename}}',
      updatedToast: 'Updated {{filename}}',
      unableToSave: 'Unable to save exam paper.'
    },
    form: {
      examPdf: 'Exam PDF',
      pdfHint: 'PDF up to 25 MB',
      dropToUpload: 'Drop PDF here or click to upload',
      dropToReplace: 'Drop replacement PDF here or click to browse',
      removeAttachedPdf: 'Remove attached PDF',
      currentFile: 'Current file · {{size}}',
      publicDownload: 'Public download:',
      university: 'University',
      universityPlaceholder: 'Search or add university...',
      year: 'Year',
      yearHint: '{{min}} to {{max}}',
      coeff: 'Coeff',
      lang: 'Lang',
      specialty: 'Specialty',
      specialtyPlaceholder: 'Search or add specialty...',
      materials: 'Materials',
      materialsPlaceholder: 'Type to search or add...',
      noMatchesAdd: 'No matches yet. Type a name to add one.',
      noMaterialsAdd: 'No matching materials. Type a name to add one.',
      addCandidate: 'Add "{{name}}"',
      unableToAddMaterial: 'Unable to add material.'
    },
    validation: {
      pdfRequired: 'Attach a PDF file before publishing.',
      universityRequired: 'Select a university before publishing.',
      yearRange: 'Enter a valid year between {{min}} and {{max}}.',
      specialtyRequired: 'Select a specialty before publishing.',
      materialsRequired: 'Select at least one material.'
    }
  },
  courses: coursesEn,
  submissions: submissionsEn
} as const
