export const contributeEn = {
  title: 'Contribute to PhDDZ',
  subtitle:
    'Send raw exam photos, PDFs, ZIP folders, Google Drive links, or archive requests. Zero login required.',
  privacyNote:
    'Submissions go privately to PhDDZ curators for Typst typesetting and verification — never published directly.',
  formAria: 'Contribution submission form',
  filesLabel: 'Files (optional)',
  filesHint: 'PDF, JPG, PNG, WebP, or ZIP · Up to {{maxFiles}} files, 25 MB each (50 MB total)',
  dropzoneTitle: 'Drag and drop files here, or browse from your device',
  chooseFiles: 'Choose files',
  fileInputAria: 'Select files to contribute',
  attachedCount_one: '{{count}} file attached',
  attachedCount_other: '{{count}} files attached',
  totalSize: '{{size}} / 50 MB',
  removeFileAria: 'Remove {{name}}',
  noteLabel: 'Notes, links, or request (optional)',
  notePlaceholder:
    'Paste a Google Drive link, mention the university, specialty, and year, or request a missing exam or course pack...',
  noteCounter: '{{current}} / {{max}}',
  contributorLabel: 'Your name or handle (optional)',
  contributorPlaceholder: 'Anonymous',
  contributorHint: 'Leave blank to submit anonymously.',
  submitButton: 'Send contribution',
  submittingButton: 'Sending...',
  errors: {
    title: 'Could not send your submission',
    empty: 'Attach at least one file or enter a note or link before sending.',
    unsupportedType:
      '"{{name}}" is not a supported file type. Allowed: PDF, JPG, PNG, WebP, and ZIP.',
    invalidFormat: 'File "{{name}}" does not match a valid {{type}} document',
    emptyFile: '"{{name}}" is empty.',
    fileTooLarge: '"{{name}}" exceeds the 25 MB per-file limit.',
    tooManyFiles: 'You can attach up to {{maxFiles}} files per submission.',
    totalTooLarge: 'Selected files exceed the 50 MB total upload limit.',
    rateLimited: 'Too many submissions from your network. Please wait a few minutes and try again.',
    generic: 'Could not send your submission. Your note is still here — please try again.'
  },
  success: {
    title: 'Contribution received',
    description:
      'Thank you. Your submission is now in the private curator inbox for review and Typst formatting.',
    referenceLabel: 'Reference ID',
    contributorLabel: 'Submitted as',
    anonymousName: 'Anonymous',
    filesSummary_one: '{{count}} file received',
    filesSummary_other: '{{count}} files received',
    noteSummaryLabel: 'Your note',
    sendAnother: 'Send another contribution',
    browseArchive: 'Browse PhD Exams'
  }
} as const
