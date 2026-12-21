export const contributeEn = {
  title: 'Contribute to PhDDZ',
  subtitle: 'Share exam files, paste a Drive link or request, or send both. No account needed.',
  requiresJavaScript: 'Enable JavaScript to send a contribution.',
  formAria: 'Contribution submission form',
  modeLabel: 'What are you sharing?',
  backToOptions: 'All options',
  modes: {
    files: {
      label: 'Files only',
      description: 'PDFs, exam photos, or ZIPs'
    },
    note: {
      label: 'Text or link',
      description: 'Drive link, note, or request'
    },
    both: {
      label: 'Files & note',
      description: 'Attach files with details'
    }
  },
  filesLabel: 'Files',
  filesHint: 'PDF, JPG, PNG, WebP, or ZIP · Up to {{maxFiles}} files, 25 MB each (50 MB total)',
  dropzoneTitle: 'Drag and drop files here, or browse from your device',
  chooseFiles: 'Choose files',
  fileInputAria: 'Select files to contribute',
  attachedCount_one: '{{count}} file attached',
  attachedCount_other: '{{count}} files attached',
  totalSize: '{{size}} / 50 MB',
  removeFileAria: 'Remove {{name}}',
  noteLabel: 'Notes, links, or request',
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
    missingFiles: 'Attach at least one file before sending.',
    missingNote: 'Enter a note, link, or request before sending.',
    missingBoth: 'Attach at least one file and enter a note or link before sending.',
    unsupportedType:
      '"{{name}}" is not a supported file type. Allowed: PDF, JPG, PNG, WebP, and ZIP.',
    invalidFormat: 'File "{{name}}" does not match a valid {{type}} document',
    emptyFile: '"{{name}}" is empty.',
    fileTooLarge: '"{{name}}" exceeds the 25 MB per-file limit.',
    tooManyFiles: 'You can attach up to {{maxFiles}} files per submission.',
    totalTooLarge: 'Selected files exceed the 50 MB total upload limit.',
    rateLimited: 'Too many submissions from your network. Please try again later.',
    retryAfter: 'Too many submissions from your network. Try again {{delay, relativetime}}.',
    generic: 'Could not send your submission. Your input is still here, please try again.'
  },
  success: {
    title: 'Contribution received',
    description:
      'Thank you. Your submission is now in the private curator inbox for review and verification.',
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
