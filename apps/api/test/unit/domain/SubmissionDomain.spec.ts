import {
  DEFAULT_CONTRIBUTOR_NAME,
  SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH,
  SUBMISSION_MAX_FILE_SIZE_BYTES,
  SUBMISSION_MAX_FILES,
  SUBMISSION_MAX_NOTE_LENGTH
} from 'contracts'
import { describe, expect, it } from 'vitest'

import {
  assertSubmissionMatchesMode,
  assertValidSubmissionMode,
  DomainError,
  normalizeContributorName,
  normalizeSubmissionNote,
  sanitizeSubmissionFilename,
  validateSubmissionFile,
  validateSubmissionFiles
} from '../../../src/domain'

const VALID_PDF = new TextEncoder().encode('%PDF-1.7\n1 0 obj\n<<>>\nendobj\n%%EOF')
const VALID_JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46])
const VALID_PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00])
const VALID_WEBP = new Uint8Array([
  0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50, 0x56, 0x50, 0x38
])
const VALID_ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0x14, 0x00, 0x00, 0x00])
const VALID_EMPTY_ZIP = new Uint8Array([0x50, 0x4b, 0x05, 0x06, 0x00, 0x00, 0x00, 0x00])

function makeSizedPdf(byteLength: number): Uint8Array {
  const bytes = new Uint8Array(byteLength)
  bytes.set([0x25, 0x50, 0x44, 0x46, 0x2d], 0)
  return bytes
}

describe('Submission file validation', () => {
  it.each([
    {
      label: 'PDF document',
      fileName: 'exam_2025.pdf',
      mimeType: 'application/pdf',
      bytes: VALID_PDF,
      expectedExt: '.pdf',
      expectedMime: 'application/pdf'
    },
    {
      label: 'JPG photo',
      fileName: 'page1.jpg',
      mimeType: 'image/jpeg',
      bytes: VALID_JPEG,
      expectedExt: '.jpg',
      expectedMime: 'image/jpeg'
    },
    {
      label: 'uppercase JPEG photo',
      fileName: 'PAGE2.JPEG',
      mimeType: 'application/octet-stream',
      bytes: VALID_JPEG,
      expectedExt: '.jpg',
      expectedMime: 'image/jpeg'
    },
    {
      label: 'PNG scan',
      fileName: 'board.png',
      mimeType: 'image/png',
      bytes: VALID_PNG,
      expectedExt: '.png',
      expectedMime: 'image/png'
    },
    {
      label: 'WebP scan',
      fileName: 'sheet.webp',
      mimeType: 'image/webp',
      bytes: VALID_WEBP,
      expectedExt: '.webp',
      expectedMime: 'image/webp'
    },
    {
      label: 'ZIP archive',
      fileName: 'exams_pack.zip',
      mimeType: 'application/x-zip-compressed',
      bytes: VALID_ZIP,
      expectedExt: '.zip',
      expectedMime: 'application/zip'
    },
    {
      label: 'empty ZIP archive with EOCD signature',
      fileName: 'empty_pack.zip',
      mimeType: 'application/zip',
      bytes: VALID_EMPTY_ZIP,
      expectedExt: '.zip',
      expectedMime: 'application/zip'
    }
  ])('accepts valid $label', ({ fileName, mimeType, bytes, expectedExt, expectedMime }) => {
    const validated = validateSubmissionFile({ fileName, mimeType, bytes })
    expect(validated.extension).toBe(expectedExt)
    expect(validated.mimeType).toBe(expectedMime)
    expect(validated.fileSizeBytes).toBe(bytes.byteLength)
  })

  it.each([
    {
      label: 'executable .exe file',
      fileName: 'installer.exe',
      mimeType: 'application/octet-stream',
      bytes: new Uint8Array([0x4d, 0x5a, 0x90, 0x00])
    },
    {
      label: 'shell script .sh file',
      fileName: 'script.sh',
      mimeType: 'text/x-shellscript',
      bytes: new TextEncoder().encode('#!/bin/sh\necho hi')
    },
    {
      label: 'SVG file',
      fileName: 'diagram.svg',
      mimeType: 'image/svg+xml',
      bytes: new TextEncoder().encode('<svg></svg>')
    },
    {
      label: 'extensionless file',
      fileName: 'README',
      mimeType: 'application/pdf',
      bytes: VALID_PDF
    },
    {
      label: 'spoofed PDF lacking %PDF- header',
      fileName: 'fake.pdf',
      mimeType: 'application/pdf',
      bytes: new TextEncoder().encode('plain text pretending to be pdf')
    },
    {
      label: 'spoofed PNG containing JPEG bytes',
      fileName: 'wrong.png',
      mimeType: 'image/png',
      bytes: VALID_JPEG
    },
    {
      label: 'spoofed WebP with RIFF AVI header',
      fileName: 'video.webp',
      mimeType: 'image/webp',
      bytes: new Uint8Array([
        0x52, 0x49, 0x46, 0x46, 0x24, 0x00, 0x00, 0x00, 0x41, 0x56, 0x49, 0x20
      ])
    },
    {
      label: 'spoofed ZIP without PK header',
      fileName: 'fake.zip',
      mimeType: 'application/zip',
      bytes: new TextEncoder().encode('not a zip file')
    },
    {
      label: 'mismatched MIME type for PDF',
      fileName: 'exam.pdf',
      mimeType: 'image/png',
      bytes: VALID_PDF
    },
    {
      label: 'empty zero-byte file',
      fileName: 'empty.pdf',
      mimeType: 'application/pdf',
      bytes: new Uint8Array()
    }
  ])('rejects $label with VALIDATION error', ({ fileName, mimeType, bytes }) => {
    expect(() => validateSubmissionFile({ fileName, mimeType, bytes })).toThrow(DomainError)

    expect(() => validateSubmissionFile({ fileName, mimeType, bytes })).toThrow(
      expect.objectContaining({ code: 'VALIDATION' })
    )
  })

  it('accepts a file at the 25 MB limit', () => {
    const exactMaxFile = makeSizedPdf(SUBMISSION_MAX_FILE_SIZE_BYTES)
    expect(
      validateSubmissionFile({
        fileName: 'max.pdf',
        mimeType: 'application/pdf',
        bytes: exactMaxFile
      }).fileSizeBytes
    ).toBe(SUBMISSION_MAX_FILE_SIZE_BYTES)
  })
  it('rejects a file one byte above the limit', () => {
    const oversizedFile = makeSizedPdf(SUBMISSION_MAX_FILE_SIZE_BYTES + 1)
    expect(() =>
      validateSubmissionFile({
        fileName: 'too-big.pdf',
        mimeType: 'application/pdf',
        bytes: oversizedFile
      })
    ).toThrow(DomainError)
  })
  it('enforces the total size limit across valid files', () => {
    const exactMaxFile = makeSizedPdf(SUBMISSION_MAX_FILE_SIZE_BYTES)

    const twoMaxFiles = [
      { fileName: 'part1.pdf', mimeType: 'application/pdf', bytes: exactMaxFile },
      { fileName: 'part2.pdf', mimeType: 'application/pdf', bytes: exactMaxFile }
    ]
    expect(validateSubmissionFiles(twoMaxFiles)).toHaveLength(2)

    const exceedsTotal = [
      ...twoMaxFiles,
      { fileName: 'extra.pdf', mimeType: 'application/pdf', bytes: VALID_PDF }
    ]

    const validate = () => validateSubmissionFiles(exceedsTotal)
    expect(validate).toThrow(DomainError)
    expect(validate).toThrow(expect.objectContaining({ code: 'PAYLOAD_TOO_LARGE' }))
  })

  it('accepts up to 10 files and rejects 11 files', () => {
    const tenFiles = Array.from({ length: SUBMISSION_MAX_FILES }, (_, index) => ({
      fileName: `page-${String(index + 1)}.pdf`,
      mimeType: 'application/pdf',
      bytes: VALID_PDF
    }))
    expect(validateSubmissionFiles(tenFiles)).toHaveLength(SUBMISSION_MAX_FILES)

    const elevenFiles = [
      ...tenFiles,
      { fileName: 'page-11.pdf', mimeType: 'application/pdf', bytes: VALID_PDF }
    ]
    expect(() => validateSubmissionFiles(elevenFiles)).toThrow(DomainError)
  })
})

describe('Submission metadata and content rules', () => {
  it.each([undefined, null, '', '   '])(
    'defaults blank contributor name %s to Anonymous',
    (rawName) => {
      expect(normalizeContributorName(rawName)).toBe(DEFAULT_CONTRIBUTOR_NAME)
    }
  )

  it('trims valid contributor names and rejects names exceeding 80 chars', () => {
    expect(normalizeContributorName('  @amine_usthb  ')).toBe('@amine_usthb')
    expect(
      normalizeContributorName('a'.repeat(SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH))
    ).toHaveLength(SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH)
    expect(() =>
      normalizeContributorName('a'.repeat(SUBMISSION_MAX_CONTRIBUTOR_NAME_LENGTH + 1))
    ).toThrow(DomainError)
  })

  it('normalizes optional notes and enforces the 4000-character limit', () => {
    expect(normalizeSubmissionNote(undefined)).toBeNull()
    expect(normalizeSubmissionNote('   \n\t  ')).toBeNull()
    expect(normalizeSubmissionNote('  https://drive.google.com/file/d/abc  ')).toBe(
      'https://drive.google.com/file/d/abc'
    )
    expect(normalizeSubmissionNote('x'.repeat(SUBMISSION_MAX_NOTE_LENGTH))).toHaveLength(
      SUBMISSION_MAX_NOTE_LENGTH
    )
    expect(() => normalizeSubmissionNote('x'.repeat(SUBMISSION_MAX_NOTE_LENGTH + 1))).toThrow(
      DomainError
    )
  })

  it('sanitizes directory traversal and control characters from filenames', () => {
    expect(sanitizeSubmissionFilename('../../secret/exam_2024.pdf')).toBe('exam_2024.pdf')
    expect(sanitizeSubmissionFilename('C:\\Users\\demo\\scan\u0000.png')).toBe('scan.png')
    expect(sanitizeSubmissionFilename('   ')).toBe('attachment')
  })

  it('enforces strict contribution mode invariants across files, note, and both', () => {
    const validFile = validateSubmissionFile({
      fileName: 'exam.pdf',
      mimeType: 'application/pdf',
      bytes: VALID_PDF
    })

    expect(() => {
      assertValidSubmissionMode('invalid')
    }).toThrow(DomainError)

    expect(() => {
      assertSubmissionMatchesMode('files', null, [validFile])
    }).not.toThrow()
    expect(() => {
      assertSubmissionMatchesMode('files', null, [])
    }).toThrow(DomainError)
    expect(() => {
      assertSubmissionMatchesMode('files', 'Unexpected note', [validFile])
    }).toThrow(DomainError)

    expect(() => {
      assertSubmissionMatchesMode('note', 'Please add USTHB 2024 AI exam', [])
    }).not.toThrow()
    expect(() => {
      assertSubmissionMatchesMode('note', null, [])
    }).toThrow(DomainError)
    expect(() => {
      assertSubmissionMatchesMode('note', 'Link with file', [validFile])
    }).toThrow(DomainError)

    expect(() => {
      assertSubmissionMatchesMode('both', 'Exam + context', [validFile])
    }).not.toThrow()
    expect(() => {
      assertSubmissionMatchesMode('both', null, [])
    }).toThrow(DomainError)
    expect(() => {
      assertSubmissionMatchesMode('both', 'Only note', [])
    }).toThrow(DomainError)
    expect(() => {
      assertSubmissionMatchesMode('both', null, [validFile])
    }).toThrow(DomainError)
  })
})
