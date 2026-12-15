import { DEFAULT_CONTRIBUTOR_NAME } from 'contracts'

export type NoteSegment = { kind: 'text'; value: string } | { kind: 'link'; url: string }

const URL_PATTERN = /https?:\/\/[^\s<>"{}|\\^`[\]]+/g
const TRAILING_PUNCTUATION = /[.,;:!?)]+$/

function cleanMatchedUrl(rawUrl: string): { url: string; trailing: string } {
  const match = TRAILING_PUNCTUATION.exec(rawUrl)
  if (!match) {
    return { url: rawUrl, trailing: '' }
  }
  return {
    url: rawUrl.slice(0, match.index),
    trailing: match[0]
  }
}

export function splitNoteSegments(note: string): NoteSegment[] {
  const segments: NoteSegment[] = []
  let lastIndex = 0

  for (const match of note.matchAll(URL_PATTERN)) {
    const startIndex = match.index
    if (startIndex > lastIndex) {
      segments.push({ kind: 'text', value: note.slice(lastIndex, startIndex) })
    }
    const { url } = cleanMatchedUrl(match[0])
    if (url.length > 0) {
      segments.push({ kind: 'link', url })
      lastIndex = startIndex + url.length
    } else {
      lastIndex = startIndex + match[0].length
    }
  }

  if (lastIndex < note.length) {
    segments.push({ kind: 'text', value: note.slice(lastIndex) })
  }

  return segments
}

export function extractSafeUrls(note: string | null): string[] {
  if (!note) {
    return []
  }
  const seen = new Set<string>()
  for (const segment of splitNoteSegments(note)) {
    if (segment.kind === 'link') {
      seen.add(segment.url)
    }
  }
  return Array.from(seen)
}

export function formatDisplayUrl(url: string): string {
  return url.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}

export function isAnonymousContributor(name: string): boolean {
  return name.trim().toLowerCase() === DEFAULT_CONTRIBUTOR_NAME.toLowerCase()
}

export type RelativeTimeDescriptor =
  | { key: 'submissions.time.justNow' }
  | {
      key: 'submissions.time.minutesAgo' | 'submissions.time.hoursAgo' | 'submissions.time.daysAgo'
      count: number
    }

export function getRelativeTimeDescriptor(
  isoDate: string,
  now: Date = new Date()
): RelativeTimeDescriptor {
  const timestamp = Date.parse(isoDate)
  if (Number.isNaN(timestamp)) {
    return { key: 'submissions.time.justNow' }
  }

  const diffSeconds = Math.max(0, Math.floor((now.getTime() - timestamp) / 1000))
  if (diffSeconds < 60) {
    return { key: 'submissions.time.justNow' }
  }

  const diffMinutes = Math.floor(diffSeconds / 60)
  if (diffMinutes < 60) {
    return { key: 'submissions.time.minutesAgo', count: diffMinutes }
  }

  const diffHours = Math.floor(diffMinutes / 60)
  if (diffHours < 24) {
    return { key: 'submissions.time.hoursAgo', count: diffHours }
  }

  const diffDays = Math.floor(diffHours / 24)
  return { key: 'submissions.time.daysAgo', count: diffDays }
}

export function formatFullTimestamp(isoDate: string, locale: string): string {
  const date = new Date(isoDate)
  if (Number.isNaN(date.getTime())) {
    return isoDate
  }
  return new Intl.DateTimeFormat(locale === 'ar' ? 'ar-DZ' : 'en-GB', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date)
}
