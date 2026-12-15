import { describe, expect, it } from 'vitest'

import {
  areAliasListsEqual,
  mergeUniqueAliases,
  parseAliasInput
} from '../../src/modules/categories/lib/category-alias-helpers'

describe('category alias helpers', () => {
  it('splits ASCII commas, Arabic commas, and newlines while collapsing spaces', () => {
    expect(parseAliasInput('  algo , algorithmique،  complexité \n ASD ,  ')).toEqual([
      'algo',
      'algorithmique',
      'complexité',
      'ASD'
    ])
  })

  it('deduplicates aliases case-insensitively and ignores canonical name matches', () => {
    const result = mergeUniqueAliases(
      ['algo'],
      ['ALGO', '  algorithmique  ', 'Algorithms & Complexity', 'الخوارزميات'],
      'Algorithms & Complexity'
    )

    expect(result).toEqual({
      next: ['algo', 'algorithmique', 'الخوارزميات'],
      addedCount: 2,
      tooLong: false,
      limitReached: false
    })
  })

  it('flags overly long aliases and enforces the maximum alias count', () => {
    const tooLong = mergeUniqueAliases([], ['x'.repeat(81)], 'USTHB')
    expect(tooLong.tooLong).toBe(true)
    expect(tooLong.next).toEqual([])

    const existing = Array.from({ length: 25 }, (_, index) => `alias-${String(index)}`)
    const atLimit = mergeUniqueAliases(existing, ['extra'], 'USTHB')
    expect(atLimit.limitReached).toBe(true)
    expect(atLimit.next).toHaveLength(25)
  })

  it('compares alias lists for dirty-state detection', () => {
    expect(areAliasListsEqual(['algo', 'ASD'], ['algo', 'ASD'])).toBe(true)
    expect(areAliasListsEqual(['algo', 'ASD'], ['ASD', 'algo'])).toBe(false)
    expect(areAliasListsEqual(['algo'], ['algo', 'ASD'])).toBe(false)
  })
})
