import { describe, expect, it } from 'vitest'

import {
  extractSafeUrls,
  formatDisplayUrl,
  getRelativeTimeDescriptor,
  isAnonymousContributor,
  splitNoteSegments
} from '../../src/modules/submissions/lib/submission-helpers'

describe('admin submission helpers', () => {
  it('splits notes into safe text and http(s) link segments without trailing punctuation', () => {
    const note =
      'Here are the USTHB scans (https://drive.google.com/drive/folders/abc123). Also see http://example.org/files!'
    const segments = splitNoteSegments(note)

    expect(segments).toEqual([
      { kind: 'text', value: 'Here are the USTHB scans (' },
      { kind: 'link', url: 'https://drive.google.com/drive/folders/abc123' },
      { kind: 'text', value: '). Also see ' },
      { kind: 'link', url: 'http://example.org/files' },
      { kind: 'text', value: '!' }
    ])
  })

  it('extracts deduplicated safe URLs and strips protocols for display', () => {
    const urls = extractSafeUrls(
      'Link 1: https://drive.google.com/folder/x/ and duplicate https://drive.google.com/folder/x/ and javascript:alert(1)'
    )
    expect(urls).toEqual(['https://drive.google.com/folder/x/'])
    expect(formatDisplayUrl('https://drive.google.com/folder/x/')).toBe('drive.google.com/folder/x')
    expect(extractSafeUrls(null)).toEqual([])
  })

  it('identifies anonymous contributors case-insensitively', () => {
    expect(isAnonymousContributor('Anonymous')).toBe(true)
    expect(isAnonymousContributor('  anonymous  ')).toBe(true)
    expect(isAnonymousContributor('@amina_esi')).toBe(false)
  })

  it('computes relative time descriptors cleanly', () => {
    const now = new Date('2026-12-15T12:00:00.000Z')
    expect(getRelativeTimeDescriptor('2026-12-15T11:59:30.000Z', now)).toEqual({
      key: 'submissions.time.justNow'
    })
    expect(getRelativeTimeDescriptor('2026-12-15T11:45:00.000Z', now)).toEqual({
      key: 'submissions.time.minutesAgo',
      count: 15
    })
    expect(getRelativeTimeDescriptor('2026-12-15T09:00:00.000Z', now)).toEqual({
      key: 'submissions.time.hoursAgo',
      count: 3
    })
    expect(getRelativeTimeDescriptor('2026-12-13T12:00:00.000Z', now)).toEqual({
      key: 'submissions.time.daysAgo',
      count: 2
    })
  })
})
