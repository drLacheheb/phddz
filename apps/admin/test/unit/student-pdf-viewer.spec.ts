import { describe, expect, it } from 'vitest'

import {
  canvasScale,
  computeFitWidthScale,
  pageWindow
} from '../../../../packages/ui/src/lib/pdf-viewer-math'

describe('Custom PDF preview scaling', () => {
  it.each([
    { viewport: 360, expected: 336 / 595 },
    { viewport: 2400, expected: 920 / 595 }
  ])('fits a standard page into a $viewport px viewport', ({ viewport, expected }) => {
    expect(computeFitWidthScale(viewport, 595)).toBeCloseTo(expected, 3)
  })
  it.each([
    [0, 595],
    [800, 0]
  ])('uses unit scale for invalid dimensions %i and %i', (viewport, width) => {
    expect(computeFitWidthScale(viewport, width)).toBe(1)
  })
  it('fits wide scanned pages within a narrow preview', () => {
    const scanWidth = 2400
    expect(computeFitWidthScale(360, scanWidth) * scanWidth).toBeCloseTo(336)
  })

  it('caps device pixel density', () => {
    expect(canvasScale({ width: 336, height: 476 }, 3)).toBe(2)
  })
  it('caps the total pixel area', () => {
    expect(canvasScale({ width: 920, height: 2000 }, 2) ** 2 * 920 * 2000).toBeCloseTo(5_000_000)
  })
  it('caps an individual dimension', () => {
    expect(canvasScale({ width: 200, height: 12000 }, 1) * 12000).toBeCloseTo(8192)
  })
  it.each([
    { first: 5, last: 6, count: 100, mobile: true, forward: true, expected: [5, 6, 7, 8, 4] },
    { first: 5, last: 6, count: 100, mobile: true, forward: false, expected: [6, 5, 4, 3, 7] },
    { first: 0, last: 0, count: 1, mobile: false, forward: true, expected: [0] },
    { first: 98, last: 99, count: 100, mobile: false, forward: true, expected: [98, 99, 97, 96] },
    { first: 1, last: 7, count: 100, mobile: true, forward: true, expected: [1, 2, 3, 4, 5, 6, 7] }
  ])(
    'prioritizes visible pages $first to $last (forward: $forward)',
    ({ first, last, count, mobile, forward, expected }) => {
      expect(pageWindow(first, last, count, mobile, forward)).toEqual(expected)
    }
  )
})
