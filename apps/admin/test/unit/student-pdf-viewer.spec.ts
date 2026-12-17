import { describe, expect, it } from 'vitest'

import {
  canvasScale,
  computeFitWidthScale,
  pageWindow
} from '../../../../packages/ui/src/lib/pdf-viewer-math'

describe('Custom PDF preview scaling', () => {
  it('computes fit-width scale for mobile and clamps desktop width cleanly', () => {
    const mobileScale = computeFitWidthScale(360, 595)
    expect(mobileScale).toBeCloseTo(336 / 595, 3)

    const desktopScale = computeFitWidthScale(2400, 595)
    expect(desktopScale).toBeCloseTo(920 / 595, 3)

    expect(computeFitWidthScale(0, 595)).toBe(1)
    expect(computeFitWidthScale(800, 0)).toBe(1)
  })

  it('fits wide scanned pages within a narrow preview', () => {
    const scanWidth = 2400
    expect(computeFitWidthScale(360, scanWidth) * scanWidth).toBeCloseTo(336)
  })

  it('limits pixel area, density and individual dimensions', () => {
    expect(canvasScale({ width: 336, height: 476 }, 3)).toBe(2)
    expect(canvasScale({ width: 920, height: 2000 }, 2) ** 2 * 920 * 2000).toBeCloseTo(5_000_000)
    expect(canvasScale({ width: 200, height: 12000 }, 1) * 12000).toBeCloseTo(8192)
  })

  it('prioritizes visible pages and preloads in scroll direction', () => {
    expect(pageWindow(5, 6, 100, true, true)).toEqual([5, 6, 7, 8, 4])
    expect(pageWindow(5, 6, 100, true, false)).toEqual([6, 5, 4, 3, 7])
    expect(pageWindow(0, 0, 1, false, true)).toEqual([0])
    expect(pageWindow(98, 99, 100, false, true)).toEqual([98, 99, 97, 96])
    expect(pageWindow(1, 7, 100, true, true)).toEqual([1, 2, 3, 4, 5, 6, 7])
  })
})
