import { describe, expect, it } from 'vitest'

import {
  buildSitemapIndexEntries,
  getApiPageRangeForShard,
  parseSitemapShardParam,
  renderSitemapIndexXml,
  renderUrlSetXml,
  shouldUseSitemapIndex
} from '../../../students/src/modules/seo/lib/sitemap'

describe('Student sharded sitemap builders', () => {
  it('stays in single urlset mode below threshold and switches to sitemapindex above threshold', () => {
    expect(shouldUseSitemapIndex({ examCount: 20, courseCount: 10, materialCount: 15 }, 5000)).toBe(
      false
    )
    expect(
      shouldUseSitemapIndex({ examCount: 4990, courseCount: 10, materialCount: 5 }, 5000)
    ).toBe(true)
  })

  it('builds sharded sitemapindex XML with core + exact chunk counts per collection', () => {
    const entries = buildSitemapIndexEntries(
      'https://phddz.org',
      {
        examCount: 10_001,
        courseCount: 5000,
        materialCount: 120,
        latestExamMod: '2026-03-01T00:00:00.000Z',
        latestCourseMod: '2026-02-15T00:00:00.000Z',
        latestMaterialMod: '2026-02-01T00:00:00.000Z'
      },
      5000
    )

    expect(entries.map((entry) => entry.loc)).toEqual([
      'https://phddz.org/sitemaps/core.xml',
      'https://phddz.org/sitemaps/exams-1.xml',
      'https://phddz.org/sitemaps/exams-2.xml',
      'https://phddz.org/sitemaps/exams-3.xml',
      'https://phddz.org/sitemaps/courses-1.xml',
      'https://phddz.org/sitemaps/materials-1.xml'
    ])

    const xml = renderSitemapIndexXml(entries)
    expect(xml).toContain('<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">')
    expect(xml).toContain('<loc>https://phddz.org/sitemaps/exams-3.xml</loc>')
    expect(xml).toContain('<lastmod>2026-03-01T00:00:00.000Z</lastmod>')
  })

  it('parses valid shard parameters, rejects malformed/zero inputs, and maps exact API page ranges', () => {
    expect(parseSitemapShardParam('core')).toEqual({ kind: 'core' })
    expect(parseSitemapShardParam('core.xml')).toEqual({ kind: 'core' })
    expect(parseSitemapShardParam('exams-2')).toEqual({ kind: 'exams', shardPage: 2 })
    expect(parseSitemapShardParam('courses-1.xml')).toEqual({ kind: 'courses', shardPage: 1 })
    expect(parseSitemapShardParam('materials-4')).toEqual({ kind: 'materials', shardPage: 4 })

    expect(parseSitemapShardParam(undefined)).toBeNull()
    expect(parseSitemapShardParam('exams-0')).toBeNull()
    expect(parseSitemapShardParam('exams--1')).toBeNull()
    expect(parseSitemapShardParam('unknown-1')).toBeNull()
    expect(parseSitemapShardParam('exams-999999')).toBeNull()

    expect(getApiPageRangeForShard(1, 5000, 100)).toEqual({ firstApiPage: 1, lastApiPage: 50 })
    expect(getApiPageRangeForShard(2, 5000, 100)).toEqual({ firstApiPage: 51, lastApiPage: 100 })
  })

  it('escapes XML special characters safely in urlset entries', () => {
    const xml = renderUrlSetXml([{ loc: 'https://phddz.org/exams?a=1&b=2' }])
    expect(xml).toContain('<loc>https://phddz.org/exams?a=1&amp;b=2</loc>')
  })
})
