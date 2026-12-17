import { describe, expect, it } from 'vitest'

import { computeFitWidthScale } from '../../../../packages/ui/src/lib/pdf-viewer-math'

describe('Custom PDF preview scaling', () => {
  it('computes fit-width scale for mobile and clamps desktop width cleanly', () => {
    const mobileScale = computeFitWidthScale(360, 595)
    expect(mobileScale).toBeCloseTo(336 / 595, 3)

    const desktopScale = computeFitWidthScale(2400, 595)
    expect(desktopScale).toBeCloseTo(920 / 595, 3)

    expect(computeFitWidthScale(0, 595)).toBe(1)
    expect(computeFitWidthScale(800, 0)).toBe(1)
  })
})
